import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, MinLength, MaxLength, IsOptional, IsInt, IsBoolean, IsNumber } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateCategoriaDto {
  @ApiProperty({ example: 'Mantenimiento de Redes', description: 'Nombre único de la categoría' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  nombre: string;

  @ApiPropertyOptional({ example: 'Servicios de cableado y configuración', description: 'Descripción opcional' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  descripcion?: string;

  @ApiProperty({ example: 1, description: 'ID de la especialidad a la que pertenece' })
  @IsInt()
  @Type(() => Number)
  especialidadId: number;

  @ApiPropertyOptional({ example: true, description: 'Si la categoría está activa', default: true })
  @IsOptional()
  @IsBoolean()
  activo?: boolean = true;
}