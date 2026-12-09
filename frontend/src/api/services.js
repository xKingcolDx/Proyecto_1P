// Capa de servicios: única puerta de la SPA hacia la API REST (NestJS).
// Traduce el contrato del backend (nombres de la BD) al modelo que usan las
// pantallas (claves en mayúsculas: 'EN_PROCESO', 'ALTA', 'COORDINADOR').
import api from './client.js';
import { ESTADOS, PRIORIDADES } from '../config/constants.js';

const data = (p) => p.then((r) => r.data);

// ---------- Traducción de valores ----------
const claveDe = (mapa, valor) => Object.keys(mapa).find((k) => mapa[k] === valor) ?? valor;
export const estadoClave = (nombre) => (nombre ? claveDe(ESTADOS, nombre) : nombre);
export const prioridadClave = (nombre) => (nombre ? claveDe(PRIORIDADES, nombre) : nombre);
const estadoNombre = (clave) => ESTADOS[clave] ?? clave;
const prioridadNombre = (clave) => PRIORIDADES[clave] ?? clave;
const rolClave = (rol) => rol?.toUpperCase();
const nombreCompleto = (u) => [u.nombre, u.apellido].filter(Boolean).join(' ');

const toUsuario = (u) => u && ({
  ...u,
  nombres: u.nombre,
  apellidos: u.apellido,
  nombre: nombreCompleto(u),
  rol: rolClave(u.rol),
});

const toHistorial = (h) => ({
  ...h,
  estadoAnterior: estadoClave(h.estadoAnterior),
  estadoNuevo: estadoClave(h.estadoNuevo),
});

const toSolicitud = (s) => ({
  ...s,
  estado: estadoClave(s.estadoNombre),
  prioridad: prioridadClave(s.prioridad),
  cliente: { id: s.clienteId, nombre: s.clienteRazonSocial },
  categoria: { id: s.categoriaId, nombre: s.categoriaNombre },
  sede: s.sedeNombre,
  equipo: s.equipoAfectado,
  fechaCreacion: s.fechaRegistro,
  historial: (s.historialEstados || []).map(toHistorial),
});

const pagina = (fn) => (res) => ({ ...res, data: (res.data || []).map(fn) });

// ---------- Autenticación ----------
export const authService = {
  login: (email, password) =>
    data(api.post('/auth/login', { email, password })).then((r) => ({ token: r.accessToken, usuario: toUsuario(r.user) })),
  logout: () => data(api.post('/auth/logout')).catch(() => null),
  forgotPassword: (email) => data(api.post('/auth/forgot-password', { email })),
  resetPassword: (token, password) => data(api.post('/auth/reset-password', { token, password })),
  registro: (datos) => data(api.post('/auth/registro', datos)),
  verificarCorreo: (token) => data(api.post('/auth/verificar-correo', { token })),
  reenviarVerificacion: (email) => data(api.post('/auth/reenviar-verificacion', { email })),
  me: () => data(api.get('/auth/me')).then(toUsuario),
  changePassword: (actual, nueva) => data(api.put('/auth/password', { actual, nueva })),
};

