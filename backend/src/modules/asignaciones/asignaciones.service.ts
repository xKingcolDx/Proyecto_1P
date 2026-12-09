import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PaginationDto, PaginatedResponseDto } from '../../common/dto/pagination.dto';
import { CreateAsignacionDto } from './dto/create-asignacion.dto';
import { AsignacionResponseDto } from './dto/asignacion-response.dto';
import { RoleNombre } from '../usuarios/enums/role-nombre.enum';
import { JwtPayload } from '../../modules/auth/interfaces/jwt-payload.interface';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import {
  ESTADO,
  ESTADOS_ABIERTOS,
  validarEstadoAsignacion,
  validarTecnicoAsignable,
} from '../solicitudes/reglas-negocio';

const nombre = (u?: { nombre: string; apellido: string } | null) => (u ? `${u.nombre} ${u.apellido}` : '');

@Injectable()
export class AsignacionesService {
  constructor(
    private prisma: PrismaService,
    private notificacionesService: NotificacionesService,
  ) {}

  private mapAsignacion = (a: any): AsignacionResponseDto => ({
    id: a.id,
    solicitudId: a.solicitud_id,
    solicitudCodigo: a.solicitudes?.codigo,
    tecnicoId: a.tecnico_id,
    tecnicoNombre: a.tecnicos?.usuarios ? nombre(a.tecnicos.usuarios) : undefined,
    asignadoPor: a.asignado_por,
    asignadoPorNombre: a.usuarios ? nombre(a.usuarios) : undefined,
    motivo: a.motivo,
    activa: a.activa,
    fechaAsignacion: a.fecha_asignacion,
  });

  /** Carga actual = asignaciones activas cuya solicitud sigue abierta. */
  private cargaActual(tecnicoId: number) {
    return this.prisma.asignaciones.count({
      where: { tecnico_id: tecnicoId, activa: true, solicitudes: { estados: { nombre: { in: ESTADOS_ABIERTOS } } } },
    });
  }

  private async cargarSolicitud(id: number) {
    const s = await this.prisma.solicitudes.findUnique({
      where: { id },
      include: { categorias_servicio: true, estados: true, asignaciones: { where: { activa: true } } },
    });
    if (!s) throw new NotFoundException('Solicitud no encontrada');
    return s;
  }

  private async cargarTecnicoValidado(tecnicoId: number, especialidadRequerida: number) {
    const tecnico = await this.prisma.tecnicos.findUnique({
      where: { id: tecnicoId },
      include: { usuarios: true, tecnico_especialidades: true },
    });
    if (!tecnico) throw new NotFoundException('Técnico no encontrado');
    validarTecnicoAsignable({
      activo: tecnico.activo && tecnico.usuarios.activo,
      disponible: tecnico.disponible,
      especialidades: tecnico.tecnico_especialidades.map((te) => te.especialidad_id),
      especialidadRequerida,
      cargaActual: await this.cargaActual(tecnicoId),
      cargaMaxima: tecnico.carga_maxima,
    });
    return tecnico;
  }

