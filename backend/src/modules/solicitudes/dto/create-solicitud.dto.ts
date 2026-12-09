import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, MinLength, MaxLength, IsOptional, IsInt, IsEnum } from 'class-validator';
import { Type } from 'class-transformer';
import { PrioridadNombre } from '../enums/prioridad-nombre.enum';

export class CreateSolicitudDto {
  @ApiPropertyOptional({ example: 1, description: 'ID del cliente. Si quien registra es un cliente se toma de su token.' })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  clienteId?: number;

  @ApiProperty({ example: 1, description: 'ID de la sede del cliente' })
  @IsInt()
  @Type(() => Number)
  sedeId: number;

  @ApiProperty({ example: 1, description: 'ID de la categoría de servicio' })
  @IsInt()
  @Type(() => Number)
  categoriaId: number;

  @ApiProperty({ example: 'Media', enum: PrioridadNombre, description: 'Prioridad: define el plazo (SLA)' })
  @IsEnum(PrioridadNombre)
  prioridad: PrioridadNombre;

  @ApiProperty({ example: 'Sin conexión a internet en el área de ventas', description: 'Descripción del problema' })
  @IsString()
  @MinLength(20)
  @MaxLength(2000)
  descripcion: string;

  @ApiPropertyOptional({ example: 'Switch principal', description: 'Equipo afectado' })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  equipoAfectado?: string;
}
