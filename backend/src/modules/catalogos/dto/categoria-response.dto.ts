import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CategoriaResponseDto {
  @ApiProperty({ example: 1, description: 'Identificador único' })
  id: number;

  @ApiProperty({ example: 'Mantenimiento de Redes', description: 'Nombre de la categoría' })
  nombre: string;

  @ApiPropertyOptional({ example: 'Servicios de cableado y configuración', description: 'Descripción' })
  descripcion?: string;

  @ApiProperty({ example: 1, description: 'ID de la especialidad padre' })
  especialidadId: number;

  @ApiPropertyOptional({ example: 'Redes', description: 'Nombre de la especialidad (si se incluye relación)' })
  especialidadNombre?: string;

  @ApiProperty({ example: true, description: 'Si la categoría está activa' })
  activo: boolean;

  @ApiProperty({ example: '2024-01-15T10:30:00.000Z', description: 'Fecha de creación' })
  creadoEn: Date;
}