  /** Primera asignación: la solicitud debe estar Aprobada y pasa a Asignada. */
  async create(dto: CreateAsignacionDto, user: JwtPayload): Promise<AsignacionResponseDto> {
    const solicitud = await this.cargarSolicitud(dto.solicitudId);
    if (solicitud.asignaciones.length > 0) {
      throw new ConflictException('La solicitud ya tiene un técnico: use la reasignación');
    }
    validarEstadoAsignacion(solicitud.estados.nombre, false);
    const tecnico = await this.cargarTecnicoValidado(dto.tecnicoId, solicitud.categorias_servicio.especialidad_id);

    const asignada = await this.prisma.estados.findUnique({ where: { nombre: ESTADO.ASIGNADA } });
    if (!asignada) throw new UnprocessableEntityException('Estado Asignada no configurado');

    const asig = await this.prisma.$transaction(async (tx) => {
      const a = await tx.asignaciones.create({
        data: { solicitud_id: dto.solicitudId, tecnico_id: dto.tecnicoId, asignado_por: user.sub, motivo: dto.motivo },
      });
      await tx.solicitudes.update({ where: { id: dto.solicitudId }, data: { estado_id: asignada.id } });
      await tx.historial_estados.create({
        data: {
          solicitud_id: dto.solicitudId,
          estado_anterior_id: solicitud.estado_id,
          estado_nuevo_id: asignada.id,
          usuario_id: user.sub,
          comentario: `Asignada a ${nombre(tecnico.usuarios)}: ${dto.motivo}`.slice(0, 300),
        },
      });
      return a;
    });

    const tecnicoNombre = nombre(tecnico.usuarios);
    await Promise.all([
      this.notificacionesService.notificarAsignacion(tecnico.usuario_id, solicitud.codigo, tecnicoNombre, dto.motivo, solicitud.id),
      this.notificacionesService.notificarAsignacion(solicitud.creado_por, solicitud.codigo, tecnicoNombre, dto.motivo, solicitud.id),
    ]);
    return this.findOne(asig.id);
  }

  /** Reasignación: exige justificación; el estado de la solicitud no cambia. */
  async reasignar(id: number, nuevoTecnicoId: number, motivo: string, user: JwtPayload): Promise<AsignacionResponseDto> {
    const anterior = await this.prisma.asignaciones.findUnique({
      where: { id },
      include: { tecnicos: { include: { usuarios: true } } },
    });
    if (!anterior || !anterior.activa) throw new NotFoundException('Asignación activa no encontrada');
    if (anterior.tecnico_id === nuevoTecnicoId) {
      throw new UnprocessableEntityException('El técnico seleccionado ya está asignado a la solicitud');
    }
    const solicitud = await this.cargarSolicitud(anterior.solicitud_id);
    validarEstadoAsignacion(solicitud.estados.nombre, true, motivo);
    const tecnico = await this.cargarTecnicoValidado(nuevoTecnicoId, solicitud.categorias_servicio.especialidad_id);

    const nueva = await this.prisma.$transaction(async (tx) => {
      await tx.asignaciones.update({ where: { id }, data: { activa: false } });
      const a = await tx.asignaciones.create({
        data: {
          solicitud_id: solicitud.id,
          tecnico_id: nuevoTecnicoId,
          asignado_por: user.sub,
          motivo: `Reasignación: ${motivo}`.slice(0, 250),
        },
      });
      // Se audita en el historial sin cambiar de estado.
      await tx.historial_estados.create({
        data: {
          solicitud_id: solicitud.id,
          estado_anterior_id: solicitud.estado_id,
          estado_nuevo_id: solicitud.estado_id,
          usuario_id: user.sub,
          comentario: `Reasignada de ${nombre(anterior.tecnicos.usuarios)} a ${nombre(tecnico.usuarios)}: ${motivo}`.slice(0, 300),
        },
      });
      return a;
    });

    const tecnicoNombre = nombre(tecnico.usuarios);
    await Promise.all([
      this.notificacionesService.notificarDesasignacion(anterior.tecnicos.usuario_id, solicitud.codigo, solicitud.id),
      this.notificacionesService.notificarAsignacion(tecnico.usuario_id, solicitud.codigo, tecnicoNombre, motivo, solicitud.id),
      this.notificacionesService.notificarReasignacion(solicitud.creado_por, solicitud.codigo, tecnicoNombre, motivo, solicitud.id),
    ]);
    return this.findOne(nueva.id);
  }

