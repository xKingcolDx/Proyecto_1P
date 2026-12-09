import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PaginatedResponseDto } from '../../common/dto/pagination.dto';
import { CreateSolicitudDto } from './dto/create-solicitud.dto';
import { UpdateSolicitudDto } from './dto/update-solicitud.dto';
import { SolicitudResponseDto } from './dto/solicitud-response.dto';
import { CambiarEstadoDto } from './dto/cambiar-estado.dto';
import { FiltrosSolicitudDto } from './dto/filtros-solicitud.dto';
import { RoleNombre } from '../usuarios/enums/role-nombre.enum';
import { JwtPayload } from '../../modules/auth/interfaces/jwt-payload.interface';
import { NotificacionesService } from '../notificaciones/notificaciones.service';
import {
  ESTADO,
  ESTADOS_ABIERTOS,
  calcularFechaLimite,
  estadoPlazo,
  validarTransicion,
} from './reglas-negocio';

const nombre = (u?: { nombre: string; apellido: string } | null) =>
  u ? `${u.nombre} ${u.apellido}` : undefined;

const INCLUDE_ASIGNACION_ACTIVA = {
  where: { activa: true },
  include: { tecnicos: { include: { usuarios: { select: { nombre: true, apellido: true } } } } },
};

/** Relaciones para listados (sin historial ni adjuntos, más liviano). */
const INCLUDE_LISTA = {
  clientes: true,
  sedes: true,
  categorias_servicio: true,
  prioridades: true,
  estados: true,
  usuarios: { select: { nombre: true, apellido: true } },
  asignaciones: INCLUDE_ASIGNACION_ACTIVA,
};

/** Relaciones para el detalle de una solicitud. */
const INCLUDE_DETALLE = {
  ...INCLUDE_LISTA,
  adjuntos: true,
  historial_estados: {
    include: {
      estados_historial_estados_estado_anterior_idToestados: true,
      estados_historial_estados_estado_nuevo_idToestados: true,
      usuarios: { select: { nombre: true, apellido: true } },
    },
    orderBy: [{ fecha: 'desc' as const }, { id: 'desc' as const }],
  },
};

@Injectable()
export class SolicitudesService {
  constructor(
    private prisma: PrismaService,
    private notificacionesService: NotificacionesService,
  ) {}

  private mapSolicitud = (s: any): SolicitudResponseDto => {
    const asig = s.asignaciones?.[0];
    const plazo = estadoPlazo(s.fecha_limite, s.prioridades?.plazo_horas ?? 24, s.estados?.nombre);
    return {
      id: s.id,
      codigo: s.codigo,
      clienteId: s.cliente_id,
      clienteRazonSocial: s.clientes?.razon_social,
      sedeId: s.sede_id,
      sedeNombre: s.sedes?.nombre,
      categoriaId: s.categoria_id,
      categoriaNombre: s.categorias_servicio?.nombre,
      especialidadId: s.categorias_servicio?.especialidad_id,
      prioridad: s.prioridades?.nombre,
      plazoHoras: s.prioridades?.plazo_horas,
      estadoId: s.estado_id,
      estadoNombre: s.estados?.nombre,
      creadoPor: s.creado_por,
      creadoPorNombre: nombre(s.usuarios),
      descripcion: s.descripcion,
      equipoAfectado: s.equipo_afectado,
      fechaRegistro: s.fecha_registro,
      fechaLimite: s.fecha_limite,
      fechaResolucion: s.fecha_resolucion,
      fechaCierre: s.fecha_cierre,
      resolucion: s.resolucion,
      ...plazo,
      tecnico: asig
        ? { id: asig.tecnico_id, usuarioId: asig.tecnicos?.usuario_id, nombre: nombre(asig.tecnicos?.usuarios) }
        : null,
      asignacionId: asig?.id ?? null,
      adjuntos: (s.adjuntos ?? []).map((a: any) => ({
        id: a.id,
        nombre: a.nombre_archivo,
        tipoMime: a.tipo_mime,
        tamanoBytes: a.tamano_bytes,
        subidoEn: a.subido_en,
      })),
      historialEstados: (s.historial_estados ?? []).map((h: any) => ({
        id: h.id,
        estadoAnterior: h.estados_historial_estados_estado_anterior_idToestados?.nombre ?? null,
        estadoNuevo: h.estados_historial_estados_estado_nuevo_idToestados?.nombre,
        usuario: nombre(h.usuarios),
        comentario: h.comentario,
        fecha: h.fecha,
      })),
    };
  };

