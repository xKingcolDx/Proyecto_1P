import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PaginationDto, PaginatedResponseDto } from '../../common/dto/pagination.dto';
import { CreateSolicitudDto } from './dto/create-solicitud.dto';
import { UpdateSolicitudDto } from './dto/update-solicitud.dto';
import { SolicitudResponseDto } from './dto/solicitud-response.dto';
import { CambiarEstadoDto } from './dto/cambiar-estado.dto';
import { RoleNombre } from '../usuarios/enums/role-nombre.enum';
import { JwtPayload } from '../../modules/auth/interfaces/jwt-payload.interface';
import { NotificacionesService } from '../notificaciones/notificaciones.service';

@Injectable()
export class SolicitudesService {
  constructor(
    private prisma: PrismaService,
    private notificacionesService: NotificacionesService,
  ) {}

  private mapSolicitud(s: any): SolicitudResponseDto {
    return {
      id: s.id,
      codigo: s.codigo,
      clienteId: s.cliente_id,
      clienteRazonSocial: s.clientes?.razon_social,
      sedeId: s.sede_id,
      sedeNombre: s.sedes?.nombre,
      categoriaId: s.categoria_id,
      categoriaNombre: s.categorias_servicio?.nombre,
      prioridad: s.prioridades?.nombre,
      estadoId: s.estado_id,
      estadoNombre: s.estados?.nombre,
      creadoPor: s.creado_por,
      creadoPorNombre: s.usuarios?.nombre ? `${s.usuarios.nombre} ${s.usuarios.apellido}` : undefined,
      descripcion: s.descripcion,
      equipoAfectado: s.equipo_afectado,
      fechaRegistro: s.fecha_registro,
      fechaLimite: s.fecha_limite,
      fechaResolucion: s.fecha_resolucion,
      fechaCierre: s.fecha_cierre,
      resolucion: s.resolucion,
      adjuntos: s.adjuntos || [],
      historialEstados: s.historial_estados || [],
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

  private generateCodigo(): string {
    const fecha = new Date();
    const año = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');
    const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
    return `SOL-${año}${mes}${dia}-${random}`;
  }

  async create(dto: CreateSolicitudDto, user: JwtPayload): Promise<SolicitudResponseDto> {
    // Validar cliente
    const cliente = await this.prisma.clientes.findUnique({ where: { id: dto.clienteId } });
    if (!cliente) throw new NotFoundException('Cliente no encontrado');
    if (cliente.usuario_id !== user.clienteId && user.rol !== RoleNombre.ADMIN && user.rol !== RoleNombre.COORDINADOR) {
      throw new ForbiddenException('No puedes crear solicitudes para este cliente');
    }

    // Validar sede
    const sede = await this.prisma.sedes.findUnique({ where: { id: dto.sedeId } });
    if (!sede || sede.cliente_id !== dto.clienteId) {
      throw new NotFoundException('Sede no encontrada o no pertenece al cliente');
    }

    // Validar categoría
    const categoria = await this.prisma.categorias_servicio.findUnique({ where: { id: dto.categoriaId } });
    if (!categoria || !categoria.activo) throw new NotFoundException('Categoría no encontrada o inactiva');

    // Validar prioridad
    const prioridad = await this.prisma.prioridades.findUnique({ where: { nombre: dto.prioridad }, select: { id: true, nombre: true, orden: true, plazo_horas: true, activo: true } });
    if (!prioridad || !prioridad.activo) throw new NotFoundException('Prioridad no encontrada o inactiva');

    // Obtener estado inicial (Pendiente)
    const estadoInicial = await this.prisma.estados.findFirst({ where: { nombre: 'Pendiente' } });
    if (!estadoInicial) throw new BadRequestException('Estado inicial no configurado');

    // Calcular fecha límite según SLA si no se proporciona
    let fechaLimite = dto.fechaLimite;
    if (!fechaLimite && prioridad.plazo_horas) {
      fechaLimite = new Date(Date.now() + prioridad.plazo_horas * 60 * 60 * 1000);
    }

    const codigo = this.generateCodigo();
    // Verificar unicidad
    const existing = await this.prisma.solicitudes.findUnique({ where: { codigo } });
    if (existing) return this.create(dto, user); // Reintentar

    const solicitud = await this.prisma.$transaction(async (tx: any) => {
      const sol = await tx.solicitudes.create({
        data: {
          codigo,
          cliente_id: dto.clienteId,
          sede_id: dto.sedeId,
          categoria_id: dto.categoriaId,
          prioridad_id: prioridad.id,
          estado_id: estadoInicial.id,
          creado_por: user.sub,
          descripcion: dto.descripcion,
          equipo_afectado: dto.equipoAfectado,
          fecha_limite: fechaLimite,
        },
      });

      // Registrar en historial
      await tx.historial_estados.create({
        data: {
          solicitud_id: sol.id,
          estado_nuevo_id: estadoInicial.id,
          usuario_id: user.sub,
          comentario: 'Solicitud creada',
        },
      });

      // Notificar a coordinadores/admins (fuera de la transacción para usar NotificacionesService)
      const coordinadores = await tx.usuarios.findMany({
        where: { rol_id: { in: [1, 2] }, activo: true }, // admin=1, coordinador=2
        select: { id: true },
      });

      return { sol, coordinadores: coordinadores.map((c: any) => c.id) };
    });

    // Notificar via NotificacionesService (WebSocket + DB)
    await Promise.all(
      solicitud.coordinadores.map((uid: number) =>
        this.notificacionesService.notificarNuevaSolicitud(uid, solicitud.sol.codigo, cliente.razon_social),
      ),
    );

    return this.findOne(solicitud.sol.id);
  }

  async findAll(
    pagination: PaginationDto,
    filters?: {
      clienteId?: number;
      sedeId?: number;
      categoriaId?: number;
      prioridad?: string;
      estadoId?: number;
      tecnicoId?: number;
      search?: string;
      fechaDesde?: string;
      fechaHasta?: string;
    },
  ): Promise<PaginatedResponseDto<SolicitudResponseDto>> {
    const { page, limit } = pagination;
    const where: any = {};

    if (filters?.clienteId) where.cliente_id = filters.clienteId;
    if (filters?.sedeId) where.sede_id = filters.sedeId;
    if (filters?.categoriaId) where.categoria_id = filters.categoriaId;
    if (filters?.prioridad) where.prioridades = { nombre: filters.prioridad };
    if (filters?.estadoId) where.estado_id = filters.estadoId;
    if (filters?.tecnicoId) {
      where.asignaciones = { some: { tecnico_id: filters.tecnicoId, activa: true } };
    }
    if (filters?.search) {
      where.OR = [
        { codigo: { contains: filters.search, mode: 'insensitive' } },
        { descripcion: { contains: filters.search, mode: 'insensitive' } },
        { equipo_afectado: { contains: filters.search, mode: 'insensitive' } },
        { clientes: { razon_social: { contains: filters.search, mode: 'insensitive' } } },
      ];
    }
    if (filters?.fechaDesde || filters?.fechaHasta) {
      where.fecha_registro = {};
      if (filters.fechaDesde) where.fecha_registro.gte = new Date(filters.fechaDesde);
      if (filters.fechaHasta) where.fecha_registro.lte = new Date(filters.fechaHasta);
    }

    return this.paginate(
      (opts) =>
        this.prisma.solicitudes.findMany({
          ...opts,
          where,
          include: {
            clientes: true,
            sedes: true,
            categorias_servicio: true,
            prioridades: true,
            estados: true,
            usuarios: { select: { nombre: true, apellido: true } },
            adjuntos: true,
            historial_estados: {
              include: {
                estados_historial_estados_estado_anterior_idToestados: true,
                estados_historial_estados_estado_nuevo_idToestados: true,
                usuarios: { select: { nombre: true, apellido: true } },
              },
              orderBy: { fecha: 'desc' },
            },
            asignaciones: { where: { activa: true }, include: { tecnicos: { include: { usuarios: { select: { nombre: true, apellido: true } } } } } },
          },
          orderBy: { fecha_registro: 'desc' },
        }),
      () => this.prisma.solicitudes.count({ where }),
      page,
      limit,
    ).then((res) => ({ ...res, data: res.data.map(this.mapSolicitud) }));
  }

  async findOne(id: number): Promise<SolicitudResponseDto> {
    const solicitud = await this.prisma.solicitudes.findUnique({
      where: { id },
      include: {
        clientes: true,
        sedes: true,
        categorias_servicio: true,
        prioridades: true,
        estados: true,
        usuarios: { select: { nombre: true, apellido: true } },
        adjuntos: true,
        historial_estados: {
          include: {
            estados_historial_estados_estado_anterior_idToestados: true,
            estados_historial_estados_estado_nuevo_idToestados: true,
            usuarios: { select: { nombre: true, apellido: true } },
          },
          orderBy: { fecha: 'desc' },
        },
        asignaciones: { where: { activa: true }, include: { tecnicos: { include: { usuarios: { select: { nombre: true, apellido: true } } } } } },
      },
    });
    if (!solicitud) throw new NotFoundException('Solicitud no encontrada');
    return this.mapSolicitud(solicitud);
  }

  async findByCodigo(codigo: string): Promise<SolicitudResponseDto> {
    const solicitud = await this.prisma.solicitudes.findUnique({
      where: { codigo },
      include: {
        clientes: true,
        sedes: true,
        categorias_servicio: true,
        prioridades: true,
        estados: true,
        usuarios: { select: { nombre: true, apellido: true } },
        adjuntos: true,
        historial_estados: {
          include: {
            estados_historial_estados_estado_anterior_idToestados: true,
            estados_historial_estados_estado_nuevo_idToestados: true,
            usuarios: { select: { nombre: true, apellido: true } },
          },
          orderBy: { fecha: 'desc' },
        },
        asignaciones: { where: { activa: true }, include: { tecnicos: { include: { usuarios: { select: { nombre: true, apellido: true } } } } } },
      },
    });
    if (!solicitud) throw new NotFoundException('Solicitud no encontrada');
    return this.mapSolicitud(solicitud);
  }

  async update(id: number, dto: UpdateSolicitudDto, user: JwtPayload): Promise<SolicitudResponseDto> {
    const solicitud = await this.findOne(id);

    if (solicitud.estadoId >= 6) throw new BadRequestException('No se puede modificar una solicitud cerrada o cancelada');

    if (dto.clienteId) {
      const cliente = await this.prisma.clientes.findUnique({ where: { id: dto.clienteId } });
      if (!cliente) throw new NotFoundException('Cliente no encontrado');
    }

    if (dto.sedeId) {
      const sede = await this.prisma.sedes.findUnique({ where: { id: dto.sedeId } });
      if (!sede || (dto.clienteId && sede.cliente_id !== dto.clienteId) || (!dto.clienteId && sede.cliente_id !== solicitud.clienteId)) {
        throw new NotFoundException('Sede no encontrada o no pertenece al cliente');
      }
    }

    if (dto.categoriaId) {
      const categoria = await this.prisma.categorias_servicio.findUnique({ where: { id: dto.categoriaId } });
      if (!categoria || !categoria.activo) throw new NotFoundException('Categoría no encontrada o inactiva');
    }

    if (dto.prioridad) {
      const prioridad = await this.prisma.prioridades.findUnique({ where: { nombre: dto.prioridad }, select: { id: true, nombre: true, orden: true, plazo_horas: true, activo: true } });
      if (!prioridad || !prioridad.activo) throw new NotFoundException('Prioridad no encontrada o inactiva');
    }

    const data: any = { ...dto };
    if (dto.prioridad) {
      const prioridad = await this.prisma.prioridades.findUnique({ where: { nombre: dto.prioridad } });
      data.prioridad_id = prioridad!.id;
    }
    delete data.prioridad;

    await this.prisma.solicitudes.update({ where: { id }, data });

    return this.findOne(id);
  }

  async cambiarEstado(id: number, dto: CambiarEstadoDto, user: JwtPayload): Promise<SolicitudResponseDto> {
    const solicitud = await this.findOne(id);
    const nuevoEstado = await this.prisma.estados.findUnique({ where: { id: dto.estadoId } });
    if (!nuevoEstado) throw new NotFoundException('Estado no encontrado');

    // Validar transición de estado
    const transicionesValidas: Record<number, number[]> = {
      1: [2, 8], // Pendiente -> Asignado, Cancelado
      2: [3, 1, 8], // Asignado -> En Proceso, Pendiente, Cancelado
      3: [4, 5, 8], // En Proceso -> En Espera, Resuelto, Cancelado
      4: [3, 5, 8], // En Espera -> En Proceso, Resuelto, Cancelado
      5: [6, 3, 8], // Resuelto -> Cerrado, En Proceso, Cancelado
      6: [], // Cerrado -> ninguno
      7: [3], // Cancelado -> En Proceso (reabrir)
    };

    if (!transicionesValidas[solicitud.estadoId]?.includes(dto.estadoId)) {
      throw new BadRequestException(`Transición de estado inválida: ${solicitud.estadoNombre} -> ${nuevoEstado.nombre}`);
    }

    const data: any = { estado_id: dto.estadoId };
    if (nuevoEstado.es_final) {
      data.fecha_cierre = new Date();
      if (dto.estadoId === 5) data.fecha_resolucion = new Date(); // Resuelto
    }

    await this.prisma.$transaction(async (tx: any) => {
      await tx.solicitudes.update({ where: { id }, data });

      await tx.historial_estados.create({
        data: {
          solicitud_id: id,
          estado_anterior_id: solicitud.estadoId,
          estado_nuevo_id: dto.estadoId,
          usuario_id: user.sub,
          comentario: dto.comentario,
        },
      });
    });

    // Notificar via NotificacionesService (WebSocket + DB)
    const notificarA = [solicitud.creadoPor];
    const asignacion = solicitud.asignaciones?.[0];
    if (asignacion) notificarA.push(asignacion.tecnicoId);

    await Promise.all(
      notificarA.map((uid: number) =>
        this.notificacionesService.notificarCambioEstado(uid, solicitud.codigo, nuevoEstado.nombre, dto.comentario),
      ),
    );

    // Si se cerró, notificar cierre
    if (nuevoEstado.es_final) {
      await Promise.all(
        notificarA.map((uid: number) =>
          this.notificacionesService.notificarCierre(uid, solicitud.codigo),
        ),
      );
    }

    return this.findOne(id);
  }

  async delete(id: number): Promise<{ message: string }> {
    const solicitud = await this.findOne(id);
    if (solicitud.estadoId >= 3) throw new BadRequestException('No se puede eliminar una solicitud en proceso');
    await this.prisma.solicitudes.delete({ where: { id } });
    return { message: 'Solicitud eliminada' };
  }

  async getMisSolicitudes(user: JwtPayload, pagination: PaginationDto): Promise<PaginatedResponseDto<SolicitudResponseDto>> {
    if (user.rol === RoleNombre.CLIENTE) {
      return this.findAll(pagination, { clienteId: user.clienteId });
    }
    if (user.rol === RoleNombre.TECNICO) {
      return this.findAll(pagination, { tecnicoId: user.tecnicoId });
    }
    return this.findAll(pagination);
  }
}