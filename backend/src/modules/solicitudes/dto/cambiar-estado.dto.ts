import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, MaxLength } from 'class-validator';

export class CambiarEstadoDto {
  @ApiProperty({ example: 3, description: 'ID del nuevo estado' })
  @IsInt()
  estadoId: number;

  @ApiPropertyOptional({ example: 'Iniciando trabajo en sitio', description: 'Comentario opcional' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  comentario?: string;
}