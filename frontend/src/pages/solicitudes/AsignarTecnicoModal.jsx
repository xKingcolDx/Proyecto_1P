import { solicitudesService, tecnicosService } from '../../api/services.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { useForm } from '../../hooks/useForm.js';
import { maxLength, minLength, required } from '../../utils/validators.js';
import { asList } from '../../utils/format.js';
import Modal from '../../components/Modal.jsx';
import FormField from '../../components/FormField.jsx';
import { EmptyState, ErrorState, Spinner } from '../../components/Feedback.jsx';

/**
 * Asignación / reasignación de técnico.
 * La UI muestra especialidad, disponibilidad y carga como guía; la validación
 * definitiva la hace el backend (regla de negocio 5).
 */
export default function AsignarTecnicoModal({ solicitud, onClose, onDone }) {
  const toast = useToast();
  const reasignacion = !!solicitud.tecnico;
  const tecnicos = useFetch(() => tecnicosService.disponibles(solicitud.id), [solicitud.id]);

  const form = useForm(
    { tecnicoId: '', justificacion: '' },
    {
      tecnicoId: [required('Selecciona un técnico'), (v) => (reasignacion && Number(v) === solicitud.tecnico.id ? 'Ya es el técnico asignado' : null)],
      justificacion: reasignacion
        ? [required('La reasignación debe justificarse'), minLength(10), maxLength(250)]
        : [maxLength(250)],
    }
  );

  const onSubmit = form.handleSubmit(
    async (v) => {
      const actualizada = await solicitudesService.asignar(solicitud, {
        tecnicoId: Number(v.tecnicoId),
        justificacion: v.justificacion.trim() || undefined,
      });
      toast.success(`Técnico ${reasignacion ? 'reasignado' : 'asignado'}: ${actualizada.tecnico?.nombre || ''}`);
      onDone(actualizada);
    },
    (err) => toast.error(err.message)
  );

  const lista = asList(tecnicos.data);
  const elegible = (t) => t.apto !== false && t.disponible !== false && (t.cargaActual ?? 0) < (t.cargaMaxima ?? Infinity);

  return (
    <Modal
      open
      title={reasignacion ? 'Reasignar técnico' : 'Asignar técnico'}
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={form.submitting}>Cancelar</button>
          <button type="submit" form="form-asignar" className="btn btn-primary" disabled={form.submitting || tecnicos.loading}>
            {form.submitting ? 'Asignando…' : 'Confirmar'}
          </button>
        </>
      )}
    >
      {tecnicos.loading && <Spinner label="Buscando técnicos…" />}
      <ErrorState error={tecnicos.error} onRetry={tecnicos.reload} />
      {!tecnicos.loading && !tecnicos.error && lista.length === 0 && <EmptyState title="No hay técnicos registrados" />}
      {!tecnicos.loading && !tecnicos.error && lista.length > 0 && (
        <form id="form-asignar" onSubmit={onSubmit} noValidate>
          <fieldset className="tech-list">
            <legend>Técnicos ({solicitud.categoria?.nombre || 'categoría'})</legend>
            {lista.map((t) => (
              <label key={t.id} className={`tech-option ${elegible(t) ? '' : 'disabled'}`}>
                <input
                  type="radio" name="tecnicoId" value={t.id}
                  checked={String(form.values.tecnicoId) === String(t.id)}
                  onChange={form.field('tecnicoId').onChange}
                  disabled={!elegible(t)}
                />
                <span>
                  <strong>{t.nombre}</strong>
                  <small className="muted">
                    {t.especialidad || 'Sin especialidades'} · Carga {t.cargaActual ?? '?'}/{t.cargaMaxima ?? '?'}
                    {t.apto === false && ' · Especialidad no compatible'}
                    {t.apto !== false && t.cargaActual >= t.cargaMaxima && ' · Carga máxima alcanzada'}
                    {t.disponible === false && ' · No disponible'}
                  </small>
                </span>
              </label>
            ))}
            {form.touched.tecnicoId && form.errors.tecnicoId && <small className="error-text" role="alert">{form.errors.tecnicoId}</small>}
          </fieldset>
          <FormField
            form={form} name="justificacion" as="textarea" rows={3} required={reasignacion}
            label={reasignacion ? 'Justificación de la reasignación' : 'Observación (opcional)'}
          />
        </form>
      )}
    </Modal>
  );
}
