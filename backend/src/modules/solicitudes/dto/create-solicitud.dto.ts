import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, MinLength, MaxLength, IsOptional, IsInt, IsDate, IsEnum } from 'class-validator';
import { Type } from 'class-transformer';
import { PrioridadNombre } from '../enums/prioridad-nombre.enum';

export class CreateSolicitudDto {
  @ApiProperty({ example: 1, description: 'ID del cliente' })
  @IsInt()
  @Type(() => Number)
  clienteId: number;

  @ApiProperty({ example: 1, description: 'ID de la sede' })
  @IsInt()
  @Type(() => Number)
  sedeId: number;

  @ApiProperty({ example: 1, description: 'ID de la categoría de servicio' })
  @IsInt()
  @Type(() => Number)
  categoriaId: number;

  @ApiProperty({ example: 'Media', description: 'Prioridad de la solicitud', enum: PrioridadNombre })
  @IsEnum(PrioridadNombre)
  prioridad: PrioridadNombre = PrioridadNombre.MEDIA;

  @ApiProperty({ example: 'Falla en el servidor principal', description: 'Descripción del problema' })
  @IsString()
  @MinLength(10)
  @MaxLength(2000)
  descripcion: string;

  @ApiPropertyOptional({ example: 'Servidor Dell PowerEdge R740', description: 'Equipo afectado' })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  equipoAfectado?: string;

  @ApiPropertyOptional({ example: '2024-01-20T18:00:00.000Z', description: 'Fecha límite deseada' })
  @IsOptional()
  @IsDate()
  @Type(() => Date)
  fechaLimite?: Date;
}