  /** Visibilidad por rol: el cliente ve lo suyo y el técnico lo que tiene asignado. */
  private alcancePorRol(user: JwtPayload): Record<string, unknown> {
    if (user.rol === RoleNombre.CLIENTE) return { cliente_id: user.clienteId ?? -1 };
    if (user.rol === RoleNombre.TECNICO) {
      return { asignaciones: { some: { tecnico_id: user.tecnicoId ?? -1, activa: true } } };
    }
    return {};
  }

  private verificarAcceso(s: any, user: JwtPayload) {
    if (user.rol === RoleNombre.CLIENTE && s.cliente_id !== user.clienteId) {
      throw new ForbiddenException('No tienes acceso a esta solicitud');
    }
    if (user.rol === RoleNombre.TECNICO && !s.asignaciones?.some((a: any) => a.tecnico_id === user.tecnicoId)) {
      throw new ForbiddenException('La solicitud no está asignada a ti');
    }
  }

  private async estadoPorNombre(nombreEstado: string) {
    const e = await this.prisma.estados.findUnique({ where: { nombre: nombreEstado } });
    if (!e) throw new BadRequestException(`Estado "${nombreEstado}" no existe`);
    return e;
  }

  /** Código correlativo por año: SOL-2026-0004. */
  private async siguienteCodigo(): Promise<string> {
    const prefijo = `SOL-${new Date().getFullYear()}-`;
    const ultimo = await this.prisma.solicitudes.findFirst({
      where: { codigo: { startsWith: prefijo } },
      orderBy: { codigo: 'desc' },
      select: { codigo: true },
    });
    const n = ultimo ? parseInt(ultimo.codigo.slice(prefijo.length), 10) + 1 : 1;
    return `${prefijo}${String(n).padStart(4, '0')}`;
  }

  async create(dto: CreateSolicitudDto, user: JwtPayload): Promise<SolicitudResponseDto> {
    const clienteId = user.rol === RoleNombre.CLIENTE ? user.clienteId : dto.clienteId;
    if (!clienteId) throw new BadRequestException('Debe indicar el cliente de la solicitud');

    const cliente = await this.prisma.clientes.findUnique({ where: { id: clienteId } });
    if (!cliente || !cliente.activo) throw new NotFoundException('Cliente no encontrado o inactivo');

    const sede = await this.prisma.sedes.findUnique({ where: { id: dto.sedeId } });
    if (!sede || sede.cliente_id !== clienteId || !sede.activo) {
      throw new UnprocessableEntityException('La sede no pertenece al cliente o está inactiva');
    }

    const categoria = await this.prisma.categorias_servicio.findUnique({ where: { id: dto.categoriaId } });
    if (!categoria || !categoria.activo) throw new NotFoundException('Categoría no encontrada o inactiva');

    const prioridad = await this.prisma.prioridades.findUnique({ where: { nombre: dto.prioridad } });
    if (!prioridad) throw new NotFoundException('Prioridad no encontrada');

    const registrada = await this.estadoPorNombre(ESTADO.REGISTRADA);
    const ahora = new Date();

    // Reintenta si dos registros simultáneos generan el mismo código (P2002).
    let creada: { id: number; codigo: string } | null = null;
    for (let intento = 0; intento < 3 && !creada; intento++) {
      const codigo = await this.siguienteCodigo();
      try {
        creada = await this.prisma.$transaction(async (tx) => {
          const sol = await tx.solicitudes.create({
            data: {
              codigo,
              cliente_id: clienteId,
              sede_id: dto.sedeId,
              categoria_id: dto.categoriaId,
              prioridad_id: prioridad.id,
              estado_id: registrada.id,
              creado_por: user.sub,
              descripcion: dto.descripcion.trim(),
              equipo_afectado: dto.equipoAfectado?.trim() || null,
              fecha_registro: ahora,
              fecha_limite: calcularFechaLimite(ahora, prioridad.plazo_horas),
            },
          });
          await tx.historial_estados.create({
            data: {
              solicitud_id: sol.id,
              estado_nuevo_id: registrada.id,
              usuario_id: user.sub,
              comentario: 'Solicitud registrada',
            },
          });
          return sol;
        });
      } catch (e: any) {
        if (e?.code !== 'P2002') throw e;
      }
    }
    if (!creada) throw new BadRequestException('No se pudo generar el código de la solicitud, intente de nuevo');

    const coordinadores = await this.prisma.usuarios.findMany({
      where: { activo: true, roles: { nombre: { in: [RoleNombre.ADMIN, RoleNombre.COORDINADOR] } } },
      select: { id: true },
    });
    await Promise.all(
      coordinadores.map((c) =>
        this.notificacionesService.notificarNuevaSolicitud(c.id, creada.codigo, cliente.razon_social, creada.id),
      ),
    );

    return this.findOne(creada.id, user);
  }

