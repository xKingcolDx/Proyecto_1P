import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength, MaxLength, Matches } from 'class-validator';
import { RoleNombre } from '../../usuarios/enums/role-nombre.enum';

export class RegisterDto {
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
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/, {
    message: 'La contraseña debe tener mayúscula, minúscula, número y símbolo',
  })
  password: string;

  @ApiProperty({ enum: RoleNombre, default: RoleNombre.CLIENTE, description: 'Rol del usuario' })
  @IsString()
  rol: RoleNombre = RoleNombre.CLIENTE;
}