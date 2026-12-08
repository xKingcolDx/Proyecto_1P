import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SedeResponseDto {
  @ApiProperty({ example: 1, description: 'Identificador único' })
  id: number;

  @ApiProperty({ example: 1, description: 'ID del cliente propietario' })
  clienteId: number;

  @ApiPropertyOptional({ example: 'Empresa S.A.', description: 'Razón social del cliente (si se incluye relación)' })
  clienteRazonSocial?: string;

  @ApiProperty({ example: 'Matriz Guayaquil', description: 'Nombre de la sede' })
  nombre: string;

  @ApiProperty({ example: 'Av. 9 de Octubre 123', description: 'Dirección de la sede' })
  direccion: string;

  @ApiProperty({ example: 'Guayaquil', description: 'Ciudad' })
  ciudad: string;

  @ApiProperty({ example: true, description: 'Si la sede está activa' })
  activo: boolean;

  @ApiProperty({ example: '2024-01-15T10:30:00.000Z', description: 'Fecha de creación' })
  creadoEn: Date;
}