  async findAll(f: FiltrosSolicitudDto, user: JwtPayload): Promise<PaginatedResponseDto<SolicitudResponseDto>> {
    const { page, limit } = f;
    const and: Record<string, unknown>[] = [this.alcancePorRol(user)];

    if (f.clienteId) and.push({ cliente_id: f.clienteId });
    if (f.sedeId) and.push({ sede_id: f.sedeId });
    if (f.categoriaId) and.push({ categoria_id: f.categoriaId });
    if (f.prioridad) and.push({ prioridades: { nombre: f.prioridad } });
    if (f.estadoId) and.push({ estado_id: f.estadoId });
    if (f.estado) and.push({ estados: { nombre: f.estado } });
    if (f.tecnicoId) and.push({ asignaciones: { some: { tecnico_id: f.tecnicoId, activa: true } } });
    const texto = (f.search ?? f.q)?.trim();
    if (texto) {
      and.push({
        OR: [
          { codigo: { contains: texto, mode: 'insensitive' } },
          { descripcion: { contains: texto, mode: 'insensitive' } },
          { equipo_afectado: { contains: texto, mode: 'insensitive' } },
          { clientes: { razon_social: { contains: texto, mode: 'insensitive' } } },
        ],
      });
    }
    if (f.fechaDesde) and.push({ fecha_registro: { gte: new Date(f.fechaDesde) } });
    if (f.fechaHasta) and.push({ fecha_registro: { lte: new Date(`${f.fechaHasta}T23:59:59.999`) } });
    if (f.vencidas) {
      and.push({ fecha_limite: { lt: new Date() }, estados: { nombre: { in: ESTADOS_ABIERTOS } } });
    }

    const where = { AND: and };
    const [rows, total] = await Promise.all([
      this.prisma.solicitudes.findMany({
        where,
        include: INCLUDE_LISTA,
        orderBy: { fecha_registro: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.solicitudes.count({ where }),
    ]);
    return new PaginatedResponseDto(rows.map(this.mapSolicitud), total, page, limit);
  }

  async findOne(id: number, user?: JwtPayload): Promise<SolicitudResponseDto> {
    const solicitud = await this.prisma.solicitudes.findUnique({ where: { id }, include: INCLUDE_DETALLE });
    if (!solicitud) throw new NotFoundException('Solicitud no encontrada');
    if (user) this.verificarAcceso(solicitud, user);
    return this.mapSolicitud(solicitud);
  }

  async findByCodigo(codigo: string, user: JwtPayload): Promise<SolicitudResponseDto> {
    const s = await this.prisma.solicitudes.findUnique({ where: { codigo }, select: { id: true } });
    if (!s) throw new NotFoundException('Solicitud no encontrada');
    return this.findOne(s.id, user);
  }

  async update(id: number, dto: UpdateSolicitudDto, user: JwtPayload): Promise<SolicitudResponseDto> {
    const actual = await this.findOne(id, user);
    if (actual.estadoNombre !== ESTADO.REGISTRADA) {
      throw new UnprocessableEntityException('Solo se puede editar una solicitud en estado Registrada');
    }
    const data: Record<string, unknown> = {};
    if (dto.sedeId) {
      const sede = await this.prisma.sedes.findUnique({ where: { id: dto.sedeId } });
      if (!sede || sede.cliente_id !== actual.clienteId) {
        throw new UnprocessableEntityException('La sede no pertenece al cliente');
      }
      data.sede_id = dto.sedeId;
    }
    if (dto.categoriaId) {
      const cat = await this.prisma.categorias_servicio.findUnique({ where: { id: dto.categoriaId } });
      if (!cat || !cat.activo) throw new NotFoundException('Categoría no encontrada o inactiva');
      data.categoria_id = dto.categoriaId;
    }
    if (dto.prioridad) {
      const p = await this.prisma.prioridades.findUnique({ where: { nombre: dto.prioridad } });
      if (!p) throw new NotFoundException('Prioridad no encontrada');
      data.prioridad_id = p.id;
      data.fecha_limite = calcularFechaLimite(new Date(actual.fechaRegistro), p.plazo_horas);
    }
    if (dto.descripcion) data.descripcion = dto.descripcion.trim();
    if (dto.equipoAfectado !== undefined) data.equipo_afectado = dto.equipoAfectado?.trim() || null;

    await this.prisma.solicitudes.update({ where: { id }, data });
    return this.findOne(id, user);
  }

  async cambiarEstado(id: number, dto: CambiarEstadoDto, user: JwtPayload): Promise<SolicitudResponseDto> {
    const solicitud = await this.findOne(id, user);

    const nuevo = dto.estado
      ? await this.estadoPorNombre(dto.estado)
      : dto.estadoId
        ? await this.prisma.estados.findUnique({ where: { id: dto.estadoId } })
        : null;
    if (!nuevo) throw new BadRequestException('Debe indicar el nuevo estado');

    const t = validarTransicion({
      actual: solicitud.estadoNombre!,
      nuevo: nuevo.nombre,
      rol: user.rol,
      comentario: dto.comentario,
      resolucion: dto.resolucion,
      resolucionExistente: solicitud.resolucion,
    });

    const ahora = new Date();
    const data: Record<string, unknown> = { estado_id: nuevo.id };
    if (dto.resolucion?.trim()) data.resolucion = dto.resolucion.trim();
    if (nuevo.nombre === ESTADO.RESUELTA) data.fecha_resolucion = ahora;
    if (nuevo.nombre === ESTADO.CERRADA) data.fecha_cierre = ahora;
    if (t.reapertura) {
      data.fecha_cierre = null;
      data.fecha_resolucion = null;
    }

    const texto = dto.comentario?.trim() || (dto.resolucion ? `Resolución: ${dto.resolucion.trim()}` : null);
    const comentario = (t.reapertura ? `Reapertura: ${texto}` : texto)?.slice(0, 300) ?? null;

    await this.prisma.$transaction([
      this.prisma.solicitudes.update({ where: { id }, data }),
      this.prisma.historial_estados.create({
        data: {
          solicitud_id: id,
          estado_anterior_id: solicitud.estadoId,
          estado_nuevo_id: nuevo.id,
          usuario_id: user.sub,
          comentario,
        },
      }),
    ]);

    // Notifica a quien registró la solicitud y al técnico asignado (ids de usuario).
    const destinatarios = new Set<number>([solicitud.creadoPor]);
    if (solicitud.tecnico?.usuarioId) destinatarios.add(solicitud.tecnico.usuarioId);
    destinatarios.delete(user.sub);
    await Promise.all(
      [...destinatarios].map((uid) =>
        nuevo.nombre === ESTADO.CERRADA
          ? this.notificacionesService.notificarCierre(uid, solicitud.codigo, id)
          : this.notificacionesService.notificarCambioEstado(uid, solicitud.codigo, nuevo.nombre, dto.comentario, id),
      ),
    );

    return this.findOne(id, user);
  }

  /**
   * El historial es inalterable (trigger trg_historial_inalterable) y la FK
   * es RESTRICT, así que una solicitud nunca se borra: se cancela.
   */
  async delete(id: number): Promise<{ message: string }> {
    await this.findOne(id);
    throw new UnprocessableEntityException(
      'Las solicitudes no se eliminan porque su historial es inalterable: cámbiela a Cancelada',
    );
  }
}
