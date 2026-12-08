import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, MinLength, MaxLength, IsOptional, IsBoolean } from 'class-validator';

export class CreateEstadoDto {
  @ApiProperty({ example: 'En Proceso', description: 'Nombre único del estado' })
  @IsString()
  @MinLength(2)
  @MaxLength(40)
  nombre: string;

  @ApiPropertyOptional({ example: 'Solicitud siendo atendida por técnico', description: 'Descripción opcional' })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  descripcion?: string;

  @ApiPropertyOptional({ example: false, description: 'Si es estado final (cierre/resolución)', default: false })
  @IsOptional()
  @IsBoolean()
  esFinal?: boolean = false;

  @ApiPropertyOptional({ example: true, description: 'Si el estado está activo', default: true })
  @IsOptional()
  @IsBoolean()
  activo?: boolean = true;
}