// ---------- Solicitudes ----------
export const solicitudesService = {
  /** params: { page, limit, estado, prioridad, categoriaId, q, fechaDesde, fechaHasta, vencidas } */
  list: (params = {}) =>
    data(api.get('/solicitudes', {
      params: {
        ...params,
        estado: params.estado ? estadoNombre(params.estado) : undefined,
        prioridad: params.prioridad ? prioridadNombre(params.prioridad) : undefined,
      },
    })).then(pagina(toSolicitud)),
  get: (id) => data(api.get(`/solicitudes/${id}`)).then(toSolicitud),
  historial: (id) => data(api.get(`/solicitudes/${id}/historial`)).then((l) => l.map(toHistorial)),

  /** Registra la solicitud y, si hay archivos, los sube después (multipart). */
  create: async (body, archivos = []) => {
    const creada = await data(api.post('/solicitudes', { ...body, prioridad: prioridadNombre(body.prioridad) }));
    if (archivos.length) await solicitudesService.subirAdjuntos(creada.id, archivos);
    return toSolicitud(creada);
  },
  subirAdjuntos: (id, archivos) => {
    const fd = new FormData();
    archivos.forEach((f) => fd.append('adjuntos', f));
    return data(api.post(`/solicitudes/${id}/adjuntos`, fd, { headers: { 'Content-Type': 'multipart/form-data' } }));
  },
  descargarAdjunto: async (id, adjunto) => {
    const res = await api.get(`/solicitudes/${id}/adjuntos/${adjunto.id}`, { responseType: 'blob' });
    const url = URL.createObjectURL(res.data);
    const a = Object.assign(document.createElement('a'), { href: url, download: adjunto.nombre });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  /** body: { estado: 'EN_PROCESO', comentario?, resolucion? } */
  cambiarEstado: (id, { estado, ...resto }) =>
    data(api.put(`/solicitudes/${id}/estado`, { ...resto, estado: estadoNombre(estado) })).then(toSolicitud),

  /** Primera asignación (POST /asignaciones) o reasignación (PUT /asignaciones/:id/reasignar). */
  asignar: async (solicitud, { tecnicoId, justificacion }) => {
    if (solicitud.asignacionId) {
      await api.put(`/asignaciones/${solicitud.asignacionId}/reasignar`, { tecnicoId: Number(tecnicoId), motivo: justificacion });
    } else {
      await api.post('/asignaciones', {
        solicitudId: solicitud.id,
        tecnicoId: Number(tecnicoId),
        motivo: justificacion?.trim() || 'Asignación por especialidad y disponibilidad',
      });
    }
    return solicitudesService.get(solicitud.id);
  },
};

// ---------- Catálogos y administración ----------
const crud = (ruta, { entrada = (x) => x, salida = (x) => x } = {}) => ({
  list: (params) => data(api.get(ruta, { params: { ...params, search: params?.q } })).then(pagina(entrada)),
  get: (id) => data(api.get(`${ruta}/${id}`)).then(entrada),
  create: (body) => data(api.post(ruta, salida(body))).then(entrada),
  update: (id, body) => data(api.put(`${ruta}/${id}`, salida(body))).then(entrada),
  remove: (id) => data(api.delete(`${ruta}/${id}`)),
});

export const clientesService = crud('/clientes');

export const tecnicosService = {
  ...crud('/tecnicos'),
  /** Técnicos candidatos para una solicitud (especialidad, disponibilidad y carga). */
  disponibles: (solicitudId) => data(api.get(`/asignaciones/candidatos/${solicitudId}`)),
};

export const especialidadesService = crud('/catalogos/especialidades');
export const categoriasService = crud('/catalogos/categorias', {
  entrada: (c) => ({ ...c, especialidad: { id: c.especialidadId, nombre: c.especialidadNombre } }),
});
export const sedesService = {
  list: (params) => data(api.get('/catalogos/sedes', { params: { limit: 100, ...params } })),
};
export const usuariosService = crud('/usuarios', {
  entrada: (u) => ({ ...u, rol: rolClave(u.rol), nombreCompleto: nombreCompleto(u) }),
  salida: (b) => ({ ...b, rol: b.rol?.toLowerCase() }),
});

export const dashboardService = {
  indicadores: (params) => data(api.get('/dashboard/indicadores', { params })),
};

export const notificacionesService = {
  list: (params) => data(api.get('/notificaciones', { params })),
  noLeidas: () => data(api.get('/notificaciones/no-leidas/count')).then((r) => r.count),
  marcarLeida: (id) => data(api.put(`/notificaciones/${id}/leida`)),
  marcarTodas: () => data(api.put('/notificaciones/todas-leidas')),
};
