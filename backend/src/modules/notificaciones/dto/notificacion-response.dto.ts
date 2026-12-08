import { ApiProperty } from '@nestjs/swagger';

export class NotificacionResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'NUEVA_SOLICITUD' })
  tipo: string;

  @ApiProperty({ example: 'Nueva solicitud SOL-2026-0001 de Cliente X' })
  mensaje: string;

  @ApiProperty({ example: false })
  leida: boolean;

  @ApiProperty({ example: 5, required: false })
  solicitudId?: number;

  @ApiProperty({ example: '2026-01-15T10:30:00.000Z' })
  creadoEn: Date;
}