import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { OmitType } from '@nestjs/swagger';
import { CreateClienteDto } from '../../clientes/dto/cliente.dto';

/** Autorregistro público: siempre crea una cuenta de CLIENTE (los roles internos los crea el administrador). */
export class RegistroDto extends OmitType(CreateClienteDto, ['activo', 'password'] as const) {
  @ApiProperty({ example: 'MiClave2026*', description: 'Mín. 8, con mayúscula, minúscula, número y símbolo' })
  @IsString()
  @MinLength(8)
  @MaxLength(50)
  @Matches(/(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9])/, {
    message: 'La contraseña debe incluir mayúscula, minúscula, número y símbolo',
  })
  password: string;
}

export class TokenCorreoDto {
  @ApiProperty({ description: 'Token recibido en el enlace del correo' })
  @IsString()
  @MinLength(20)
  @MaxLength(200)
  token: string;
}

export class EmailDto {
  @ApiProperty({ example: 'contacto@empresa.ec' })
  @IsEmail()
  @MaxLength(120)
  email: string;
}
