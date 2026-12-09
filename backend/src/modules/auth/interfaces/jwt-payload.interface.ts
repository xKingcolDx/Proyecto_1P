import { RoleNombre } from '../../usuarios/enums/role-nombre.enum';

export interface JwtPayload {
  sub: number;
  email: string;
  rol: RoleNombre;
  clienteId?: number;
  tecnicoId?: number;
}