import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { RoleNombre } from '../enums/role-nombre.enum';

export class UsuarioResponseDto {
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

  @ApiProperty({ example: true, description: 'Usuario activo' })
  activo: boolean;

  @ApiPropertyOptional({ example: 5, description: 'ID del cliente (si rol=CLIENTE)' })
  clienteId?: number;

  @ApiPropertyOptional({ example: 'Empresa S.A.', description: 'Razón social del cliente' })
  clienteRazonSocial?: string;

  @ApiPropertyOptional({ example: 3, description: 'ID del técnico (si rol=TECNICO)' })
  tecnicoId?: number;

  @ApiPropertyOptional({ example: '0912345678', description: 'Cédula del técnico' })
  tecnicoCedula?: string;

  @ApiPropertyOptional({ type: [Number], description: 'IDs de especialidades del técnico' })
  especialidadIds?: number[];

  @ApiProperty({ example: '2024-01-15T10:30:00.000Z' })
  creadoEn: Date;

  @ApiProperty({ example: '2024-01-15T10:30:00.000Z' })
  actualizadoEn: Date;
}