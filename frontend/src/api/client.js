import axios from 'axios';

export const TOKEN_KEY = 'servigest_token';
export const USER_KEY = 'servigest_user';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000/api',
  // 60 s: los hostings gratuitos tardan en despertar el servidor tras un rato sin uso.
  timeout: 60000,
  headers: { 'Content-Type': 'application/json' },
});

// Adjunta el JWT en cada petición protegida.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

const MENSAJES = {
  400: 'Los datos enviados no son válidos.',
  401: 'Tu sesión expiró. Inicia sesión nuevamente.',
  403: 'No tienes permisos para realizar esta acción.',
  404: 'El recurso solicitado no existe.',
  409: 'La operación entra en conflicto con el estado actual.',
  422: 'Los datos no cumplen las reglas de negocio.',
  500: 'Error interno del servidor.',
};

/** Lee el cuerpo de error del backend: { error: { code, message, details } }. */
async function leerCuerpo(data) {
  if (data instanceof Blob) {
    try { return JSON.parse(await data.text()); } catch { return null; }
  }
  return data;
}

/**
 * Normaliza cualquier error a { status, message, details, network }.
 * - Sin respuesta del servidor => fallo de conexión (network = true).
 * - 401 => sesión vencida: se notifica a AuthContext para cerrar sesión.
 */
api.interceptors.response.use(
  (res) => res,
  async (error) => {
    if (!error.response) {
      return Promise.reject({
        status: 0,
        network: true,
        message: error.code === 'ECONNABORTED'
          ? 'El servidor tardó demasiado en responder. Intenta de nuevo.'
          : 'No se pudo conectar con el servidor. Verifica tu conexión o que la API esté en ejecución.',
      });
    }
    const { status } = error.response;
    const body = await leerCuerpo(error.response.data);
    if (status === 401 && !error.config?.url?.includes('/auth/login')) {
      window.dispatchEvent(new Event('auth:expired'));
    }
    const err = body?.error ?? body ?? {};
    const mensaje = Array.isArray(err.message) ? err.message.join('. ') : err.message;
    return Promise.reject({
      status,
      network: false,
      message: mensaje || MENSAJES[status] || 'Ocurrió un error inesperado.',
      details: err.details && typeof err.details === 'object' && !Array.isArray(err.details) ? err.details : null,
    });
  }
);

export default api;
