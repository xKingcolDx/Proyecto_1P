import { ApiProperty, ApiPropertyOptional, PartialType, OmitType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize, IsArray, IsBoolean, IsEmail, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength,
} from 'class-validator';

export class CreateTecnicoDto {
  @ApiProperty({ example: '0912345675', description: 'Cédula ecuatoriana (10 dígitos, módulo 10)' })
  @Matches(/^\d{10}$/, { message: 'La cédula debe tener 10 dígitos' })
  cedula: string;

  @ApiProperty({ example: 'Luis' })
  @IsString() @MinLength(2) @MaxLength(80)
  nombre: string;

  @ApiProperty({ example: 'Torres' })
  @IsString() @MinLength(2) @MaxLength(80)
  apellido: string;

  @ApiProperty({ example: 'ltorres@servigest.ec' })
  @IsEmail() @MaxLength(120)
  email: string;

  @ApiProperty({ example: 'Clave123*' })
  @IsString() @MinLength(8) @MaxLength(50)
  password: string;

  @ApiPropertyOptional({ example: '0991111111' })
  @IsOptional() @Matches(/^0\d{8,9}$/, { message: 'Teléfono inválido' })
  telefono?: string;

  @ApiProperty({ example: [1, 4], type: [Number], description: 'Especialidades del técnico' })
  @IsArray() @ArrayMinSize(1) @Type(() => Number) @IsInt({ each: true })
  especialidadIds: number[];

  @ApiPropertyOptional({ example: 5, description: 'Solicitudes abiertas simultáneas permitidas' })
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(20)
  cargaMaxima?: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional() @IsBoolean()
  disponible?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional() @IsBoolean()
  activo?: boolean;
}

export class UpdateTecnicoDto extends PartialType(OmitType(CreateTecnicoDto, ['password', 'cedula'] as const)) {}
