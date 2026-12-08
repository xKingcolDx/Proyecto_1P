import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PaginationDto, PaginatedResponseDto } from '../../common/dto/pagination.dto';
import { CreateAsignacionDto } from './dto/create-asignacion.dto';
import { AsignacionResponseDto } from './dto/asignacion-response.dto';
import { RoleNombre } from '../usuarios/enums/role-nombre.enum';
import { JwtPayload } from '../../modules/auth/interfaces/jwt-payload.interface';

@Injectable()
export class AsignacionesService {
  constructor(private prisma: PrismaService) {}

  private mapAsignacion(a: any): AsignacionResponseDto {
    return {
      id: a.id,
      solicitudId: a.solicitud_id,
      solicitudCodigo: a.solicitudes?.codigo,
      tecnicoId: a.tecnico_id,
      tecnicoNombre: a.tecnicos?.usuarios ? `${a.tecnicos.usuarios.nombre} ${a.tecnicos.usuarios.apellido}` : undefined,
      asignadoPor: a.asignado_por,
      asignadoPorNombre: a.usuarios ? `${a.usuarios.nombre} ${a.usuarios.apellido}` : undefined,
      motivo: a.motivo,
      activa: a.activa,
      fechaAsignacion: a.fecha_asignacion,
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

  async create(dto: CreateAsignacionDto, user: JwtPayload): Promise<AsignacionResponseDto> {
    // Validar solicitud
    const solicitud = await this.prisma.solicitudes.findUnique({
      where: { id: dto.solicitudId },
      include: { categorias_servicio: true, prioridades: true, asignaciones: { where: { activa: true } } },
    });
    if (!solicitud) throw new NotFoundException('Solicitud no encontrada');
    if (solicitud.asignaciones.length > 0) throw new ConflictException('La solicitud ya tiene una asignación activa');
    if (solicitud.estado_id >= 6) throw new BadRequestException('No se puede asignar una solicitud cerrada o cancelada');

    // Validar técnico
    const tecnico = await this.prisma.tecnicos.findUnique({
      where: { id: dto.tecnicoId },
      include: { usuarios: true, tecnico_especialidades: true },
    });
    if (!tecnico) throw new NotFoundException('Técnico no encontrado');
    if (!tecnico.activo || !tecnico.disponible) throw new BadRequestException('Técnico no disponible');
    if (!tecnico.usuarios.activo) throw new BadRequestException('Usuario técnico inactivo');

    // Validar especialidad del técnico vs categoría de la solicitud
    const tieneEspecialidad = tecnico.tecnico_especialidades.some(
      (te) => te.especialidad_id === solicitud.categorias_servicio.especialidad_id,
    );
    if (!tieneEspecialidad) {
      throw new BadRequestException('El técnico no tiene la especialidad requerida para esta solicitud');
    }

    // Validar carga del técnico
    const cargaActual = await this.prisma.asignaciones.count({
      where: { tecnico_id: dto.tecnicoId, activa: true },
    });
    if (cargaActual >= tecnico.carga_maxima) {
      throw new BadRequestException(`El técnico ha alcanzado su carga máxima (${tecnico.carga_maxima})`);
    }

    // Verificar que el usuario que asigna tiene permisos
    if (user.rol !== RoleNombre.ADMIN && user.rol !== RoleNombre.COORDINADOR) {
      throw new ForbiddenException('Solo administradores y coordinadores pueden asignar técnicos');
    }

    const asignacion = await this.prisma.$transaction(async (tx: any) => {
      // Crear asignación
      const asig = await tx.asignaciones.create({
        data: {
          solicitud_id: dto.solicitudId,
          tecnico_id: dto.tecnicoId,
          asignado_por: user.sub,
          motivo: dto.motivo,
          activa: true,
        },
      });

      // Cambiar estado de la solicitud a "Asignado"
      const estadoAsignado = await tx.estados.findFirst({ where: { nombre: 'Asignado' } });
      if (estadoAsignado) {
        await tx.solicitudes.update({
          where: { id: dto.solicitudId },
          data: { estado_id: estadoAsignado.id },
        });

        await tx.historial_estados.create({
          data: {
            solicitud_id: dto.solicitudId,
            estado_anterior_id: solicitud.estado_id,
            estado_nuevo_id: estadoAsignado.id,
            usuario_id: user.sub,
            comentario: `Asignado a técnico ${tecnico.usuarios.nombre} ${tecnico.usuarios.apellido}: ${dto.motivo}`,
          },
        });
      }

      // Notificar al técnico
      await tx.notificaciones.create({
        data: {
          usuario_id: tecnico.usuario_id,
          solicitud_id: dto.solicitudId,
          tipo: 'ASIGNACION',
          mensaje: `Se te ha asignado la solicitud ${solicitud.codigo}: ${dto.motivo}`,
        },
      });

      // Notificar al cliente
      await tx.notificaciones.create({
        data: {
          usuario_id: solicitud.creado_por,
          solicitud_id: dto.solicitudId,
          tipo: 'ASIGNACION',
          mensaje: `Tu solicitud ${solicitud.codigo} ha sido asignada a ${tecnico.usuarios.nombre} ${tecnico.usuarios.apellido}`,
        },
      });

      return asig;
    });

    return this.findOne(asignacion.id);
  }

  async findAll(
    pagination: PaginationDto,
    filters?: { tecnicoId?: number; solicitudId?: number; activa?: boolean },
  ): Promise<PaginatedResponseDto<AsignacionResponseDto>> {
    const { page, limit } = pagination;
    const where: any = {};

    if (filters?.tecnicoId) where.tecnico_id = filters.tecnicoId;
    if (filters?.solicitudId) where.solicitud_id = filters.solicitudId;
    if (filters?.activa !== undefined) where.activa = filters.activa;

    return this.paginate(
      (opts) =>
        this.prisma.asignaciones.findMany({
          ...opts,
          where,
          include: {
            solicitudes: true,
            tecnicos: { include: { usuarios: { select: { nombre: true, apellido: true } } } },
            usuarios: { select: { nombre: true, apellido: true } },
          },
          orderBy: { fecha_asignacion: 'desc' },
        }),
      () => this.prisma.asignaciones.count({ where }),
      page,
      limit,
    ).then((res) => ({ ...res, data: res.data.map(this.mapAsignacion) }));
  }

  async findOne(id: number): Promise<AsignacionResponseDto> {
    const asignacion = await this.prisma.asignaciones.findUnique({
      where: { id },
      include: {
        solicitudes: true,
        tecnicos: { include: { usuarios: { select: { nombre: true, apellido: true } } } },
        usuarios: { select: { nombre: true, apellido: true } },
      },
    });
    if (!asignacion) throw new NotFoundException('Asignación no encontrada');
    return this.mapAsignacion(asignacion);
  }

  async reasignar(id: number, nuevoTecnicoId: number, motivo: string, user: JwtPayload): Promise<AsignacionResponseDto> {
    const asignacion = await this.findOne(id);
    if (!asignacion.activa) throw new BadRequestException('La asignación no está activa');

    // Validar nuevo técnico
    const tecnico = await this.prisma.tecnicos.findUnique({
      where: { id: nuevoTecnicoId },
      include: { usuarios: true, tecnico_especialidades: true },
    });
    if (!tecnico) throw new NotFoundException('Técnico no encontrado');
    if (!tecnico.activo || !tecnico.disponible) throw new BadRequestException('Técnico no disponible');

    const solicitud = await this.prisma.solicitudes.findUnique({ where: { id: asignacion.solicitudId }, include: { categorias_servicio: true } });
    const tieneEspecialidad = tecnico.tecnico_especialidades.some(
      (te) => te.especialidad_id === solicitud!.categorias_servicio.especialidad_id,
    );
    if (!tieneEspecialidad) throw new BadRequestException('El técnico no tiene la especialidad requerida');

    const cargaActual = await this.prisma.asignaciones.count({
      where: { tecnico_id: nuevoTecnicoId, activa: true },
    });
    if (cargaActual >= tecnico.carga_maxima) {
      throw new BadRequestException(`El técnico ha alcanzado su carga máxima (${tecnico.carga_maxima})`);
    }

    await this.prisma.$transaction(async (tx) => {
      // Desactivar asignación anterior
      await tx.asignaciones.update({ where: { id }, data: { activa: false } });

      // Crear nueva asignación
      const nueva = await tx.asignaciones.create({
        data: {
          solicitud_id: asignacion.solicitudId,
          tecnico_id: nuevoTecnicoId,
          asignado_por: user.sub,
          motivo: `Reasignación: ${motivo}`,
          activa: true,
        },
      });

      // Notificar al técnico anterior
      await tx.notificaciones.create({
        data: {
          usuario_id: asignacion.tecnicoId,
          solicitud_id: asignacion.solicitudId,
          tipo: 'REASIGNACION',
          mensaje: `La solicitud ${asignacion.solicitudCodigo} ha sido reasignada: ${motivo}`,
        },
      });

      // Notificar al nuevo técnico
      await tx.notificaciones.create({
        data: {
          usuario_id: tecnico.usuario_id,
          solicitud_id: asignacion.solicitudId,
          tipo: 'ASIGNACION',
          mensaje: `Se te ha reasignado la solicitud ${asignacion.solicitudCodigo}: ${motivo}`,
        },
      });

      // Notificar al cliente
      await tx.notificaciones.create({
        data: {
          usuario_id: solicitud!.creado_por,
          solicitud_id: asignacion.solicitudId,
          tipo: 'REASIGNACION',
          mensaje: `Tu solicitud ${asignacion.solicitudCodigo} ha sido reasignada a ${tecnico.usuarios.nombre} ${tecnico.usuarios.apellido}`,
        },
      });

      return nueva;
    });

    return this.findOne((await this.prisma.asignaciones.findFirst({
      where: { solicitud_id: asignacion.solicitudId, activa: true },
      orderBy: { fecha_asignacion: 'desc' },
    }))!.id);
  }

  async desasignar(id: number, user: JwtPayload): Promise<{ message: string }> {
    const asignacion = await this.findOne(id);
    if (!asignacion.activa) throw new BadRequestException('La asignación no está activa');

    if (user.rol !== RoleNombre.ADMIN && user.rol !== RoleNombre.COORDINADOR) {
      throw new ForbiddenException('Solo administradores y coordinadores pueden desasignar');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.asignaciones.update({ where: { id }, data: { activa: false } });

      // Cambiar estado a Pendiente
      const estadoPendiente = await tx.estados.findFirst({ where: { nombre: 'Pendiente' } });
      if (estadoPendiente) {
        await tx.solicitudes.update({
          where: { id: asignacion.solicitudId },
          data: { estado_id: estadoPendiente.id },
        });

        await tx.historial_estados.create({
          data: {
            solicitud_id: asignacion.solicitudId,
            estado_anterior_id: asignacion.solicitudId, // This will be the current state id, need to fetch
            estado_nuevo_id: estadoPendiente.id,
            usuario_id: user.sub,
            comentario: 'Desasignación de técnico',
          },
        });
      }

      // Notificar
      await tx.notificaciones.create({
        data: {
          usuario_id: asignacion.tecnicoId,
          solicitud_id: asignacion.solicitudId,
          tipo: 'DESASIGNACION',
          mensaje: `Has sido desasignado de la solicitud ${asignacion.solicitudCodigo}`,
        },
      });
    });

    return { message: 'Técnico desasignado correctamente' };
  }

  async getMisAsignaciones(user: JwtPayload, pagination: PaginationDto): Promise<PaginatedResponseDto<AsignacionResponseDto>> {
    if (user.rol !== RoleNombre.TECNICO) {
      throw new ForbiddenException('Solo técnicos pueden ver sus asignaciones');
    }
    return this.findAll(pagination, { tecnicoId: user.tecnicoId!, activa: true });
  }
}