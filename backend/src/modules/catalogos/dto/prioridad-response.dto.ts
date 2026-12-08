import { ApiProperty } from '@nestjs/swagger';

export class PrioridadResponseDto {
  @ApiProperty({ example: 1, description: 'Identificador único (SmallInt)' })
  id: number;

  @ApiProperty({ example: 'Alta', description: 'Nombre de la prioridad' })
  nombre: string;

  @ApiProperty({ example: 4, description: 'Plazo en horas para resolver' })
  plazoHoras: number;

  @ApiProperty({ example: 3, description: 'Orden de prioridad (menor = más urgente)' })
  orden: number;

  @ApiProperty({ example: true, description: 'Si la prioridad está activa' })
  activo: boolean;
}