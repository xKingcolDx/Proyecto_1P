import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class EstadoResponseDto {
  @ApiProperty({ example: 1, description: 'Identificador único (SmallInt)' })
  id: number;

  @ApiProperty({ example: 'En Proceso', description: 'Nombre del estado' })
  nombre: string;

  @ApiPropertyOptional({ example: 'Solicitud siendo atendida por técnico', description: 'Descripción' })
  descripcion?: string;

  @ApiProperty({ example: false, description: 'Si es estado final (cierre/resolución)' })
  esFinal: boolean;

  @ApiProperty({ example: true, description: 'Si el estado está activo' })
  activo: boolean;
}