import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { solicitudesService } from '../../api/services.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { ESTADOS, ROLES, transicionesPara } from '../../config/constants.js';
import { ErrorState, EmptyState, EstadoBadge, PlazoBadge, PrioridadBadge, Spinner } from '../../components/Feedback.jsx';
import { fmtFecha, tiempoRestante } from '../../utils/format.js';
import CambiarEstadoModal from './CambiarEstadoModal.jsx';
import AsignarTecnicoModal from './AsignarTecnicoModal.jsx';

const ASIGNABLE = ['APROBADA', 'ASIGNADA', 'EN_PROCESO', 'PENDIENTE_INFORMACION'];
const ETIQUETA_ACCION = {
  APROBADA: 'Aprobar',
  CANCELADA: 'Cancelar solicitud',
  EN_PROCESO: 'Iniciar / continuar atención',
  PENDIENTE_INFORMACION: 'Solicitar información',
  RESUELTA: 'Marcar como resuelta',
  CERRADA: 'Cerrar solicitud',
};

export default function SolicitudDetalle() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const [transicion, setTransicion] = useState(null);
  const [asignando, setAsignando] = useState(false);

  const sol = useFetch(() => solicitudesService.get(id), [id]);
  const hist = useFetch(() => solicitudesService.historial(id), [id]);

  if (sol.loading && !sol.data) return <Spinner label="Cargando solicitud…" />;
  if (sol.error) {
    return (
      <section>
        <ErrorState error={sol.error} onRetry={sol.error.status >= 500 || sol.error.network ? sol.reload : undefined} />
        <Link to="/solicitudes">← Volver al listado</Link>
      </section>
    );
  }

  const s = sol.data;
  // El backend solo devuelve a técnicos/clientes las solicitudes propias (reglas 2 y 3),
  // así que si la solicitud cargó, el rol ya está autorizado a verla.
  const acciones = transicionesPara(s.estado, user.rol);
  const puedeAsignar = [ROLES.ADMIN, ROLES.COORD].includes(user.rol) && ASIGNABLE.includes(s.estado);

  const descargar = (a) => solicitudesService.descargarAdjunto(s.id, a).catch((e) => toast.error(e.message));

  const onDone = (actualizada) => {
    sol.setData(actualizada);
    setTransicion(null);
    setAsignando(false);
    hist.reload();
  };

  return (
    <section>
      <Link to="/solicitudes" className="small">← Volver al listado</Link>
      <header className="page-header">
        <div>
          <h1>Solicitud {s.codigo}</h1>
          <div className="row-badges">
            <EstadoBadge estado={s.estado} /> <PrioridadBadge prioridad={s.prioridad} /> <PlazoBadge solicitud={s} />
          </div>
        </div>
        <div className="actions">
          {puedeAsignar && (
            <button type="button" className="btn btn-primary" onClick={() => setAsignando(true)}>
              {s.tecnico ? 'Reasignar técnico' : 'Asignar técnico'}
            </button>
          )}
          {acciones.map((t) => (
            <button
              key={t.hacia} type="button"
              className={`btn ${t.hacia === 'CANCELADA' ? 'btn-danger-outline' : 'btn-outline'}`}
              onClick={() => setTransicion(t)}
            >
              {t.reapertura ? 'Reabrir solicitud' : ETIQUETA_ACCION[t.hacia] || ESTADOS[t.hacia]}
            </button>
          ))}
        </div>
      </header>

      <div className="grid-2">
        <div className="card">
          <h2>Datos de la solicitud</h2>
          <dl className="dl">
            <dt>Cliente</dt><dd>{s.cliente?.nombre || '—'}</dd>
            <dt>Categoría</dt><dd>{s.categoria?.nombre || '—'}</dd>
            <dt>Sede</dt><dd>{s.sede || '—'}</dd>
            <dt>Equipo / recurso</dt><dd>{s.equipo || '—'}</dd>
            <dt>Técnico</dt><dd>{s.tecnico?.nombre || <span className="muted">Sin asignar</span>}</dd>
            <dt>Registrada</dt><dd>{fmtFecha(s.fechaCreacion)}</dd>
            <dt>Fecha límite</dt>
            <dd>
              {fmtFecha(s.fechaLimite)}
              {!['RESUELTA', 'CERRADA', 'CANCELADA'].includes(s.estado) && s.fechaLimite && (
                <small className={`block ${s.vencida ? 'text-danger' : s.proximaAVencer ? 'text-warning' : 'muted'}`}>{tiempoRestante(s.fechaLimite)}</small>
              )}
            </dd>
          </dl>
          <h3>Descripción</h3>
          <p className="pre-wrap">{s.descripcion}</p>
          {s.resolucion && (
            <>
              <h3>Resolución</h3>
              <p className="pre-wrap">{s.resolucion}</p>
            </>
          )}
          {s.adjuntos?.length > 0 && (
            <>
              <h3>Adjuntos</h3>
              <ul>
                {s.adjuntos.map((a) => (
                  <li key={a.id}>
                    <button type="button" className="link-button" onClick={() => descargar(a)}>{a.nombre}</button>
                    {a.tamanoBytes ? <small className="muted"> · {(a.tamanoBytes / 1024).toFixed(0)} KB</small> : null}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <div className="card">
          <h2>Historial de cambios</h2>
          <p className="muted small">Registro de auditoría inalterable.</p>
          {hist.loading && <Spinner inline />}
          <ErrorState error={hist.error} onRetry={hist.reload} />
          {!hist.loading && !hist.error && (hist.data || []).length === 0 && <EmptyState title="Sin movimientos" />}
          <ol className="timeline">
            {(hist.data || []).map((h) => (
              <li key={h.id}>
                <div className="timeline-dot" aria-hidden="true" />
                <div>
                  <div>
                    {h.estadoAnterior && <><EstadoBadge estado={h.estadoAnterior} /> → </>}
                    <EstadoBadge estado={h.estadoNuevo} />
                  </div>
                  {h.comentario && <p className="small">{h.comentario}</p>}
                  <small className="muted">{h.usuario?.nombre || h.usuario || 'Sistema'} · {fmtFecha(h.fecha)}</small>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {transicion && <CambiarEstadoModal solicitud={s} transicion={transicion} onClose={() => setTransicion(null)} onDone={onDone} />}
      {asignando && <AsignarTecnicoModal solicitud={s} onClose={() => setAsignando(false)} onDone={onDone} />}
    </section>
  );
}
