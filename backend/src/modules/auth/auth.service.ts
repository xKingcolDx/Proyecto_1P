import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  NotFoundException,
  BadRequestException,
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

@Injectable()
export class AuthService {
  private readonly accessTokenTtl: number;
  private readonly refreshTokenTtl: number;
  private readonly resetTokenTtlHours: number;

  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
    private configService: ConfigService,
  ) {
    this.accessTokenTtl = parseInt(configService.get('JWT_ACCESS_TTL') ?? '3600', 10); // 1h
    this.refreshTokenTtl = parseInt(configService.get('JWT_REFRESH_TTL') ?? '604800', 10); // 7d
    this.resetTokenTtlHours = parseInt(configService.get('RESET_TOKEN_TTL_HOURS') ?? '2', 10);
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

    return this.generateTokens(usuario);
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
    const usuario = await this.prisma.usuarios.findUnique({ where: { email: dto.email } });

    // Siempre respondemos OK para no revelar si el email existe
    if (!usuario) {
      return { message: 'Si el email existe, recibirás instrucciones para restablecer tu contraseña' };
    }

    // Generar token seguro
    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = await bcrypt.hash(token, 10);

    const expiraEn = new Date(Date.now() + this.resetTokenTtlHours * 60 * 60 * 1000);

    await this.prisma.tokens_recuperacion.create({
      data: {
        usuario_id: usuario.id,
        token_hash: tokenHash,
        expira_en: expiraEn,
      },
    });

    // TODO: Enviar email con el token (implementar con @nestjs/mail)
    // Por ahora loggeamos para testing
    this.logResetToken(usuario.email, token);

    return { message: 'Si el email existe, recibirás instrucciones para restablecer tu contraseña' };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ message: string }> {
    // Buscar tokens válidos ordenados por más recientes primero (optimización)
    // Limitamos a 10 para evitar bcrypt excesivo en caso de muchos tokens
    const tokens = await this.prisma.tokens_recuperacion.findMany({
      where: { usado: false, expira_en: { gt: new Date() } },
      orderBy: { creado_en: 'desc' },
      take: 10,
      include: { usuarios: true },
    });

    let validToken = null;
    for (const t of tokens) {
      const match = await bcrypt.compare(dto.token, t.token_hash);
      if (match) {
        validToken = t;
        break;
      }
    }

    if (!validToken) {
      throw new BadRequestException('Token inválido o expirado');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);

    await this.prisma.$transaction([
      this.prisma.usuarios.update({
        where: { id: validToken.usuario_id },
        data: { password_hash: passwordHash, actualizado_en: new Date() },
      }),
      this.prisma.tokens_recuperacion.update({
        where: { id: validToken.id },
        data: { usado: true },
      }),
    ]);

    return { message: 'Contraseña actualizada correctamente' };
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

  private logResetToken(email: string, token: string) {
    console.log(`[DEV] Reset token for ${email}: ${token}`);
    console.log(`[DEV] Reset URL: http://localhost:3000/reset-password?token=${token}`);
  }
}