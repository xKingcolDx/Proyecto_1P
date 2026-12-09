import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, MinLength, MaxLength, IsOptional, IsInt, IsBoolean, Min, Max, IsNumber } from 'class-validator';
import { Type } from 'class-transformer';

export class CreatePrioridadDto {
  @ApiProperty({ example: 'Alta', description: 'Nombre único de la prioridad' })
  @IsString()
  @MinLength(2)
  @MaxLength(30)
  nombre: string;

  @ApiProperty({ example: 4, description: 'Plazo en horas para resolver', minimum: 1 })
  @IsInt()
  @Min(1)
  @Type(() => Number)
  plazoHoras: number;

  @ApiProperty({ example: 3, description: 'Orden de prioridad (menor = más urgente)', minimum: 1 })
  @IsInt()
  @Min(1)
  @Type(() => Number)
  orden: number;

  @ApiPropertyOptional({ example: true, description: 'Si la prioridad está activa', default: true })
  @IsOptional()
  @IsBoolean()
  activo?: boolean = true;
}