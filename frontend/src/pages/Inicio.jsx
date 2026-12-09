import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useFetch } from '../hooks/useFetch.js';
import { solicitudesService } from '../api/services.js';
import { ROLES, ROLE_LABELS } from '../config/constants.js';
import { EmptyState, ErrorState, EstadoBadge, PlazoBadge, Spinner } from '../components/Feedback.jsx';
import Icon from '../components/Icon.jsx';
import { fmtFecha } from '../utils/format.js';

const ACCIONES = {
  [ROLES.ADMIN]: [
    { to: '/solicitudes?estado=REGISTRADA', label: 'Aprobar solicitudes registradas', icon: 'check' },
    { to: '/admin/usuarios', label: 'Gestionar usuarios', icon: 'users' },
    { to: '/admin/categorias', label: 'Configurar catálogos', icon: 'folder' },
  ],
  [ROLES.COORD]: [
    { to: '/solicitudes?estado=APROBADA', label: 'Asignar técnicos a solicitudes aprobadas', icon: 'wrench' },
    { to: '/solicitudes?estado=RESUELTA', label: 'Cerrar solicitudes resueltas', icon: 'check' },
    { to: '/admin/tecnicos', label: 'Ver técnicos', icon: 'users' },
  ],
  [ROLES.TECNICO]: [
    { to: '/solicitudes?estado=ASIGNADA', label: 'Iniciar trabajos asignados', icon: 'bolt' },
    { to: '/solicitudes?estado=EN_PROCESO', label: 'Trabajos en proceso', icon: 'activity' },
  ],
  [ROLES.CLIENTE]: [
    { to: '/solicitudes/nueva', label: 'Registrar una nueva solicitud', icon: 'plus' },
    { to: '/solicitudes?estado=PENDIENTE_INFORMACION', label: 'Solicitudes que requieren mi información', icon: 'alert' },
  ],
};

const CERRADAS = ['RESUELTA', 'CERRADA', 'CANCELADA'];

function saludo() {
  const h = new Date().getHours();
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
}

export default function Inicio() {
  const { user } = useAuth();
  // Resumen simple de las solicitudes visibles para el rol (el dashboard completo es la Parte 4).
  const { data, loading, error, reload } = useFetch(() => solicitudesService.list({ page: 1, limit: 100 }), []);
  const todas = data?.data || [];
  const recientes = todas.slice(0, 5);
  const total = data?.total ?? todas.length;

  const stats = [
    { label: 'Total de solicitudes', value: total, icon: 'clipboard', tone: 'indigo' },
    { label: 'En curso', value: todas.filter((s) => !CERRADAS.includes(s.estado)).length, icon: 'activity', tone: 'sky' },
    { label: 'Vencidas o por vencer', value: todas.filter((s) => s.vencida || s.proximaAVencer).length, icon: 'clock', tone: 'amber' },
    { label: 'Resueltas o cerradas', value: todas.filter((s) => ['RESUELTA', 'CERRADA'].includes(s.estado)).length, icon: 'check', tone: 'emerald' },
  ];

  return (
    <section>
      <div className="hero-banner">
        <div className="hero-text">
          <span className="eyebrow light">{ROLE_LABELS[user.rol]}</span>
          <h1>{saludo()}, {user.nombre.split(' ')[0]} 👋</h1>
          <p>Este es el resumen de tus solicitudes de servicio. Revisa lo pendiente y continúa donde te quedaste.</p>
          {user.rol !== ROLES.TECNICO && (
            <Link to="/solicitudes/nueva" className="btn btn-light"><Icon name="plus" size={18} /> Nueva solicitud</Link>
          )}
        </div>
      </div>

      <div className="stats-grid">
        {stats.map((s) => (
          <div key={s.label} className={`stat-card tone-${s.tone}`}>
            <span className="stat-icon"><Icon name={s.icon} size={22} /></span>
            <div>
              <div className="stat-value">{loading ? <span className="skeleton skeleton-num" /> : error ? '—' : s.value}</div>
              <div className="stat-label">{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid-2 grid-home">
        <div className="card">
          <div className="card-head">
            <h2>Accesos rápidos</h2>
          </div>
          <ul className="quick-links">
            {ACCIONES[user.rol].map((a) => (
              <li key={a.to}>
                <Link to={a.to}>
                  <span className="quick-icon"><Icon name={a.icon} size={18} /></span>
                  <span>{a.label}</span>
                  <Icon name="arrow" size={16} className="quick-arrow" />
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="card">
          <div className="card-head">
            <h2>Solicitudes recientes</h2>
            <Link to="/solicitudes" className="small">Ver todas</Link>
          </div>
          {loading && <Spinner />}
          {error && <ErrorState error={error} onRetry={reload} />}
          {!loading && !error && recientes.length === 0 && (
            <EmptyState title="Aún no hay solicitudes" message={user.rol === ROLES.TECNICO ? 'No tienes trabajos asignados.' : undefined} />
          )}
          {!loading && !error && recientes.length > 0 && (
            <ul className="list-plain">
              {recientes.map((s) => (
                <li key={s.id}>
                  <Link to={`/solicitudes/${s.id}`} className="list-row">
                    <span className={`list-dot prio-${s.prioridad?.toLowerCase()}`} aria-hidden="true" />
                    <span className="list-main">
                      <strong>{s.codigo}</strong>
                      <span className="muted small ellipsis">{s.descripcion}</span>
                    </span>
                    <span className="row-badges"><EstadoBadge estado={s.estado} /><PlazoBadge solicitud={s} /></span>
                    <small className="muted list-date">{fmtFecha(s.fechaCreacion)}</small>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
