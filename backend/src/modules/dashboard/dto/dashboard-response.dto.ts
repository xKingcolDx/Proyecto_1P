import { ApiProperty } from '@nestjs/swagger';
import {
  DashboardMetricDto,
  DashboardTrendDto,
  TecnicoCargaDto,
  SlaCumplimientoDto,
  VencimientosDto,
} from './dashboard-metric.dto';

export class DashboardResponseDto {
  @ApiProperty({ type: [DashboardMetricDto] })
  solicitudesPorEstado: DashboardMetricDto[];

  @ApiProperty({ type: [DashboardMetricDto] })
  solicitudesPorPrioridad: DashboardMetricDto[];

  @ApiProperty({ type: [TecnicoCargaDto] })
  cargaPorTecnico: TecnicoCargaDto[];

  @ApiProperty({ type: [SlaCumplimientoDto] })
  slaCumplimiento: SlaCumplimientoDto[];

  @ApiProperty({ type: VencimientosDto })
  vencimientos: VencimientosDto;

  @ApiProperty({ type: [DashboardTrendDto] })
  tendenciaTemporal: DashboardTrendDto[];

  @ApiProperty({
    example: {
      totalSolicitudes: 150,
      solicitudesAbiertas: 42,
      solicitudesVencidas: 5,
      solicitudesResueltas: 90,
      tiempoPromedioResolucionHoras: 18.5,
      porcentajeSlaCumplido: 78.3,
    },
  })
  resumen: {
    totalSolicitudes: number;
    solicitudesAbiertas: number;
    solicitudesVencidas: number;
    solicitudesResueltas: number;
    tiempoPromedioResolucionHoras: number;
    porcentajeSlaCumplido: number;
  };
}