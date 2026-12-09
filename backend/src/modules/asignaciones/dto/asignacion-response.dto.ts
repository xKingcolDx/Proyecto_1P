import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AsignacionResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 1 })
  solicitudId: number;

  @ApiPropertyOptional({ example: 'SOL-20240115-0001' })
  solicitudCodigo?: string;

  @ApiProperty({ example: 3 })
  tecnicoId: number;

  @ApiPropertyOptional({ example: 'Carlos Ruiz' })
  tecnicoNombre?: string;

  @ApiProperty({ example: 1 })
  asignadoPor: number;

  @ApiPropertyOptional({ example: 'María González' })
  asignadoPorNombre?: string;

  @ApiProperty({ example: 'Técnico especializado en redes disponible' })
  motivo: string;

  @ApiProperty({ example: true })
  activa: boolean;

  @ApiProperty({ example: '2024-01-15T10:30:00.000Z' })
  fechaAsignacion: Date;
}