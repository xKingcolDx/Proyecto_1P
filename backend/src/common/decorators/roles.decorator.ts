import { SetMetadata } from '@nestjs/common';
import { RoleNombre } from '../../modules/usuarios/enums/role-nombre.enum';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: RoleNombre[]) => SetMetadata(ROLES_KEY, roles);