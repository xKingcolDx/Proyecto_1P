// Constantes del dominio compartidas por toda la SPA.

export const ROLES = {
  ADMIN: 'ADMINISTRADOR',
  COORD: 'COORDINADOR',
  TECNICO: 'TECNICO',
  CLIENTE: 'CLIENTE',
};

export const ROLE_LABELS = {
  ADMINISTRADOR: 'Administrador',
  COORDINADOR: 'Coordinador',
  TECNICO: 'Técnico',
  CLIENTE: 'Cliente',
};

export const ESTADOS = {
  REGISTRADA: 'Registrada',
  APROBADA: 'Aprobada',
  ASIGNADA: 'Asignada',
  EN_PROCESO: 'En proceso',
  PENDIENTE_INFORMACION: 'Pendiente de información',
  RESUELTA: 'Resuelta',
  CERRADA: 'Cerrada',
  CANCELADA: 'Cancelada',
};

export const PRIORIDADES = {
  BAJA: 'Baja',
  MEDIA: 'Media',
  ALTA: 'Alta',
  CRITICA: 'Crítica',
};

const { ADMIN, COORD, TECNICO, CLIENTE } = ROLES;

/**
 * Transiciones que la interfaz ofrece a cada rol.
 * Es solo una ayuda visual: el backend vuelve a validar cada transición
 * (reglas de negocio 2, 4, 7 y 8). Si el servidor rechaza, se muestra su mensaje.
 */
export const TRANSICIONES = [
  { desde: 'REGISTRADA', hacia: 'APROBADA', roles: [ADMIN, COORD] },
  { desde: 'REGISTRADA', hacia: 'CANCELADA', roles: [ADMIN, COORD, CLIENTE], requiereComentario: true },
  { desde: 'APROBADA', hacia: 'CANCELADA', roles: [ADMIN, COORD], requiereComentario: true },
  { desde: 'ASIGNADA', hacia: 'EN_PROCESO', roles: [TECNICO] },
  { desde: 'ASIGNADA', hacia: 'CANCELADA', roles: [ADMIN, COORD], requiereComentario: true },
  { desde: 'EN_PROCESO', hacia: 'PENDIENTE_INFORMACION', roles: [TECNICO], requiereComentario: true },
  { desde: 'EN_PROCESO', hacia: 'RESUELTA', roles: [TECNICO], requiereResolucion: true },
  { desde: 'PENDIENTE_INFORMACION', hacia: 'EN_PROCESO', roles: [TECNICO, CLIENTE], requiereComentario: true },
  { desde: 'RESUELTA', hacia: 'CERRADA', roles: [ADMIN, COORD], requiereResolucion: true },
  { desde: 'RESUELTA', hacia: 'EN_PROCESO', roles: [ADMIN, COORD, CLIENTE], requiereComentario: true },
  // Reapertura autorizada y auditada (regla 4)
  { desde: 'CERRADA', hacia: 'EN_PROCESO', roles: [ADMIN], requiereComentario: true, reapertura: true },
];

export function transicionesPara(estado, rol) {
  return TRANSICIONES.filter((t) => t.desde === estado && t.roles.includes(rol));
}

/** Menú lateral por rol. `roles` define también qué rutas están protegidas. */
export const MENU = [
  { to: '/', label: 'Inicio', icon: 'home', roles: [ADMIN, COORD, TECNICO, CLIENTE], end: true },
  { to: '/panel', label: 'Indicadores', icon: 'chart', roles: [ADMIN, COORD, TECNICO, CLIENTE] },
  { to: '/solicitudes', label: 'Solicitudes', icon: 'clipboard', roles: [ADMIN, COORD, TECNICO, CLIENTE] },
  { to: '/solicitudes/nueva', label: 'Nueva solicitud', icon: 'plus', roles: [ADMIN, COORD, CLIENTE] },
  { to: '/admin/clientes', label: 'Clientes', icon: 'building', roles: [ADMIN, COORD] },
  { to: '/admin/tecnicos', label: 'Técnicos', icon: 'wrench', roles: [ADMIN, COORD] },
  { to: '/admin/especialidades', label: 'Especialidades', icon: 'cap', roles: [ADMIN] },
  { to: '/admin/categorias', label: 'Categorías', icon: 'folder', roles: [ADMIN] },
  { to: '/admin/usuarios', label: 'Usuarios', icon: 'users', roles: [ADMIN] },
  { to: '/perfil', label: 'Mi perfil', icon: 'user', roles: [ADMIN, COORD, TECNICO, CLIENTE] },
];
