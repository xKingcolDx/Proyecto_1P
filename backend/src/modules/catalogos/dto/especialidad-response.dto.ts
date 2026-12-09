import { ApiProperty } from '@nestjs/swagger';

export class EspecialidadResponseDto {
  @ApiProperty({ example: 1, description: 'Identificador único' })
  id: number;

  @ApiProperty({ example: 'Redes', description: 'Nombre de la especialidad' })
  nombre: string;

  @ApiProperty({ example: 'Cableado y equipos de red', description: 'Descripción', required: false })
  descripcion?: string;

  @ApiProperty({ example: true, description: 'Si la especialidad está activa' })
  activo: boolean;
}