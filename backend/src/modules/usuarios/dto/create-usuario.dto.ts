import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsString, MinLength, MaxLength, IsEmail, IsOptional, IsInt, IsBoolean, IsEnum } from 'class-validator';
import { Type } from 'class-transformer';
import { RoleNombre } from '../enums/role-nombre.enum';

export class CreateUsuarioDto {
  @ApiProperty({ example: 'Juan', description: 'Nombres' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  nombre: string;

  @ApiProperty({ example: 'Pérez', description: 'Apellidos' })
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  apellido: string;

  @ApiProperty({ example: 'juan.perez@empresa.com', description: 'Email único' })
  @IsEmail()
  @MaxLength(120)
  email: string;

  @ApiProperty({ example: 'Password123!', description: 'Mín 8 chars, mayúscula, minúscula, número, símbolo' })
  @IsString()
  @MinLength(8)
  @MaxLength(50)
  password: string;

  @ApiProperty({ enum: RoleNombre, default: RoleNombre.CLIENTE, description: 'Rol del usuario' })
  @IsEnum(RoleNombre)
  rol: RoleNombre = RoleNombre.CLIENTE;

  // Campos específicos para CLIENTE
  @ApiPropertyOptional({ example: 'Empresa S.A.', description: 'Razón social (solo clientes)' })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  razonSocial?: string;

  @ApiPropertyOptional({ example: '0999999999001', description: 'RUC único (solo clientes)' })
  @IsOptional()
  @IsString()
  @MaxLength(13)
  ruc?: string;

  @ApiPropertyOptional({ example: '0991234567', description: 'Teléfono (solo clientes)' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  telefono?: string;

  @ApiPropertyOptional({ example: 'Av. Principal 123', description: 'Dirección (solo clientes)' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  direccion?: string;

  // Campos específicos para TÉCNICO
  @ApiPropertyOptional({ example: '0912345678', description: 'Cédula única (solo técnicos)' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  cedula?: string;

  @ApiPropertyOptional({ example: '0991234567', description: 'Teléfono (solo técnicos)' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  telefonoTecnico?: string;

  @ApiPropertyOptional({ example: 5, description: 'Carga máxima de solicitudes (solo técnicos)', default: 5 })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  cargaMaxima?: number = 5;

  @ApiPropertyOptional({ type: [Number], description: 'IDs de especialidades del técnico' })
  @IsOptional()
  @IsInt({ each: true })
  @Type(() => Number)
  especialidadIds?: number[];
}