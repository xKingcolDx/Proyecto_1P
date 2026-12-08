import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, MinLength, MaxLength, IsOptional } from 'class-validator';

export class CreateParametroDto {
  @ApiProperty({ example: 'MAX_ADJUNTOS_MB', description: 'Clave única del parámetro' })
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  clave: string;

  @ApiProperty({ example: '10', description: 'Valor del parámetro' })
  @IsString()
  @MaxLength(120)
  valor: string;

  @ApiPropertyOptional({ example: 'Tamaño máximo de archivos adjuntos en MB', description: 'Descripción opcional' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  descripcion?: string;
}