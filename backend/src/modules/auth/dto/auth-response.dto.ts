import { ApiProperty } from '@nestjs/swagger';
import { RoleNombre } from '../../usuarios/enums/role-nombre.enum';

export class UserResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ example: 'Juan' })
  nombre: string;

  @ApiProperty({ example: 'Pérez' })
  apellido: string;

  @ApiProperty({ example: 'juan.perez@empresa.com' })
  email: string;

  @ApiProperty({ enum: RoleNombre, example: RoleNombre.TECNICO })
  rol: RoleNombre;

  @ApiProperty({ example: 5, required: false })
  clienteId?: number;

  @ApiProperty({ example: 3, required: false })
  tecnicoId?: number;
}

export class TokenResponseDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  accessToken: string;

  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  refreshToken: string;

  @ApiProperty({ example: 3600, description: 'Segundos de validez del access token' })
  expiresIn: number;

  @ApiProperty({ type: UserResponseDto })
  user: UserResponseDto;
}