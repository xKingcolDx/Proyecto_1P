import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ParametroResponseDto {
  @ApiProperty({ example: 1, description: 'Identificador único' })
  id: number;

  @ApiProperty({ example: 'MAX_ADJUNTOS_MB', description: 'Clave única del parámetro' })
  clave: string;

  @ApiProperty({ example: '10', description: 'Valor del parámetro' })
  valor: string;

  @ApiPropertyOptional({ example: 'Tamaño máximo de archivos adjuntos en MB', description: 'Descripción' })
  descripcion?: string;
}