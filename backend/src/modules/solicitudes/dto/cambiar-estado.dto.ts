import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, IsString, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';

export class CambiarEstadoDto {
  @ApiPropertyOptional({ example: 'En proceso', description: 'Nombre del nuevo estado (alternativa a estadoId)' })
  @IsOptional()
  @IsString()
  estado?: string;

  @ApiPropertyOptional({ example: 4, description: 'ID del nuevo estado (alternativa a estado)' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  estadoId?: number;

  @ApiPropertyOptional({ example: 'Inicio del trabajo en sitio', description: 'Comentario / justificación' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  comentario?: string;

  @ApiPropertyOptional({ example: 'Se reemplazó el breaker dañado', description: 'Resolución (obligatoria para Resuelta y Cerrada)' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  resolucion?: string;
}
