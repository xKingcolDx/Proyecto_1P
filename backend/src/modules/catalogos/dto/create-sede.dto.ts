import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, MinLength, MaxLength, IsOptional, IsInt, IsBoolean } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateSedeDto {
  @ApiProperty({ example: 1, description: 'ID del cliente propietario' })
  @IsInt()
  @Type(() => Number)
  clienteId: number;

  @ApiProperty({ example: 'Matriz Guayaquil', description: 'Nombre de la sede' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  nombre: string;

  @ApiProperty({ example: 'Av. 9 de Octubre 123', description: 'Dirección de la sede' })
  @IsString()
  @MinLength(5)
  @MaxLength(200)
  direccion: string;

  @ApiPropertyOptional({ example: 'Guayaquil', description: 'Ciudad', default: 'Guayaquil' })
  @IsOptional()
  @IsString()
  @MaxLength(60)
  ciudad?: string = 'Guayaquil';

  @ApiPropertyOptional({ example: true, description: 'Si la sede está activa', default: true })
  @IsOptional()
  @IsBoolean()
  activo?: boolean = true;
}