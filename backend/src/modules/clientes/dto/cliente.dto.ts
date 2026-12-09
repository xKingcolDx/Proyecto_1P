import { ApiProperty, ApiPropertyOptional, PartialType, OmitType } from '@nestjs/swagger';
import { IsBoolean, IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateClienteDto {
  @ApiProperty({ example: '0991234567001', description: 'RUC (13 dígitos, termina en 001)' })
  @Matches(/^\d{10}001$/, { message: 'El RUC debe tener 13 dígitos y terminar en 001' })
  ruc: string;

  @ApiProperty({ example: 'Comercial Guayas S.A.' })
  @IsString() @MinLength(3) @MaxLength(150)
  razonSocial: string;

  @ApiProperty({ example: 'Andrea', description: 'Nombre del contacto (usuario de acceso)' })
  @IsString() @MinLength(2) @MaxLength(80)
  nombre: string;

  @ApiProperty({ example: 'Salazar' })
  @IsString() @MinLength(2) @MaxLength(80)
  apellido: string;

  @ApiProperty({ example: 'contacto@empresa.ec', description: 'Correo de acceso' })
  @IsEmail() @MaxLength(120)
  email: string;

  @ApiProperty({ example: 'Clave123*', description: 'Contraseña inicial (se guarda con bcrypt)' })
  @IsString() @MinLength(8) @MaxLength(50)
  password: string;

  @ApiPropertyOptional({ example: '042345678' })
  @IsOptional() @Matches(/^0\d{8,9}$/, { message: 'Teléfono inválido (09XXXXXXXX o 0XXXXXXXX)' })
  telefono?: string;

  @ApiPropertyOptional({ example: 'Av. 9 de Octubre 100' })
  @IsOptional() @IsString() @MaxLength(200)
  direccion?: string;

  @ApiPropertyOptional({ default: true })
  @IsOptional() @IsBoolean()
  activo?: boolean;
}

export class UpdateClienteDto extends PartialType(OmitType(CreateClienteDto, ['password', 'ruc'] as const)) {}
