import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PrioridadNombre } from '../enums/prioridad-nombre.enum';

export class SolicitudResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'SOL-20240115-0001' })
  codigo: string;

  @ApiProperty({ example: 1 })
  clienteId: number;

  @ApiPropertyOptional({ example: 'Empresa S.A.', description: 'Razón social del cliente' })
  clienteRazonSocial?: string;

  @ApiProperty({ example: 1 })
  sedeId: number;

  @ApiPropertyOptional({ example: 'Matriz Guayaquil', description: 'Nombre de la sede' })
  sedeNombre?: string;

  @ApiProperty({ example: 1 })
  categoriaId: number;

  @ApiPropertyOptional({ example: 'Mantenimiento de Redes', description: 'Nombre de la categoría' })
  categoriaNombre?: string;

  @ApiProperty({ enum: PrioridadNombre, example: PrioridadNombre.ALTA })
  prioridad: PrioridadNombre;

  @ApiProperty({ example: 1 })
  estadoId: number;

  @ApiPropertyOptional({ example: 'Asignado', description: 'Nombre del estado' })
  estadoNombre?: string;

  @ApiProperty({ example: 1, description: 'ID del usuario que creó la solicitud' })
  creadoPor: number;

  @ApiPropertyOptional({ example: 'Juan Pérez', description: 'Nombre del creador' })
  creadoPorNombre?: string;

  @ApiProperty({ example: 'Falla en el servidor principal' })
  descripcion: string;

  @ApiPropertyOptional({ example: 'Servidor Dell PowerEdge R740' })
  equipoAfectado?: string;

  @ApiProperty({ example: '2024-01-15T10:30:00.000Z' })
  fechaRegistro: Date;

  @ApiPropertyOptional({ example: '2024-01-20T18:00:00.000Z' })
  fechaLimite?: Date;

  @ApiPropertyOptional({ example: '2024-01-18T14:30:00.000Z' })
  fechaResolucion?: Date;

  @ApiPropertyOptional({ example: '2024-01-19T10:00:00.000Z' })
  fechaCierre?: Date;

  @ApiPropertyOptional({ example: 'Se reinició el servidor y se aplicaron parches' })
  resolucion?: string;

  @ApiProperty({ type: [Object], description: 'Adjuntos de la solicitud' })
  adjuntos: any[];

  @ApiProperty({ type: [Object], description: 'Historial de estados' })
  historialEstados: any[];

  @ApiPropertyOptional({ type: [Object], description: 'Asignaciones activas' })
  asignaciones?: any[];
}