  /** Quita el técnico: la solicitud vuelve a Aprobada. */
  async desasignar(id: number, user: JwtPayload): Promise<{ message: string }> {
    const asig = await this.prisma.asignaciones.findUnique({
      where: { id },
      include: { tecnicos: true, solicitudes: { include: { estados: true } } },
    });
    if (!asig || !asig.activa) throw new NotFoundException('Asignación activa no encontrada');
    if (![ESTADO.ASIGNADA, ESTADO.PENDIENTE_INFO].includes(asig.solicitudes.estados.nombre as never)) {
      throw new UnprocessableEntityException('Solo se desasigna una solicitud Asignada o Pendiente de información');
    }
    const aprobada = await this.prisma.estados.findUnique({ where: { nombre: ESTADO.APROBADA } });
    await this.prisma.$transaction([
      this.prisma.asignaciones.update({ where: { id }, data: { activa: false } }),
      this.prisma.solicitudes.update({ where: { id: asig.solicitud_id }, data: { estado_id: aprobada!.id } }),
      this.prisma.historial_estados.create({
        data: {
          solicitud_id: asig.solicitud_id,
          estado_anterior_id: asig.solicitudes.estado_id,
          estado_nuevo_id: aprobada!.id,
          usuario_id: user.sub,
          comentario: 'Desasignación de técnico',
        },
      }),
    ]);
    await this.notificacionesService.notificarDesasignacion(asig.tecnicos.usuario_id, asig.solicitudes.codigo, asig.solicitud_id);
    return { message: 'Técnico desasignado correctamente' };
  }

  /**
   * Técnicos candidatos para una solicitud, con su carga actual y si cumplen
   * la especialidad. Lo usa el modal de asignación del frontend.
   */
  async candidatos(solicitudId: number) {
    const solicitud = await this.cargarSolicitud(solicitudId);
    const requerida = solicitud.categorias_servicio.especialidad_id;
    const tecnicos = await this.prisma.tecnicos.findMany({
      where: { activo: true, usuarios: { activo: true } },
      include: { usuarios: true, tecnico_especialidades: { include: { especialidades: true } } },
      orderBy: { id: 'asc' },
    });
    return Promise.all(
      tecnicos.map(async (t) => {
        const carga = await this.cargaActual(t.id);
        const tieneEsp = t.tecnico_especialidades.some((te) => te.especialidad_id === requerida);
        return {
          id: t.id,
          usuarioId: t.usuario_id,
          nombre: nombre(t.usuarios),
          cedula: t.cedula,
          especialidades: t.tecnico_especialidades.map((te) => te.especialidades.nombre),
          especialidad: t.tecnico_especialidades.map((te) => te.especialidades.nombre).join(', '),
          disponible: t.disponible,
          cargaActual: carga,
          cargaMaxima: t.carga_maxima,
          apto: tieneEsp, // cumple la especialidad (disponibilidad y carga van aparte)
          asignadoActualmente: solicitud.asignaciones.some((a) => a.tecnico_id === t.id),
        };
      }),
    );
  }

  async findAll(
    pagination: PaginationDto,
    filters?: { tecnicoId?: number; solicitudId?: number; activa?: boolean },
  ): Promise<PaginatedResponseDto<AsignacionResponseDto>> {
    const { page, limit } = pagination;
    const where: Record<string, unknown> = {};
    if (filters?.tecnicoId) where.tecnico_id = filters.tecnicoId;
    if (filters?.solicitudId) where.solicitud_id = filters.solicitudId;
    if (filters?.activa !== undefined) where.activa = filters.activa;

    const [rows, total] = await Promise.all([
      this.prisma.asignaciones.findMany({
        where,
        include: {
          solicitudes: true,
          tecnicos: { include: { usuarios: { select: { nombre: true, apellido: true } } } },
          usuarios: { select: { nombre: true, apellido: true } },
        },
        orderBy: { fecha_asignacion: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.asignaciones.count({ where }),
    ]);
    return new PaginatedResponseDto(rows.map(this.mapAsignacion), total, page, limit);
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

  async getMisAsignaciones(user: JwtPayload, pagination: PaginationDto) {
    if (user.rol !== RoleNombre.TECNICO || !user.tecnicoId) {
      throw new ForbiddenException('Solo técnicos pueden ver sus asignaciones');
    }
    return this.findAll(pagination, { tecnicoId: user.tecnicoId, activa: true });
  }
}
