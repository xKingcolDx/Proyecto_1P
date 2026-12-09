import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DashboardFiltersDto } from './dto/dashboard-filters.dto';
import { DashboardResponseDto } from './dto/dashboard-response.dto';
import {
  DashboardMetricDto,
  DashboardTrendDto,
  TecnicoCargaDto,
  SlaCumplimientoDto,
  VencimientosDto,
} from './dto/dashboard-metric.dto';
import { RoleNombre } from '../usuarios/enums/role-nombre.enum';
import { JwtPayload } from '../auth/interfaces/jwt-payload.interface';
import { ESTADO, ESTADOS_ABIERTOS } from '../solicitudes/reglas-negocio';

const HORA = 3_600_000;
const COLOR_ESTADO: Record<string, string> = {
  [ESTADO.REGISTRADA]: '#64748B',
  [ESTADO.APROBADA]: '#0EA5E9',
  [ESTADO.ASIGNADA]: '#6366F1',
  [ESTADO.EN_PROCESO]: '#F59E0B',
  [ESTADO.PENDIENTE_INFO]: '#F97316',
  [ESTADO.RESUELTA]: '#10B981',
  [ESTADO.CERRADA]: '#0F766E',
  [ESTADO.CANCELADA]: '#EF4444',
};
const COLOR_PRIORIDAD: Record<string, string> = { Crítica: '#DC2626', Alta: '#F97316', Media: '#F59E0B', Baja: '#3B82F6' };

type Fila = {
  estado: string;
  prioridad: string;
  fechaRegistro: Date;
  fechaLimite: Date;
  fechaResolucion: Date | null;
};

const promedio = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : 0);
const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 1000) / 10 : 100);
const abierta = (f: Fila) => (ESTADOS_ABIERTOS as string[]).includes(f.estado);
const resuelta = (f: Fila) => f.fechaResolucion !== null && (f.estado === ESTADO.RESUELTA || f.estado === ESTADO.CERRADA);

/**
 * Indicadores del panel. Se calculan en memoria a partir de una sola consulta
 * filtrada (sin SQL concatenado), respetando la visibilidad por rol.
 */
