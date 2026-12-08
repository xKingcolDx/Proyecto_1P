import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { DashboardFiltersDto } from './dto/dashboard-filters.dto';
import { DashboardResponseDto } from './dto/dashboard-response.dto';
import {
  DashboardMetricDto,
  DashboardTrendDto,
  TecnicoCargaDto,
  SlaCumplimientoDto,
  VencimientosDto,
} from './dto/dashboard-metric.dto';

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}

  private async buildWhere(filters: DashboardFiltersDto, userId?: number, userRole?: string) {
    const where: any = {};

    // Filtro por fechas
    if (filters.fechaDesde || filters.fechaHasta) {
      where.fecha_registro = {};
      if (filters.fechaDesde) where.fecha_registro.gte = new Date(filters.fechaDesde);
      if (filters.fechaHasta) where.fecha_registro.lte = new Date(filters.fechaHasta);
    }

    // Filtros adicionales
    if (filters.clienteId) where.cliente_id = filters.clienteId;
    if (filters.sedeId) where.sede_id = filters.sedeId;
    if (filters.categoriaId) where.categoria_id = filters.categoriaId;
    if (filters.prioridad) where.prioridades = { nombre: filters.prioridad };

    // Filtro por técnico (en asignaciones activas)
    if (filters.tecnicoId) {
      where.asignaciones = { some: { tecnico_id: filters.tecnicoId, activa: true } };
    }

    // Filtrado por rol
    if (userRole === 'CLIENTE' && userId) {
      // Cliente ve solo sus solicitudes
      const cliente = await this.prisma.clientes.findFirst({ where: { usuario_id: userId } });
      if (cliente) where.cliente_id = cliente.id;
    } else if (userRole === 'TECNICO' && userId) {
      // Técnico ve solo sus asignaciones
      const tecnico = await this.prisma.tecnicos.findFirst({ where: { usuario_id: userId } });
      if (tecnico) {
        where.asignaciones = { some: { tecnico_id: tecnico.id, activa: true } };
      }
    }

    return where;
  }

  async getIndicadores(
    filters: DashboardFiltersDto,
    userId?: number,
    userRole?: string,
  ): Promise<DashboardResponseDto> {
    const where = await this.buildWhere(filters, userId, userRole);

    // Ejecutar todas las consultas en paralelo
    const [
      solicitudesPorEstado,
      solicitudesPorPrioridad,
      cargaPorTecnico,
      slaCumplimiento,
      vencimientos,
      tendenciaTemporal,
      resumen,
    ] = await Promise.all([
      this.getSolicitudesPorEstado(where),
      this.getSolicitudesPorPrioridad(where),
      this.getCargaPorTecnico(filters),
      this.getSlaCumplimiento(where),
      this.getVencimientos(where),
      this.getTendenciaTemporal(filters),
      this.getResumen(where),
    ]);

    return {
      solicitudesPorEstado,
      solicitudesPorPrioridad,
      cargaPorTecnico,
      slaCumplimiento,
      vencimientos,
      tendenciaTemporal,
      resumen,
    };
  }

  // 1. Solicitudes por estado
  private async getSolicitudesPorEstado(where: any): Promise<DashboardMetricDto[]> {
    const estados = await this.prisma.estados.findMany({
      orderBy: { id: 'asc' },
    });

    const resultados = await this.prisma.solicitudes.groupBy({
      by: ['estado_id'],
      where,
      _count: { estado_id: true },
    });

    const colores: Record<string, string> = {
      Pendiente: '#F59E0B',
      Asignado: '#3B82F6',
      'En Proceso': '#8B5CF6',
      'En Espera': '#06B6D4',
      Resuelto: '#10B981',
      Cerrado: '#6B7280',
      Cancelado: '#EF4444',
      Reabierta: '#F97316',
    };

    return estados.map((estado) => {
      const found = resultados.find((r) => r.estado_id === estado.id);
      return {
        label: estado.nombre,
        value: found?._count.estado_id || 0,
        color: colores[estado.nombre] || '#6B7280',
      };
    });
  }

  // 2. Solicitudes por prioridad
  private async getSolicitudesPorPrioridad(where: any): Promise<DashboardMetricDto[]> {
    const prioridades = await this.prisma.prioridades.findMany({
      orderBy: { orden: 'asc' },
    });

    const resultados = await this.prisma.solicitudes.groupBy({
      by: ['prioridad_id'],
      where,
      _count: { prioridad_id: true },
    });

    const colores: Record<string, string> = {
      Crítica: '#EF4444',
      Alta: '#F97316',
      Media: '#F59E0B',
      Baja: '#3B82F6',
    };

    return prioridades.map((p) => {
      const found = resultados.find((r) => r.prioridad_id === p.id);
      return {
        label: p.nombre,
        value: found?._count.prioridad_id || 0,
        color: colores[p.nombre] || '#6B7280',
      };
    });
  }

  // 3. Carga por técnico
  private async getCargaPorTecnico(filters: DashboardFiltersDto): Promise<TecnicoCargaDto[]> {
    const whereTecnico: any = { disponible: true };
    if (filters.tecnicoId) whereTecnico.id = filters.tecnicoId;

    const tecnicos = await this.prisma.tecnicos.findMany({
      where: whereTecnico,
      include: {
        usuarios: { select: { nombre: true, apellido: true } },
        asignaciones: { where: { activa: true } },
      },
    });

    return tecnicos.map((t) => {
      const activas = t.asignaciones.length;
      const porcentaje = t.carga_maxima > 0 ? Math.round((activas / t.carga_maxima) * 100) : 0;
      let estado = 'Disponible';
      if (porcentaje >= 100) estado = 'Sobrecargado';
      else if (porcentaje >= 80) estado = 'Carga alta';
      else if (porcentaje >= 50) estado = 'Carga media';

      return {
        tecnicoId: t.id,
        tecnicoNombre: `${t.usuarios.nombre} ${t.usuarios.apellido}`,
        asignacionesActivas: activas,
        cargaMaxima: t.carga_maxima,
        porcentajeCarga: porcentaje,
        estado,
      };
    });
  }

  // 4. SLA Cumplimiento - usando raw queries para comparaciones de fechas
  private async getSlaCumplimiento(where: any): Promise<SlaCumplimientoDto[]> {
    const prioridades = await this.prisma.prioridades.findMany({
      orderBy: { orden: 'asc' },
    });

    const resultados: SlaCumplimientoDto[] = [];

    for (const p of prioridades) {
      const prioridadWhere = { ...where, prioridad_id: p.id };

      // Total de solicitudes con esta prioridad (excluyendo Pendiente)
      const total = await this.prisma.solicitudes.count({
        where: {
          ...prioridadWhere,
          estado_id: { notIn: [1] },
        },
      });

      // Cumplidas: resueltas/cerradas ANTES de fecha_limite
      const cumplidas = await this.prisma.$queryRaw<{ count: bigint }[]>`
        SELECT COUNT(*) as count
        FROM solicitudes s
        WHERE s.prioridad_id = ${p.id}
          AND s.estado_id IN (5, 6)
          AND s.fecha_resolucion IS NOT NULL
          AND s.fecha_resolucion < s.fecha_limite
          ${this.buildWhereClause(prioridadWhere)}
      `;

      // Vencidas: resueltas/cerradas DESPUÉS de fecha_limite O abiertas y ya pasó fecha_limite
      const vencidas = await this.prisma.$queryRaw<{ count: bigint }[]>`
        SELECT COUNT(*) as count
        FROM solicitudes s
        WHERE s.prioridad_id = ${p.id}
          AND (
            (s.estado_id IN (5, 6) AND s.fecha_resolucion IS NOT NULL AND s.fecha_resolucion > s.fecha_limite)
            OR (s.estado_id NOT IN (5, 6, 7) AND s.fecha_limite IS NOT NULL AND s.fecha_limite < NOW())
          )
          ${this.buildWhereClause(prioridadWhere)}
      `;

      // Tiempo promedio de resolución (en horas)
      const resueltas = await this.prisma.solicitudes.findMany({
        where: {
          ...prioridadWhere,
          estado_id: { in: [5, 6] },
          fecha_resolucion: { not: null },
          fecha_registro: { not: null },
        },
        select: { fecha_registro: true, fecha_resolucion: true },
      });

      let tiempoPromedio = 0;
      if (resueltas.length > 0) {
        const totalHoras = resueltas.reduce((acc, s) => {
          const diff = new Date(s.fecha_resolucion!).getTime() - new Date(s.fecha_registro).getTime();
          return acc + diff / (1000 * 60 * 60);
        }, 0);
        tiempoPromedio = Math.round((totalHoras / resueltas.length) * 10) / 10;
      }

      resultados.push({
        prioridad: p.nombre,
        total,
        cumplidas: Number(cumplidas[0]?.count || 0),
        vencidas: Number(vencidas[0]?.count || 0),
        porcentajeCumplimiento: total > 0 ? Math.round((Number(cumplidas[0]?.count || 0) / total) * 1000) / 10 : 100,
        tiempoPromedioHoras: tiempoPromedio,
      });
    }

    return resultados;
  }

  private buildWhereClause(where: any): Prisma.Sql {
    // Helper para construir cláusulas WHERE adicionales para raw queries
    const conditions: string[] = [];
    
    if (where.cliente_id) conditions.push(`s.cliente_id = ${where.cliente_id}`);
    if (where.sede_id) conditions.push(`s.sede_id = ${where.sede_id}`);
    if (where.categoria_id) conditions.push(`s.categoria_id = ${where.categoria_id}`);
    if (where.fecha_registro) {
      if (where.fecha_registro.gte) conditions.push(`s.fecha_registro >= '${where.fecha_registro.gte.toISOString()}'`);
      if (where.fecha_registro.lte) conditions.push(`s.fecha_registro <= '${where.fecha_registro.lte.toISOString()}'`);
    }
    
    if (conditions.length > 0) {
      return Prisma.sql` AND ${Prisma.raw(conditions.join(' AND '))}`;
    }
    return Prisma.empty;
  }

  // 5. Vencimientos
  private async getVencimientos(where: any): Promise<VencimientosDto> {
    const ahora = new Date();
    const en24h = new Date(ahora.getTime() + 24 * 60 * 60 * 1000);
    const en7dias = new Date(ahora.getTime() + 7 * 24 * 60 * 60 * 1000);

    const baseWhere = {
      ...where,
      estado_id: { notIn: [5, 6, 7] },
      fecha_limite: { not: null },
    };

    const [proximas24h, proximas7dias, yaVencidas] = await Promise.all([
      this.prisma.solicitudes.count({
        where: { ...baseWhere, fecha_limite: { gte: ahora, lte: en24h } },
      }),
      this.prisma.solicitudes.count({
        where: { ...baseWhere, fecha_limite: { gt: en24h, lte: en7dias } },
      }),
      this.prisma.solicitudes.count({
        where: { ...baseWhere, fecha_limite: { lt: ahora } },
      }),
    ]);

    return { proximas24h, proximas7dias, yaVencidas };
  }

  // 6. Tendencia temporal (últimos 6 meses)
  private async getTendenciaTemporal(filters: DashboardFiltersDto): Promise<DashboardTrendDto[]> {
    const fechaHasta = filters.fechaHasta ? new Date(filters.fechaHasta) : new Date();
    const fechaDesde = filters.fechaDesde
      ? new Date(filters.fechaDesde)
      : new Date(fechaHasta.getTime() - 6 * 30 * 24 * 60 * 60 * 1000);

    const whereClause = this.buildWhereClauseForTrend(filters);

    const resultados = await this.prisma.$queryRaw<{
      periodo: string;
      creadas: bigint;
      resueltas: bigint;
      vencidas: bigint;
    }[]>`
      SELECT 
        TO_CHAR(s.fecha_registro, 'YYYY-MM') as periodo,
        COUNT(*) FILTER (WHERE s.fecha_registro BETWEEN ${fechaDesde} AND ${fechaHasta}) as creadas,
        COUNT(*) FILTER (WHERE s.fecha_resolucion IS NOT NULL AND s.fecha_resolucion BETWEEN ${fechaDesde} AND ${fechaHasta} AND s.estado_id IN (5,6)) as resueltas,
        COUNT(*) FILTER (WHERE s.fecha_limite IS NOT NULL AND s.fecha_limite < NOW() AND s.estado_id NOT IN (5,6,7)) as vencidas
      FROM solicitudes s
      WHERE s.fecha_registro BETWEEN ${fechaDesde} AND ${fechaHasta}
      ${whereClause}
      GROUP BY TO_CHAR(s.fecha_registro, 'YYYY-MM')
      ORDER BY periodo ASC
    `;

    return resultados.map((r) => ({
      periodo: r.periodo,
      creadas: Number(r.creadas),
      resueltas: Number(r.resueltas),
      vencidas: Number(r.vencidas),
    }));
  }

  private buildWhereClauseForTrend(filters: DashboardFiltersDto): Prisma.Sql {
    const conditions: string[] = [];
    
    if (filters.clienteId) conditions.push(`s.cliente_id = ${filters.clienteId}`);
    if (filters.sedeId) conditions.push(`s.sede_id = ${filters.sedeId}`);
    if (filters.categoriaId) conditions.push(`s.categoria_id = ${filters.categoriaId}`);
    if (filters.prioridad) conditions.push(`p.nombre = '${filters.prioridad}'`);
    
    if (conditions.length > 0) {
      return Prisma.sql` AND ${Prisma.raw(conditions.join(' AND '))}`;
    }
    return Prisma.empty;
  }

  // 7. Resumen general
  private async getResumen(where: any) {
    const [totalSolicitudes, solicitudesAbiertas, resueltas] = await Promise.all([
      this.prisma.solicitudes.count({ where }),
      this.prisma.solicitudes.count({
        where: { ...where, estado_id: { notIn: [5, 6, 7] } },
      }),
      this.prisma.solicitudes.findMany({
        where: { ...where, estado_id: { in: [5, 6] }, fecha_resolucion: { not: null } },
        select: { fecha_registro: true, fecha_resolucion: true },
      }),
    ]);

    let tiempoPromedioResolucionHoras = 0;
    if (resueltas.length > 0) {
      const totalHoras = resueltas.reduce((acc, s) => {
        const diff = new Date(s.fecha_resolucion!).getTime() - new Date(s.fecha_registro).getTime();
        return acc + diff / (1000 * 60 * 60);
      }, 0);
      tiempoPromedioResolucionHoras = Math.round((totalHoras / resueltas.length) * 10) / 10;
    }

    // Porcentaje SLA cumplido global - raw query
    const totalConSla = await this.prisma.solicitudes.count({
      where: { ...where, fecha_limite: { not: null }, estado_id: { notIn: [1] } },
    });
    
    const cumplidasGlobal = await this.prisma.$queryRaw<{ count: bigint }[]>`
      SELECT COUNT(*) as count
      FROM solicitudes s
      WHERE s.fecha_limite IS NOT NULL
        AND s.estado_id IN (5, 6)
        AND s.fecha_resolucion IS NOT NULL
        AND s.fecha_resolucion < s.fecha_limite
        ${this.buildWhereClause(where)}
    `;

    return {
      totalSolicitudes,
      solicitudesAbiertas,
      tiempoPromedioResolucionHoras,
      porcentajeSlaCumplido: totalConSla > 0 ? Math.round((Number(cumplidasGlobal[0]?.count || 0) / totalConSla) * 1000) / 10 : 100,
    };
  }
}