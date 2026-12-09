import { useState } from 'react';
import { dashboardService } from '../api/services.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useFetch } from '../hooks/useFetch.js';
import { ROLES } from '../config/constants.js';
import { ErrorState, Spinner } from '../components/Feedback.jsx';
import Icon from '../components/Icon.jsx';

/**
 * Panel de control: solicitudes por estado, carga por técnico y tiempos de
 * atención (GET /api/dashboard/indicadores). El backend limita los datos al
 * alcance del rol (el cliente ve lo suyo, el técnico lo asignado).
 */
export default function Panel() {
  const { user } = useAuth();
  const [filtros, setFiltros] = useState({ fechaDesde: '', fechaHasta: '' });
  const params = Object.fromEntries(Object.entries(filtros).filter(([, v]) => v));
  const { data, loading, error, reload } = useFetch(
    () => dashboardService.indicadores(params),
    [filtros.fechaDesde, filtros.fechaHasta]
  );
  const verCarga = [ROLES.ADMIN, ROLES.COORD].includes(user.rol);
  const cambiar = (e) => setFiltros((f) => ({ ...f, [e.target.name]: e.target.value }));

  return (
    <section>
      <header className="page-header">
        <div>
          <h1>Panel de indicadores</h1>
          <p className="muted">Estado de las solicitudes, carga de trabajo y cumplimiento de plazos.</p>
        </div>
      </header>

      <div className="card filters-row" role="search">
        <label>Desde <input type="date" name="fechaDesde" value={filtros.fechaDesde} onChange={cambiar} max={filtros.fechaHasta || undefined} /></label>
        <label>Hasta <input type="date" name="fechaHasta" value={filtros.fechaHasta} onChange={cambiar} min={filtros.fechaDesde || undefined} /></label>
        {(filtros.fechaDesde || filtros.fechaHasta) && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFiltros({ fechaDesde: '', fechaHasta: '' })}>Limpiar</button>
        )}
      </div>

      {loading && !data && <Spinner label="Calculando indicadores…" />}
      <ErrorState error={error} onRetry={reload} />
      {data && <Contenido d={data} verCarga={verCarga} />}
    </section>
  );
}

function Contenido({ d, verCarga }) {
  const r = d.resumen;
  const tiles = [
    { label: 'Solicitudes', value: r.totalSolicitudes, icon: 'clipboard', tone: 'indigo' },
    { label: 'Abiertas', value: r.solicitudesAbiertas, icon: 'activity', tone: 'sky' },
    { label: 'Vencidas abiertas', value: r.solicitudesVencidas, icon: 'alert', tone: 'amber' },
    { label: 'Cumplimiento del plazo', value: `${r.porcentajeSlaCumplido}%`, icon: 'check', tone: 'emerald', hint: `Tiempo medio de resolución: ${r.tiempoPromedioResolucionHoras} h` },
  ];
  const maxEstado = Math.max(1, ...d.solicitudesPorEstado.map((e) => e.value));

  return (
    <>
      <div className="stats-grid">
        {tiles.map((t) => (
          <div key={t.label} className={`stat-card tone-${t.tone}`} title={t.hint}>
            <div className="stat-icon"><Icon name={t.icon} size={22} /></div>
            <div>
              <div className="stat-value">{t.value}</div>
              <div className="stat-label">{t.label}</div>
              {t.hint && <small className="muted">{t.hint}</small>}
            </div>
          </div>
        ))}
      </div>

      <div className="grid-2">
        <div className="card">
          <h2>Solicitudes por estado</h2>
          <ul className="hbars" aria-label="Solicitudes por estado">
            {d.solicitudesPorEstado.map((e) => (
              <li key={e.label} title={`${e.label}: ${e.value}`}>
                <span className="hbar-label">{e.label}</span>
                <span className="hbar-track"><span className="hbar-fill" style={{ width: `${(e.value / maxEstado) * 100}%` }} /></span>
                <span className="hbar-value">{e.value}</span>
              </li>
            ))}
          </ul>
          <p className="muted small">
            Vencen en 24 h: <strong>{d.vencimientos.proximas24h}</strong> · en 7 días: <strong>{d.vencimientos.proximas7dias}</strong>
          </p>
        </div>

        {verCarga ? (
          <div className="card">
            <h2>Carga de trabajo por técnico</h2>
            <ul className="hbars" aria-label="Carga por técnico">
              {d.cargaPorTecnico.map((t) => (
                <li key={t.tecnicoId} title={`${t.tecnicoNombre}: ${t.asignacionesActivas} de ${t.cargaMaxima} (${t.estado})`}>
                  <span className="hbar-label">{t.tecnicoNombre}</span>
                  <span className="hbar-track">
                    <span className={`hbar-fill ${t.porcentajeCarga >= 100 ? 'full' : ''}`} style={{ width: `${Math.min(100, t.porcentajeCarga)}%` }} />
                  </span>
                  <span className="hbar-value">{t.asignacionesActivas}/{t.cargaMaxima}</span>
                </li>
              ))}
            </ul>
            <p className="muted small">Solicitudes abiertas asignadas frente a la carga máxima de cada técnico.</p>
          </div>
        ) : (
          <TablaTendencia filas={d.tendenciaTemporal} />
        )}
      </div>

      <div className="grid-2">
        <div className="card">
          <h2>Tiempos de atención por prioridad</h2>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr><th scope="col">Prioridad</th><th scope="col">Total</th><th scope="col">A tiempo</th><th scope="col">Fuera de plazo</th><th scope="col">Cumplimiento</th><th scope="col">Promedio</th></tr>
              </thead>
              <tbody>
                {d.slaCumplimiento.map((s) => (
                  <tr key={s.prioridad}>
                    <td data-label="Prioridad">{s.prioridad}</td>
                    <td data-label="Total">{s.total}</td>
                    <td data-label="A tiempo">{s.cumplidas}</td>
                    <td data-label="Fuera de plazo">{s.vencidas}</td>
                    <td data-label="Cumplimiento">{s.porcentajeCumplimiento}%</td>
                    <td data-label="Promedio">{s.tiempoPromedioHoras} h</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        {verCarga && <TablaTendencia filas={d.tendenciaTemporal} />}
      </div>
    </>
  );
}

function TablaTendencia({ filas }) {
  const max = Math.max(1, ...filas.map((f) => f.creadas));
  return (
    <div className="card">
      <h2>Solicitudes registradas por mes</h2>
      <ul className="hbars" aria-label="Solicitudes registradas por mes">
        {filas.map((f) => (
          <li key={f.periodo} title={`${f.periodo}: ${f.creadas} registradas, ${f.resueltas} resueltas, ${f.vencidas} vencidas`}>
            <span className="hbar-label">{f.periodo}</span>
            <span className="hbar-track"><span className="hbar-fill" style={{ width: `${(f.creadas / max) * 100}%` }} /></span>
            <span className="hbar-value">{f.creadas}</span>
          </li>
        ))}
      </ul>
      <p className="muted small">Pasa el cursor sobre cada mes para ver resueltas y vencidas.</p>
    </div>
  );
}
