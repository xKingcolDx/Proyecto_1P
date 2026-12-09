import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PaginationDto, PaginatedResponseDto } from '../../common/dto/pagination.dto';
import { NotificacionesGateway } from './gateway/notificaciones.gateway';
import { NotificacionResponseDto } from './dto/notificacion-response.dto';

@Injectable()
export class NotificacionesService {
  constructor(
    private prisma: PrismaService,
    private gateway: NotificacionesGateway,
  ) {}

  private mapNotificacion(n: any): NotificacionResponseDto {
    return {
      id: n.id,
      tipo: n.tipo,
      mensaje: n.mensaje,
      leida: n.leida,
      solicitudId: n.solicitud_id,
      creadoEn: n.creado_en,
    };
  }

  private async paginate<T>(
    findMany: (args: { skip: number; take: number }) => Promise<T[]>,
    count: () => Promise<number>,
    page: number,
    limit: number,
  ): Promise<PaginatedResponseDto<T>> {
    const skip = (page - 1) * limit;
    const [data, total] = await Promise.all([
      findMany({ skip, take: limit }),
      count(),
    ]);
    return new PaginatedResponseDto(data, total, page, limit);
  }

  // ========== CRUD ==========

  async findAll(
    userId: number,
    pagination: PaginationDto,
    filters?: { leida?: boolean; tipo?: string },
  ): Promise<PaginatedResponseDto<NotificacionResponseDto>> {
    const { page, limit } = pagination;
    const where: any = { usuario_id: userId };

    if (filters?.leida !== undefined) where.leida = filters.leida;
    if (filters?.tipo) where.tipo = filters.tipo;

    return this.paginate(
      (opts) =>
        this.prisma.notificaciones.findMany({
          ...opts,
          where,
          orderBy: { creado_en: 'desc' },
        }),
      () => this.prisma.notificaciones.count({ where }),
      page,
      limit,
    ).then((res) => ({ ...res, data: res.data.map(this.mapNotificacion) }));
  }

  async findOne(id: number, userId: number): Promise<NotificacionResponseDto> {
    const notif = await this.prisma.notificaciones.findFirst({
      where: { id, usuario_id: userId },
    });
    if (!notif) throw new NotFoundException('Notificación no encontrada');
    return this.mapNotificacion(notif);
  }

  async marcarLeida(id: number, userId: number): Promise<NotificacionResponseDto> {
    const notif = await this.prisma.notificaciones.findFirst({
      where: { id, usuario_id: userId },
    });
    if (!notif) throw new NotFoundException('Notificación no encontrada');

    const updated = await this.prisma.notificaciones.update({
      where: { id },
      data: { leida: true },
    });
    return this.mapNotificacion(updated);
  }

  async marcarTodasLeidas(userId: number): Promise<{ count: number }> {
    const result = await this.prisma.notificaciones.updateMany({
      where: { usuario_id: userId, leida: false },
      data: { leida: true },
    });
    return { count: result.count };
  }

  async contarNoLeidas(userId: number): Promise<{ count: number }> {
    const count = await this.prisma.notificaciones.count({
      where: { usuario_id: userId, leida: false },
    });
    return { count };
  }

  // ========== CREAR + EMITIR TIEMPO REAL ==========

  async crearYEmitir(
    usuarioId: number,
    tipo: string,
    mensaje: string,
    solicitudId?: number,
  ): Promise<NotificacionResponseDto> {
    const notif = await this.prisma.notificaciones.create({
      data: {
        usuario_id: usuarioId,
        solicitud_id: solicitudId,
        tipo,
        mensaje,
        leida: false,
      },
    });

    const response = this.mapNotificacion(notif);

    // 🔥 EMITIR EN TIEMPO REAL
    this.gateway.emitirAUsuario(usuarioId, 'nueva_notificacion', response);

    return response;
  }

  // Métodos de conveniencia (usuarioId = id de la tabla usuarios). El mensaje se
  // recorta a 300 caracteres, el tamaño de la columna.
  async notificarNuevaSolicitud(usuarioId: number, codigo: string, cliente: string, solicitudId?: number) {
    return this.crearYEmitir(
      usuarioId,
      'NUEVA_SOLICITUD',
      `Nueva solicitud ${codigo} de ${cliente} pendiente de aprobación`.slice(0, 300),
      solicitudId,
    );
  }

  async notificarAsignacion(usuarioId: number, codigo: string, tecnico: string, motivo: string, solicitudId?: number) {
    return this.crearYEmitir(
      usuarioId,
      'ASIGNACION',
      `Solicitud ${codigo} asignada a ${tecnico}: ${motivo}`.slice(0, 300),
      solicitudId,
    );
  }

  async notificarCambioEstado(
    usuarioId: number,
    codigo: string,
    nuevoEstado: string,
    comentario?: string,
    solicitudId?: number,
  ) {
    return this.crearYEmitir(
      usuarioId,
      'CAMBIO_ESTADO',
      `Solicitud ${codigo} cambió a ${nuevoEstado}${comentario ? ': ' + comentario : ''}`.slice(0, 300),
      solicitudId,
    );
  }

  async notificarReasignacion(usuarioId: number, codigo: string, tecnico: string, motivo: string, solicitudId?: number) {
    return this.crearYEmitir(
      usuarioId,
      'REASIGNACION',
      `Solicitud ${codigo} reasignada a ${tecnico}: ${motivo}`.slice(0, 300),
      solicitudId,
    );
  }

  async notificarDesasignacion(usuarioId: number, codigo: string, solicitudId?: number) {
    return this.crearYEmitir(usuarioId, 'DESASIGNACION', `Has sido desasignado de la solicitud ${codigo}`, solicitudId);
  }

  async notificarCierre(usuarioId: number, codigo: string, solicitudId?: number) {
    return this.crearYEmitir(usuarioId, 'CIERRE', `La solicitud ${codigo} fue cerrada`, solicitudId);
  }
}