import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import { notificacionesService } from '../api/services.js';
import { TOKEN_KEY } from '../api/client.js';
import { useAuth } from './AuthContext.jsx';
import { useToast } from './ToastContext.jsx';

const NotificacionesContext = createContext(null);

/** URL del servidor de WebSockets: la misma API sin el sufijo /api. */
const WS_URL = (import.meta.env.VITE_API_URL || 'http://localhost:3000/api').replace(/\/api\/?$/, '');

/**
 * Notificaciones en tiempo real (Socket.IO, namespace /notificaciones).
 * Al iniciar sesión carga las últimas notificaciones por REST y luego
 * recibe las nuevas por el evento `nueva_notificacion`.
 */
export function NotificacionesProvider({ children }) {
  const { user } = useAuth();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [noLeidas, setNoLeidas] = useState(0);
  const [conectado, setConectado] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const [lista, count] = await Promise.all([
        notificacionesService.list({ page: 1, limit: 10 }),
        notificacionesService.noLeidas(),
      ]);
      setItems(lista.data || []);
      setNoLeidas(count);
    } catch {
      /* el panel muestra la lista vacía; no bloquea la app */
    }
  }, []);

  useEffect(() => {
    if (!user) {
      setItems([]);
      setNoLeidas(0);
      return undefined;
    }
    cargar();
    const socket = io(`${WS_URL}/notificaciones`, {
      auth: { token: localStorage.getItem(TOKEN_KEY) },
      transports: ['websocket'],
      reconnectionAttempts: 5,
    });
    socket.on('connect', () => setConectado(true));
    socket.on('disconnect', () => setConectado(false));
    socket.on('nueva_notificacion', (n) => {
      setItems((prev) => [n, ...prev].slice(0, 10));
      setNoLeidas((c) => c + 1);
      toast.info(n.mensaje);
      window.dispatchEvent(new CustomEvent('servigest:notificacion', { detail: n }));
    });
    return () => socket.disconnect();
  }, [user, cargar, toast]);

  const marcarLeida = useCallback(async (id) => {
    await notificacionesService.marcarLeida(id);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, leida: true } : n)));
    setNoLeidas((c) => Math.max(0, c - 1));
  }, []);

  const marcarTodas = useCallback(async () => {
    await notificacionesService.marcarTodas();
    setItems((prev) => prev.map((n) => ({ ...n, leida: true })));
    setNoLeidas(0);
  }, []);

  const value = useMemo(
    () => ({ items, noLeidas, conectado, marcarLeida, marcarTodas, recargar: cargar }),
    [items, noLeidas, conectado, marcarLeida, marcarTodas, cargar]
  );
  return <NotificacionesContext.Provider value={value}>{children}</NotificacionesContext.Provider>;
}

export const useNotificaciones = () => useContext(NotificacionesContext);
