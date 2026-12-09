import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, MinLength, MaxLength, IsOptional } from 'class-validator';

export class CreateEspecialidadDto {
  @ApiProperty({ example: 'Redes', description: 'Nombre único de la especialidad' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  nombre: string;

  @ApiPropertyOptional({ example: 'Cableado y equipos de red', description: 'Descripción opcional' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  descripcion?: string;
}