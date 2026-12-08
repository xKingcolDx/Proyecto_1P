import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../prisma/prisma.service';
import { JwtPayload } from '../interfaces/jwt-payload.interface';
import { RoleNombre } from '../../usuarios/enums/role-nombre.enum';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(
    private configService: ConfigService,
    private prisma: PrismaService,
  ) {
    const secret = configService.get<string>('JWT_SECRET');
    if (!secret) {
      throw new Error('JWT_SECRET no está configurado en variables de entorno');
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  async validate(payload: JwtPayload): Promise<JwtPayload> {
    const usuario = await this.prisma.usuarios.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        activo: true,
        rol_id: true,
        roles: { select: { nombre: true } },
        clientes: { select: { id: true } },
        tecnicos: { select: { id: true } },
      },
    });

    if (!usuario || !usuario.activo) {
      throw new UnauthorizedException('Usuario no encontrado o inactivo');
    }

    const rolNombre = usuario.roles?.nombre as RoleNombre;

    return {
      sub: usuario.id,
      email: usuario.email,
      rol: rolNombre,
      clienteId: usuario.clientes?.id ?? undefined,
      tecnicoId: usuario.tecnicos?.id ?? undefined,
    };
  }
}