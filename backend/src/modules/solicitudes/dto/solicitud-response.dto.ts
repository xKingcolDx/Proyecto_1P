import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class HistorialEstadoDto {
  @ApiProperty({ example: 10 }) id: number;
  @ApiPropertyOptional({ example: 'Asignada', nullable: true }) estadoAnterior: string | null;
  @ApiProperty({ example: 'En proceso' }) estadoNuevo: string;
  @ApiPropertyOptional({ example: 'Luis Torres' }) usuario?: string;
  @ApiPropertyOptional({ example: 'Inicio del servicio' }) comentario?: string | null;
  @ApiProperty() fecha: Date;
}

export class TecnicoAsignadoDto {
  @ApiProperty({ example: 1, description: 'ID en la tabla tecnicos' }) id: number;
  @ApiPropertyOptional({ example: 3, description: 'ID de usuario del técnico' }) usuarioId?: number;
  @ApiPropertyOptional({ example: 'Luis Torres' }) nombre?: string;
}

export class SolicitudResponseDto {
  @ApiProperty({ example: 1 }) id: number;
  @ApiProperty({ example: 'SOL-2026-0001' }) codigo: string;
  @ApiProperty({ example: 1 }) clienteId: number;
  @ApiPropertyOptional({ example: 'Comercial Guayas S.A.' }) clienteRazonSocial?: string;
  @ApiProperty({ example: 1 }) sedeId: number;
  @ApiPropertyOptional({ example: 'Matriz Centro' }) sedeNombre?: string;
  @ApiProperty({ example: 1 }) categoriaId: number;
  @ApiPropertyOptional({ example: 'Mantenimiento de red' }) categoriaNombre?: string;
  @ApiPropertyOptional({ example: 1, description: 'Especialidad que exige la categoría' }) especialidadId?: number;
  @ApiProperty({ example: 'Alta' }) prioridad: string;
  @ApiPropertyOptional({ example: 8, description: 'Plazo (SLA) en horas' }) plazoHoras?: number;
  @ApiProperty({ example: 3 }) estadoId: number;
  @ApiPropertyOptional({ example: 'Asignada' }) estadoNombre?: string;
  @ApiProperty({ example: 5 }) creadoPor: number;
  @ApiPropertyOptional({ example: 'Andrea Salazar' }) creadoPorNombre?: string;
  @ApiProperty() descripcion: string;
  @ApiPropertyOptional() equipoAfectado?: string | null;
  @ApiProperty() fechaRegistro: Date;
  @ApiProperty() fechaLimite: Date;
  @ApiPropertyOptional() fechaResolucion?: Date | null;
  @ApiPropertyOptional() fechaCierre?: Date | null;
  @ApiPropertyOptional() resolucion?: string | null;
  @ApiProperty({ description: 'Abierta y con plazo vencido' }) vencida: boolean;
  @ApiProperty({ description: 'Abierta y en el último 25 % del plazo' }) proximaAVencer: boolean;
  @ApiPropertyOptional({ type: TecnicoAsignadoDto, nullable: true }) tecnico: TecnicoAsignadoDto | null;
  @ApiPropertyOptional({ nullable: true }) asignacionId: number | null;
  @ApiProperty({ type: [Object] }) adjuntos: any[];
  @ApiProperty({ type: [HistorialEstadoDto] }) historialEstados: HistorialEstadoDto[];
}
