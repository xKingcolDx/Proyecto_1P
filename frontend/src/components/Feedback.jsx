// Componentes de estado: carga, error, vacío y badges.
import { ESTADOS, PRIORIDADES } from '../config/constants.js';
import { EmptyIllustration } from './Illustrations.jsx';
import Icon from './Icon.jsx';

export function Spinner({ label = 'Cargando…', inline = false }) {
  return (
    <div className={inline ? 'spinner-inline' : 'spinner-wrap'} role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span className={inline ? 'sr-only' : 'spinner-label'}>{label}</span>
    </div>
  );
}

export function SkeletonRows({ rows = 5, cols = 5 }) {
  return (
    <tbody aria-hidden="true">
      {Array.from({ length: rows }).map((_, i) => (
        <tr key={i}>
          {Array.from({ length: cols }).map((__, j) => (
            <td key={j}><span className="skeleton" /></td>
          ))}
        </tr>
      ))}
    </tbody>
  );
}

/** Muestra el error normalizado del cliente HTTP con opción de reintentar. */
export function ErrorState({ error, onRetry }) {
  if (!error) return null;
  const titulo = error.network ? 'Sin conexión con el servidor' : error.status === 403 ? 'Acceso denegado' : error.status === 404 ? 'No encontrado' : 'Ocurrió un error';
  return (
    <div className="alert alert-error" role="alert">
      <span className="alert-icon"><Icon name={error.network ? 'activity' : 'alert'} /></span>
      <div className="alert-text">
        <strong>{titulo}</strong>
        <p>{error.message}</p>
      </div>
      {onRetry && <button type="button" className="btn btn-outline" onClick={onRetry}>Reintentar</button>}
    </div>
  );
}

export function EmptyState({ title = 'Sin resultados', message, action }) {
  return (
    <div className="empty-state">
      <EmptyIllustration className="empty-illustration" />
      <h3>{title}</h3>
      {message && <p>{message}</p>}
      {action}
    </div>
  );
}

export function EstadoBadge({ estado }) {
  return <span className={`badge badge-estado-${estado?.toLowerCase()}`}>{ESTADOS[estado] || estado}</span>;
}

export function PrioridadBadge({ prioridad }) {
  return <span className={`badge badge-prio-${prioridad?.toLowerCase()}`}>{PRIORIDADES[prioridad] || prioridad}</span>;
}

export function PlazoBadge({ solicitud }) {
  if (solicitud.vencida) return <span className="badge badge-vencida" title="Plazo de atención vencido">Vencida</span>;
  if (solicitud.proximaAVencer) return <span className="badge badge-por-vencer" title="Próxima a vencer">Por vencer</span>;
  return null;
}
