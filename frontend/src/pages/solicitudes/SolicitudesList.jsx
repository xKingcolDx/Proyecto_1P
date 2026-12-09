import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { solicitudesService } from '../../api/services.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { useDebounce } from '../../hooks/useOnlineStatus.js';
import { ESTADOS, PRIORIDADES, ROLES } from '../../config/constants.js';
import { EmptyState, ErrorState, EstadoBadge, PlazoBadge, PrioridadBadge, SkeletonRows } from '../../components/Feedback.jsx';
import Pagination from '../../components/Pagination.jsx';
import { fmtFecha } from '../../utils/format.js';

const LIMIT = 10;

export default function SolicitudesList() {
  const { user } = useAuth();
  const navigate = useNavigate();
  // Los filtros viven en la URL: se pueden compartir y sobreviven a recargas.
  const [params, setParams] = useSearchParams();
  const estado = params.get('estado') || '';
  const prioridad = params.get('prioridad') || '';
  const page = Number(params.get('page')) || 1;
  const [q, setQ] = useState(params.get('q') || '');
  const qDebounced = useDebounce(q);

  const setFiltro = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next);
  };

  useEffect(() => {
    if ((params.get('q') || '') !== qDebounced) setFiltro('q', qDebounced);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qDebounced]);

  const { data, loading, error, reload } = useFetch(
    () => solicitudesService.list({ page, limit: LIMIT, estado: estado || undefined, prioridad: prioridad || undefined, q: params.get('q') || undefined }),
    [page, estado, prioridad, params.get('q')]
  );
  const items = data?.data || [];
  const hayFiltros = estado || prioridad || params.get('q');
  const puedeCrear = user.rol !== ROLES.TECNICO;

  return (
    <section>
      <header className="page-header">
        <div>
          <h1>{user.rol === ROLES.TECNICO ? 'Mis trabajos asignados' : user.rol === ROLES.CLIENTE ? 'Mis solicitudes' : 'Solicitudes'}</h1>
          <p className="muted">Consulta, filtra y da seguimiento a las solicitudes de servicio.</p>
        </div>
        {puedeCrear && <Link to="/solicitudes/nueva" className="btn btn-primary">+ Nueva solicitud</Link>}
      </header>

      <div className="card filters" role="search">
        <div className="field">
          <label htmlFor="q">Buscar</label>
          <input id="q" type="search" placeholder="Código o descripción…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="f-estado">Estado</label>
          <select id="f-estado" value={estado} onChange={(e) => setFiltro('estado', e.target.value)}>
            <option value="">Todos</option>
            {Object.entries(ESTADOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="f-prioridad">Prioridad</label>
          <select id="f-prioridad" value={prioridad} onChange={(e) => setFiltro('prioridad', e.target.value)}>
            <option value="">Todas</option>
            {Object.entries(PRIORIDADES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        {hayFiltros && (
          <button type="button" className="btn btn-outline filters-clear" onClick={() => { setQ(''); setParams({}); }}>Limpiar filtros</button>
        )}
      </div>

      <ErrorState error={error} onRetry={reload} />

      {!error && (
        <div className="card table-card">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Código</th>
                  <th scope="col">Descripción</th>
                  {user.rol !== ROLES.CLIENTE && <th scope="col">Cliente</th>}
                  <th scope="col">Prioridad</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Técnico</th>
                  <th scope="col">Registro</th>
                </tr>
              </thead>
              {loading ? <SkeletonRows cols={user.rol !== ROLES.CLIENTE ? 7 : 6} /> : (
                <tbody>
                  {items.map((s) => (
                    <tr key={s.id} className="clickable" onClick={() => navigate(`/solicitudes/${s.id}`)}>
                      <td data-label="Código"><Link to={`/solicitudes/${s.id}`} onClick={(e) => e.stopPropagation()}>{s.codigo}</Link></td>
                      <td data-label="Descripción" className="ellipsis-cell">{s.descripcion}</td>
                      {user.rol !== ROLES.CLIENTE && <td data-label="Cliente">{s.cliente?.nombre || '—'}</td>}
                      <td data-label="Prioridad"><PrioridadBadge prioridad={s.prioridad} /></td>
                      <td data-label="Estado"><EstadoBadge estado={s.estado} /> <PlazoBadge solicitud={s} /></td>
                      <td data-label="Técnico">{s.tecnico?.nombre || <span className="muted">Sin asignar</span>}</td>
                      <td data-label="Registro">{fmtFecha(s.fechaCreacion)}</td>
                    </tr>
                  ))}
                </tbody>
              )}
            </table>
          </div>
          {!loading && items.length === 0 && (
            <EmptyState
              title={hayFiltros ? 'Ninguna solicitud coincide con los filtros' : 'No hay solicitudes registradas'}
              action={puedeCrear && !hayFiltros ? <Link to="/solicitudes/nueva" className="btn btn-primary">Registrar la primera</Link> : null}
            />
          )}
          {!loading && data && (
            <Pagination page={data.page || page} totalPages={data.totalPages ?? Math.ceil((data.total || 0) / LIMIT)} total={data.total} onChange={(p) => setFiltro('page', String(p))} />
          )}
        </div>
      )}
    </section>
  );
}
