import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class DashboardMetricDto {
  @ApiProperty({ example: 'Pendiente' })
  label: string;

  @ApiProperty({ example: 42 })
  value: number;

  @ApiPropertyOptional({ example: '#3B82F6' })
  color?: string;
}

export class DashboardTrendDto {
  @ApiProperty({ example: '2026-01' })
  periodo: string;

  @ApiProperty({ example: 15 })
  creadas: number;

  @ApiProperty({ example: 12 })
  resueltas: number;

  @ApiProperty({ example: 3 })
  vencidas: number;
}

export class TecnicoCargaDto {
  @ApiProperty({ example: 5 })
  tecnicoId: number;

  @ApiProperty({ example: 'Juan Pérez' })
  tecnicoNombre: string;

  @ApiProperty({ example: 3 })
  asignacionesActivas: number;

  @ApiProperty({ example: 5 })
  cargaMaxima: number;

  @ApiProperty({ example: 60 })
  porcentajeCarga: number;

  @ApiProperty({ example: 'Disponible' })
  estado: string;
}

export class SlaCumplimientoDto {
  @ApiProperty({ example: 'Alta' })
  prioridad: string;

  @ApiProperty({ example: 25 })
  total: number;

  @ApiProperty({ example: 20 })
  cumplidas: number;

  @ApiProperty({ example: 5 })
  vencidas: number;

  @ApiProperty({ example: 80 })
  porcentajeCumplimiento: number;

  @ApiProperty({ example: 4.5 })
  tiempoPromedioHoras: number;
}

export class VencimientosDto {
  @ApiProperty({ example: 8 })
  proximas24h: number;

  @ApiProperty({ example: 15 })
  proximas7dias: number;

  @ApiProperty({ example: 5 })
  yaVencidas: number;
}