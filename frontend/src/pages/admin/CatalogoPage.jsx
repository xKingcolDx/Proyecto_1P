import { useState } from 'react';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { useDebounce } from '../../hooks/useOnlineStatus.js';
import { useForm } from '../../hooks/useForm.js';
import { asList } from '../../utils/format.js';
import { ROLES } from '../../config/constants.js';
import { CATALOGOS } from './catalogos.config.js';
import Modal, { ConfirmDialog } from '../../components/Modal.jsx';
import FormField from '../../components/FormField.jsx';
import Pagination from '../../components/Pagination.jsx';
import { EmptyState, ErrorState, SkeletonRows } from '../../components/Feedback.jsx';

const LIMIT = 10;

/** Pantalla CRUD genérica: listado paginado con búsqueda, alta, edición y eliminación. */
export default function CatalogoPage({ tipo }) {
  // `key` reinicia el estado interno al cambiar de catálogo desde el menú.
  return <Catalogo key={tipo} cfg={CATALOGOS[tipo]} />;
}

function Catalogo({ cfg }) {
  const { user } = useAuth();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const qDeb = useDebounce(q);
  const [editando, setEditando] = useState(null); // null | {} (nuevo) | registro
  const [eliminando, setEliminando] = useState(null);
  const [borrando, setBorrando] = useState(false);
  const puedeEliminar = user.rol === ROLES.ADMIN;

  const lista = useFetch(() => cfg.service.list({ page, limit: LIMIT, q: qDeb || undefined }), [page, qDeb]);

  // Catálogos relacionados para selects (p. ej., especialidades de un técnico).
  const opciones = useFetch(async () => {
    const entries = await Promise.all(
      Object.entries(cfg.opciones || {}).map(async ([campo, svc]) => [campo, asList(await svc.list({ limit: 100 }))])
    );
    return Object.fromEntries(entries);
  }, []);

  const items = asList(lista.data);
  const total = lista.data?.total ?? items.length;
  const totalPages = lista.data?.totalPages ?? Math.ceil(total / LIMIT);

  const confirmarEliminar = async () => {
    setBorrando(true);
    try {
      await cfg.service.remove(eliminando.id);
      toast.success(`${cfg.singular[0].toUpperCase() + cfg.singular.slice(1)} eliminado/a`);
      setEliminando(null);
      lista.reload();
    } catch (err) {
      // 409: tiene registros relacionados (integridad referencial)
      toast.error(err.message);
    } finally {
      setBorrando(false);
    }
  };

  return (
    <section>
      <header className="page-header">
        <div>
          <h1>{cfg.titulo}</h1>
          <p className="muted">Administración del catálogo de {cfg.titulo.toLowerCase()}.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setEditando({})}>+ Nuevo {cfg.singular}</button>
      </header>

      <div className="card filters" role="search">
        <div className="field">
          <label htmlFor="buscar">Buscar</label>
          <input id="buscar" type="search" value={q} placeholder="Escribe para filtrar…" onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        </div>
      </div>

      <ErrorState error={lista.error} onRetry={lista.reload} />

      {!lista.error && (
        <div className="card table-card">
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  {cfg.columnas.map((c) => <th key={c.key} scope="col">{c.label}</th>)}
                  <th scope="col"><span className="sr-only">Acciones</span></th>
                </tr>
              </thead>
              {lista.loading ? <SkeletonRows cols={cfg.columnas.length + 1} /> : (
                <tbody>
                  {items.map((r) => (
                    <tr key={r.id}>
                      {cfg.columnas.map((c) => (
                        <td key={c.key} data-label={c.label}>{c.render ? c.render(r, opciones.data || {}) : (r[c.key] ?? '—')}</td>
                      ))}
                      <td className="row-actions">
                        <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditando(r)}>Editar</button>
                        {puedeEliminar && (
                          <button type="button" className="btn btn-danger-outline btn-sm" onClick={() => setEliminando(r)}>Eliminar</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              )}
            </table>
          </div>
          {!lista.loading && items.length === 0 && (
            <EmptyState title={q ? 'Sin coincidencias' : `No hay ${cfg.titulo.toLowerCase()} registrados`} />
          )}
          {!lista.loading && <Pagination page={page} totalPages={totalPages} total={total} onChange={setPage} />}
        </div>
      )}

      {editando && (
        <CatalogoForm
          cfg={cfg}
          registro={editando}
          opciones={opciones.data || {}}
          onClose={() => setEditando(null)}
          onSaved={() => { setEditando(null); lista.reload(); }}
        />
      )}

      <ConfirmDialog
        open={!!eliminando}
        danger
        title={`Eliminar ${cfg.singular}`}
        message={`¿Seguro que deseas eliminar "${eliminando?.nombre || eliminando?.razonSocial || eliminando?.email || ''}"? Si tiene registros relacionados el sistema no lo permitirá; en ese caso márcalo como no vigente.`}
        loading={borrando}
        onCancel={() => setEliminando(null)}
        onConfirm={confirmarEliminar}
      />
    </section>
  );
}

function CatalogoForm({ cfg, registro, opciones, onClose, onSaved }) {
  const toast = useToast();
  const esNuevo = !registro.id;
  const campos = cfg.campos.filter((c) => esNuevo || !c.soloCrear);

  const inicial = Object.fromEntries(campos.map((c) => {
    let v = registro[c.name];
    if (c.name === 'rol' && v && typeof v === 'object') v = v.nombre;
    return [c.name, v ?? c.default ?? (c.type === 'checkbox' ? false : c.as === 'checklist' ? [] : '')];
  }));
  const reglas = Object.fromEntries(campos.filter((c) => c.rules).map((c) => [c.name, c.rules]));
  const form = useForm(inicial, reglas);

  const onSubmit = form.handleSubmit(
    async (v) => {
      const body = Object.fromEntries(campos.map((c) => {
        let val = v[c.name];
        if (typeof val === 'string') val = val.trim();
        if (c.numeric && val !== '') val = Number(val);
        return [c.name, val === '' ? null : val];
      }));
      if (esNuevo) await cfg.service.create(body);
      else await cfg.service.update(registro.id, body);
      toast.success(`${cfg.singular[0].toUpperCase() + cfg.singular.slice(1)} ${esNuevo ? 'creado/a' : 'actualizado/a'}`);
      onSaved();
    },
    (err) => toast.error(err.message) // 409 duplicado, 400 validación, etc.
  );

  return (
    <Modal
      open
      title={`${esNuevo ? 'Nuevo' : 'Editar'} ${cfg.singular}`}
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={form.submitting}>Cancelar</button>
          <button type="submit" form="form-catalogo" className="btn btn-primary" disabled={form.submitting}>
            {form.submitting ? 'Guardando…' : 'Guardar'}
          </button>
        </>
      )}
    >
      <form id="form-catalogo" className="form-grid" onSubmit={onSubmit} noValidate>
        {campos.map(({ name, label, as, type, required, options, optionsFrom, span, inputMode, maxLength, autoComplete, hint }) => (as === 'checklist' ? (
          <Checklist key={name} form={form} name={name} label={label} required={required} opciones={opciones[optionsFrom] || []} />
        ) : (
          <FormField
            key={name} form={form} name={name} label={label} as={as || 'input'} type={as ? undefined : type || 'text'}
            required={required} className={span ? 'span-2' : type === 'checkbox' ? 'field-checkbox' : ''}
            inputMode={inputMode} maxLength={maxLength} autoComplete={autoComplete} hint={hint}
          >
            {as === 'select' ? (
              <>
                <option value="">Seleccione…</option>
                {(options || (opciones[optionsFrom] || []).map((o) => ({ value: o.id, label: o.nombre }))).map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </>
            ) : undefined}
          </FormField>
        )))}
      </form>
    </Modal>
  );
}

/** Lista de casillas para valores múltiples (p. ej. especialidades de un técnico). */
function Checklist({ form, name, label, required, opciones }) {
  const seleccion = (form.values[name] || []).map(Number);
  const error = form.touched[name] && form.errors[name];
  const alternar = (id) => {
    const nueva = seleccion.includes(id) ? seleccion.filter((x) => x !== id) : [...seleccion, id];
    form.field(name).onChange({ target: { name, value: nueva, type: 'checklist' } });
  };
  return (
    <fieldset className={`field span-2 checklist ${error ? 'field-error' : ''}`} aria-describedby={error ? `${name}-error` : undefined}>
      <legend>{label} {required && <span className="req" aria-hidden="true">*</span>}</legend>
      <div className="checklist-items">
        {opciones.filter((o) => o.activo !== false || seleccion.includes(o.id)).map((o) => (
          <label key={o.id} className="checklist-item">
            <input type="checkbox" checked={seleccion.includes(o.id)} onChange={() => alternar(o.id)} />
            {o.nombre}
          </label>
        ))}
      </div>
      {error && <small id={`${name}-error`} className="error-text" role="alert">{error}</small>}
    </fieldset>
  );
}
