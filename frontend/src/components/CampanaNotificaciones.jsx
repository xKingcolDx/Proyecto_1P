import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useNotificaciones } from '../context/NotificacionesContext.jsx';
import { fmtFecha } from '../utils/format.js';
import Icon from './Icon.jsx';

/** Campana de la barra superior con las notificaciones recibidas en tiempo real. */
export default function CampanaNotificaciones() {
  const { items, noLeidas, conectado, marcarLeida, marcarTodas } = useNotificaciones();
  const [abierto, setAbierto] = useState(false);
  const ref = useRef(null);
  const navigate = useNavigate();

  // Cierra el panel al hacer clic fuera o con Escape.
  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => ref.current && !ref.current.contains(e.target) && setAbierto(false);
    const esc = (e) => e.key === 'Escape' && setAbierto(false);
    document.addEventListener('mousedown', fuera);
    document.addEventListener('keydown', esc);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('keydown', esc);
    };
  }, [abierto]);

  const abrir = async (n) => {
    if (!n.leida) await marcarLeida(n.id).catch(() => null);
    setAbierto(false);
    if (n.solicitudId) navigate(`/solicitudes/${n.solicitudId}`);
  };

  return (
    <div className="notif" ref={ref}>
      <button
        type="button" className="icon-btn notif-btn" aria-haspopup="true" aria-expanded={abierto}
        aria-label={`Notificaciones${noLeidas ? `: ${noLeidas} sin leer` : ''}`}
        onClick={() => setAbierto((a) => !a)}
      >
        <Icon name="bell" size={20} />
        {noLeidas > 0 && <span className="notif-count">{noLeidas > 9 ? '9+' : noLeidas}</span>}
        <span className={`notif-live ${conectado ? 'on' : ''}`} title={conectado ? 'Tiempo real conectado' : 'Sin conexión en tiempo real'} />
      </button>
      {abierto && (
        <div className="notif-panel" role="dialog" aria-label="Notificaciones">
          <div className="notif-head">
            <strong>Notificaciones</strong>
            {noLeidas > 0 && <button type="button" className="link-button small" onClick={marcarTodas}>Marcar todas como leídas</button>}
          </div>
          {items.length === 0 ? (
            <p className="muted small notif-empty">No tienes notificaciones.</p>
          ) : (
            <ul className="notif-list">
              {items.map((n) => (
                <li key={n.id}>
                  <button type="button" className={`notif-item ${n.leida ? '' : 'unread'}`} onClick={() => abrir(n)}>
                    <span>{n.mensaje}</span>
                    <small className="muted">{fmtFecha(n.creadoEn)}</small>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