@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}

  private where(f: DashboardFiltersDto, user: JwtPayload) {
    const and: Record<string, unknown>[] = [];
    if (f.fechaDesde) and.push({ fecha_registro: { gte: new Date(f.fechaDesde) } });
    if (f.fechaHasta) and.push({ fecha_registro: { lte: new Date(`${f.fechaHasta}T23:59:59.999`) } });
    if (f.clienteId) and.push({ cliente_id: Number(f.clienteId) });
    if (f.sedeId) and.push({ sede_id: Number(f.sedeId) });
    if (f.categoriaId) and.push({ categoria_id: Number(f.categoriaId) });
    if (f.prioridad) and.push({ prioridades: { nombre: f.prioridad } });
    if (f.tecnicoId) and.push({ asignaciones: { some: { tecnico_id: Number(f.tecnicoId), activa: true } } });
    if (user.rol === RoleNombre.CLIENTE) and.push({ cliente_id: user.clienteId ?? -1 });
    if (user.rol === RoleNombre.TECNICO) {
      and.push({ asignaciones: { some: { tecnico_id: user.tecnicoId ?? -1, activa: true } } });
    }
    return { AND: and };
  }

  async getIndicadores(filters: DashboardFiltersDto, user: JwtPayload): Promise<DashboardResponseDto> {
    const [estados, prioridades, rows] = await Promise.all([
      this.prisma.estados.findMany({ orderBy: { id: 'asc' } }),
      this.prisma.prioridades.findMany({ orderBy: { orden: 'asc' } }),
      this.prisma.solicitudes.findMany({
        where: this.where(filters, user),
        select: {
          fecha_registro: true,
          fecha_limite: true,
          fecha_resolucion: true,
          estados: { select: { nombre: true } },
          prioridades: { select: { nombre: true } },
        },
      }),
    ]);
    const filas: Fila[] = rows.map((r) => ({
      estado: r.estados.nombre,
      prioridad: r.prioridades.nombre,
      fechaRegistro: r.fecha_registro,
      fechaLimite: r.fecha_limite,
      fechaResolucion: r.fecha_resolucion,
    }));

    const verCarga = user.rol === RoleNombre.ADMIN || user.rol === RoleNombre.COORDINADOR;
    return {
      solicitudesPorEstado: estados.map(
        (e): DashboardMetricDto => ({
          label: e.nombre,
          value: filas.filter((f) => f.estado === e.nombre).length,
          color: COLOR_ESTADO[e.nombre] ?? '#6B7280',
        }),
      ),
      solicitudesPorPrioridad: prioridades.map(
        (p): DashboardMetricDto => ({
          label: p.nombre,
          value: filas.filter((f) => f.prioridad === p.nombre).length,
          color: COLOR_PRIORIDAD[p.nombre] ?? '#6B7280',
        }),
      ),
      cargaPorTecnico: verCarga ? await this.cargaPorTecnico(filters) : [],
      slaCumplimiento: prioridades.map((p) => this.sla(p.nombre, filas.filter((f) => f.prioridad === p.nombre))),
      vencimientos: this.vencimientos(filas),
      tendenciaTemporal: this.tendencia(filas),
      resumen: this.resumen(filas),
    };
  }

  private async cargaPorTecnico(filters: DashboardFiltersDto): Promise<TecnicoCargaDto[]> {
    const tecnicos = await this.prisma.tecnicos.findMany({
      where: { activo: true, ...(filters.tecnicoId ? { id: Number(filters.tecnicoId) } : {}) },
      include: {
        usuarios: { select: { nombre: true, apellido: true } },
        asignaciones: {
          where: { activa: true, solicitudes: { estados: { nombre: { in: ESTADOS_ABIERTOS } } } },
          select: { id: true },
        },
      },
      orderBy: { id: 'asc' },
    });
    return tecnicos.map((t) => {
      const activas = t.asignaciones.length;
      const porcentaje = t.carga_maxima > 0 ? Math.round((activas / t.carga_maxima) * 100) : 0;
      const estado =
        porcentaje >= 100 ? 'Sobrecargado' : porcentaje >= 80 ? 'Carga alta' : porcentaje >= 50 ? 'Carga media' : 'Disponible';
      return {
        tecnicoId: t.id,
        tecnicoNombre: `${t.usuarios.nombre} ${t.usuarios.apellido}`,
        asignacionesActivas: activas,
        cargaMaxima: t.carga_maxima,
        porcentajeCarga: porcentaje,
        estado: t.disponible ? estado : 'No disponible',
      };
    });
  }

  /** Cumplimiento del plazo: resueltas antes de la fecha límite / evaluables. */
  private sla(prioridad: string, filas: Fila[]): SlaCumplimientoDto {
    const ahora = Date.now();
    const resueltas = filas.filter(resuelta);
    const cumplidas = resueltas.filter((f) => f.fechaResolucion! <= f.fechaLimite).length;
    const vencidas =
      resueltas.filter((f) => f.fechaResolucion! > f.fechaLimite).length +
      filas.filter((f) => abierta(f) && f.fechaLimite.getTime() < ahora).length;
    const evaluables = cumplidas + vencidas;
    return {
      prioridad,
      total: filas.length,
      cumplidas,
      vencidas,
      porcentajeCumplimiento: pct(cumplidas, evaluables),
      tiempoPromedioHoras: promedio(
        resueltas.map((f) => (f.fechaResolucion!.getTime() - f.fechaRegistro.getTime()) / HORA),
      ),
    };
  }

  private vencimientos(filas: Fila[]): VencimientosDto {
    const ahora = Date.now();
    const abiertas = filas.filter(abierta).map((f) => f.fechaLimite.getTime());
    return {
      yaVencidas: abiertas.filter((t) => t < ahora).length,
      proximas24h: abiertas.filter((t) => t >= ahora && t <= ahora + 24 * HORA).length,
      proximas7dias: abiertas.filter((t) => t > ahora + 24 * HORA && t <= ahora + 7 * 24 * HORA).length,
    };
  }

  /** Últimos 6 meses: creadas, resueltas y abiertas vencidas por mes de registro. */
  private tendencia(filas: Fila[]): DashboardTrendDto[] {
    const ahora = new Date();
    const meses = Array.from({ length: 6 }, (_, i) => {
      const d = new Date(ahora.getFullYear(), ahora.getMonth() - 5 + i, 1);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    });
    const mes = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    return meses.map((periodo) => ({
      periodo,
      creadas: filas.filter((f) => mes(f.fechaRegistro) === periodo).length,
      resueltas: filas.filter((f) => resuelta(f) && mes(f.fechaResolucion!) === periodo).length,
      vencidas: filas.filter((f) => abierta(f) && f.fechaLimite < ahora && mes(f.fechaRegistro) === periodo).length,
    }));
  }

  private resumen(filas: Fila[]) {
    const ahora = Date.now();
    const resueltas = filas.filter(resuelta);
    const cumplidas = resueltas.filter((f) => f.fechaResolucion! <= f.fechaLimite).length;
    const vencidasAbiertas = filas.filter((f) => abierta(f) && f.fechaLimite.getTime() < ahora).length;
    return {
      totalSolicitudes: filas.length,
      solicitudesAbiertas: filas.filter(abierta).length,
      solicitudesVencidas: vencidasAbiertas,
      solicitudesResueltas: resueltas.length,
      tiempoPromedioResolucionHoras: promedio(
        resueltas.map((f) => (f.fechaResolucion!.getTime() - f.fechaRegistro.getTime()) / HORA),
      ),
      porcentajeSlaCumplido: pct(cumplidas, resueltas.length + vencidasAbiertas),
    };
  }
}
