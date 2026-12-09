import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { TokenResponseDto, UserResponseDto } from './dto/auth-response.dto';
import { JwtPayload } from './interfaces/jwt-payload.interface';
import { RoleNombre } from '../usuarios/enums/role-nombre.enum';
import { MailService } from '../mail/mail.service';
import { ClientesService } from '../clientes/clientes.service';
import { RegistroDto } from './dto/registro.dto';

type TipoToken = 'recuperacion' | 'verificacion';
const MENSAJE_RECUPERACION =
  'Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.';
const MENSAJE_REENVIO =
  'Si el correo está registrado y pendiente de verificación, recibirás un nuevo enlace.';
/** Solo se guarda el SHA-256 del token: quien lea la base no puede usar los enlaces. */
const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

@Injectable()
export class AuthService {
  private readonly accessTokenTtl: number;
  private readonly refreshTokenTtl: number;
  private readonly resetTokenTtlHours: number;
  private readonly verifyTokenTtlHours: number;
  private readonly frontendUrl: string;

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
    private mail: MailService,
    private clientes: ClientesService,
  ) {
    this.accessTokenTtl = parseInt(configService.get('JWT_ACCESS_TTL') ?? '3600', 10); // 1h
    this.refreshTokenTtl = parseInt(configService.get('JWT_REFRESH_TTL') ?? '604800', 10); // 7d
    this.resetTokenTtlHours = parseInt(configService.get('RESET_TOKEN_TTL_HOURS') ?? '1', 10);
    this.verifyTokenTtlHours = parseInt(configService.get('VERIFY_TOKEN_TTL_HOURS') ?? '24', 10);
    this.frontendUrl = (configService.get<string>('FRONTEND_URL') ?? 'http://localhost:5173').replace(/\/$/, '');
  }

  async login(dto: LoginDto): Promise<TokenResponseDto> {
    const usuario = await this.prisma.usuarios.findUnique({
      where: { email: dto.email },
      include: {
        roles: true,
        clientes: true,
        tecnicos: true,
      },
    });

    if (!usuario || !usuario.activo) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    const isPasswordValid = await bcrypt.compare(dto.password, usuario.password_hash);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Credenciales inválidas');
    }

    if (!usuario.email_verificado) {
      throw new ForbiddenException(
        'Debes confirmar tu correo antes de ingresar. Revisa tu bandeja de entrada o solicita un nuevo enlace.',
      );
    }

    return this.generateTokens(usuario);
  }

  /** Autorregistro de un cliente. La cuenta queda pendiente hasta abrir el enlace enviado al correo. */
  async registro(dto: RegistroDto): Promise<{ message: string; email: string }> {
    const email = dto.email.trim().toLowerCase();
    const cliente = await this.clientes.create({ ...dto, email, activo: true }, { emailVerificado: false });
    await this.enviarVerificacion(cliente.usuarioId, email, dto.nombre);
    return {
      message: 'Cuenta creada. Te enviamos un correo para confirmar tu dirección antes de ingresar.',
      email,
    };
  }

  async verificarCorreo(token: string): Promise<{ message: string }> {
    const t = await this.consumirToken(token, 'verificacion');
    await this.prisma.usuarios.update({
      where: { id: t.usuario_id },
      data: { email_verificado: true, actualizado_en: new Date() },
    });
    return { message: 'Tu cuenta quedó activa. Ya puedes iniciar sesión.' };
  }

  async reenviarVerificacion(emailIngresado: string): Promise<{ message: string }> {
    const email = emailIngresado.trim().toLowerCase();
    const u = await this.prisma.usuarios.findUnique({ where: { email } });
    if (u && u.activo && !u.email_verificado) await this.enviarVerificacion(u.id, u.email, u.nombre);
    return { message: MENSAJE_REENVIO };
  }

  async register(dto: RegisterDto): Promise<TokenResponseDto> {
    const existing = await this.prisma.usuarios.findUnique({ where: { email: dto.email } });
    if (existing) {
      throw new ConflictException('El email ya está registrado');
    }

    const rol = await this.prisma.roles.findUnique({ where: { nombre: dto.rol } });
    if (!rol) {
      throw new BadRequestException('Rol inválido');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    const usuario = await this.prisma.usuarios.create({
      data: {
        nombre: dto.nombre,
        apellido: dto.apellido,
        email: dto.email,
        password_hash: passwordHash,
        rol_id: rol.id,
        activo: true,
      },
      include: {
        roles: true,
        clientes: true,
        tecnicos: true,
      },
    });

    return this.generateTokens(usuario);
  }

  async refresh(dto: RefreshTokenDto): Promise<TokenResponseDto> {
    let payload: JwtPayload;
    try {
      payload = this.jwtService.verify(dto.refreshToken, {
        secret: this.configService.get('JWT_REFRESH_SECRET') ?? this.configService.get('JWT_SECRET'),
      });
    } catch {
      throw new UnauthorizedException('Refresh token inválido o expirado');
    }

    const usuario = await this.prisma.usuarios.findUnique({
      where: { id: payload.sub },
      include: { roles: true, clientes: true, tecnicos: true },
    });

    if (!usuario || !usuario.activo) {
      throw new UnauthorizedException('Usuario no encontrado o inactivo');
    }

    return this.generateTokens(usuario);
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<{ message: string }> {
    const email = dto.email.trim().toLowerCase();
    const usuario = await this.prisma.usuarios.findUnique({ where: { email } });
    // La respuesta es la misma exista o no el correo, para no revelar qué cuentas existen.
    if (!usuario || !usuario.activo) return { message: MENSAJE_RECUPERACION };

    const token = await this.crearToken(usuario.id, 'recuperacion', this.resetTokenTtlHours);
    await this.mail.enviarSinFallar({
      para: usuario.email,
      asunto: 'Restablece tu contraseña de ServiGest',
      titulo: `Hola, ${usuario.nombre}`,
      parrafos: [
        'Recibimos una solicitud para restablecer la contraseña de tu cuenta en ServiGest Ecuador.',
        `Pulsa el botón para elegir una nueva contraseña. El enlace vence en ${this.resetTokenTtlHours} hora(s) y solo puede usarse una vez.`,
      ],
      boton: { texto: 'Restablecer contraseña', url: `${this.frontendUrl}/restablecer-password?token=${token}` },
      nota: 'Si no solicitaste este cambio, ignora este correo: tu contraseña actual sigue vigente.',
    });
    return { message: MENSAJE_RECUPERACION };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ message: string }> {
    const t = await this.consumirToken(dto.token, 'recuperacion');
    await this.prisma.usuarios.update({
      where: { id: t.usuario_id },
      // Abrir el enlace prueba que el usuario controla el correo, así que también queda verificado.
      data: { password_hash: await bcrypt.hash(dto.password, 12), email_verificado: true, actualizado_en: new Date() },
    });
    return { message: 'Contraseña actualizada. Ya puedes iniciar sesión con la nueva contraseña.' };
  }

  async changePassword(userId: number, dto: { actual: string; nueva: string }): Promise<{ message: string }> {
    const usuario = await this.prisma.usuarios.findUnique({ where: { id: userId } });
    if (!usuario) throw new NotFoundException('Usuario no encontrado');
    if (!(await bcrypt.compare(dto.actual, usuario.password_hash))) {
      throw new BadRequestException('La contraseña actual es incorrecta');
    }
    if (dto.actual === dto.nueva) throw new BadRequestException('La nueva contraseña debe ser distinta');
    await this.prisma.usuarios.update({
      where: { id: userId },
      data: { password_hash: await bcrypt.hash(dto.nueva, 12), actualizado_en: new Date() },
    });
    return { message: 'Contraseña actualizada' };
  }

  async me(userId: number): Promise<UserResponseDto> {
    const usuario = await this.prisma.usuarios.findUnique({
      where: { id: userId },
      include: { roles: true, clientes: true, tecnicos: true },
    });

    if (!usuario) {
      throw new NotFoundException('Usuario no encontrado');
    }

    return this.mapToUserResponse(usuario);
  }

  private generateTokens(usuario: any): TokenResponseDto {
    const payload: JwtPayload = {
      sub: usuario.id,
      email: usuario.email,
      rol: usuario.roles.nombre as RoleNombre,
      clienteId: usuario.clientes?.id,
      tecnicoId: usuario.tecnicos?.id,
    };

    const accessToken = this.jwtService.sign(payload, {
      secret: this.configService.get('JWT_SECRET'),
      expiresIn: `${this.accessTokenTtl}s`,
    });

    const refreshToken = this.jwtService.sign(payload, {
      secret: this.configService.get('JWT_REFRESH_SECRET') ?? this.configService.get('JWT_SECRET'),
      expiresIn: `${this.refreshTokenTtl}s`,
    });

    return {
      accessToken,
      refreshToken,
      expiresIn: this.accessTokenTtl,
      user: this.mapToUserResponse(usuario),
    };
  }

  private mapToUserResponse(usuario: any): UserResponseDto {
    return {
      id: usuario.id,
      nombre: usuario.nombre,
      apellido: usuario.apellido,
      email: usuario.email,
      rol: usuario.roles.nombre as RoleNombre,
      clienteId: usuario.clientes?.id,
      tecnicoId: usuario.tecnicos?.id,
    };
  }

  /** Genera un token aleatorio, invalida los anteriores del mismo tipo y guarda solo su hash. */
  private async crearToken(usuarioId: number, tipo: TipoToken, horas: number): Promise<string> {
    const token = crypto.randomBytes(32).toString('hex');
    await this.prisma.$transaction([
      this.prisma.tokens_recuperacion.updateMany({
        where: { usuario_id: usuarioId, tipo, usado: false },
        data: { usado: true },
      }),
      this.prisma.tokens_recuperacion.create({
        data: { usuario_id: usuarioId, tipo, token_hash: hashToken(token), expira_en: new Date(Date.now() + horas * 3_600_000) },
      }),
    ]);
    return token;
  }

  /** Valida y marca como usado un token; falla si no existe, ya se usó o venció. */
  private async consumirToken(token: string, tipo: TipoToken) {
    const t = await this.prisma.tokens_recuperacion.findUnique({ where: { token_hash: hashToken(token) } });
    if (!t || t.tipo !== tipo || t.usado || t.expira_en <= new Date()) {
      throw new BadRequestException('El enlace no es válido o ya venció. Solicita uno nuevo.');
    }
    const r = await this.prisma.tokens_recuperacion.updateMany({ where: { id: t.id, usado: false }, data: { usado: true } });
    if (r.count === 0) throw new BadRequestException('El enlace no es válido o ya venció. Solicita uno nuevo.');
    return t;
  }

  private async enviarVerificacion(usuarioId: number, email: string, nombre: string) {
    const token = await this.crearToken(usuarioId, 'verificacion', this.verifyTokenTtlHours);
    await this.mail.enviarSinFallar({
      para: email,
      asunto: 'Confirma tu correo en ServiGest',
      titulo: `Bienvenido, ${nombre}`,
      parrafos: [
        'Se creó una cuenta de cliente en ServiGest Ecuador con esta dirección de correo.',
        `Para activarla, confirma que el correo es tuyo. El enlace vence en ${this.verifyTokenTtlHours} horas.`,
      ],
      boton: { texto: 'Confirmar mi correo', url: `${this.frontendUrl}/verificar-correo?token=${token}` },
      nota: 'Si no creaste esta cuenta, ignora este correo y no se activará.',
    });
  }

}