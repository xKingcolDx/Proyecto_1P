import { solicitudesService } from '../../api/services.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useForm } from '../../hooks/useForm.js';
import { maxLength, minLength, required } from '../../utils/validators.js';
import { ESTADOS } from '../../config/constants.js';
import Modal from '../../components/Modal.jsx';
import FormField from '../../components/FormField.jsx';

/**
 * Formulario para una transición de estado.
 * - Resolver/Cerrar exige resolución documentada (regla de negocio 1).
 * - Cancelar, pedir información y reabrir exigen comentario (auditoría, regla 4 y 7).
 */
export default function CambiarEstadoModal({ solicitud, transicion, onClose, onDone }) {
  const toast = useToast();
  const { hacia, requiereResolucion, requiereComentario, reapertura } = transicion;

  const form = useForm(
    { comentario: '', resolucion: solicitud.resolucion || '' },
    {
      ...(requiereComentario ? { comentario: [required(reapertura ? 'La reapertura debe justificarse' : 'Agrega un comentario'), minLength(10), maxLength(300)] } : {}),
      ...(requiereResolucion ? { resolucion: [required('Documenta la resolución antes de continuar'), minLength(20), maxLength(2000)] } : {}),
    }
  );

  const onSubmit = form.handleSubmit(
    async (v) => {
      const body = { estado: hacia, comentario: v.comentario.trim() || undefined };
      if (requiereResolucion) body.resolucion = v.resolucion.trim();
      const actualizada = await solicitudesService.cambiarEstado(solicitud.id, body);
      toast.success(`Solicitud ${reapertura ? 'reabierta' : `marcada como "${ESTADOS[hacia]}"`}`);
      onDone(actualizada);
    },
    (err) => toast.error(err.message)
  );

  return (
    <Modal
      open
      title={reapertura ? 'Reabrir solicitud cerrada' : `Cambiar a "${ESTADOS[hacia]}"`}
      onClose={onClose}
      footer={(
        <>
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={form.submitting}>Cancelar</button>
          <button type="submit" form="form-estado" className={`btn ${hacia === 'CANCELADA' ? 'btn-danger' : 'btn-primary'}`} disabled={form.submitting}>
            {form.submitting ? 'Guardando…' : 'Confirmar'}
          </button>
        </>
      )}
    >
      <form id="form-estado" onSubmit={onSubmit} noValidate>
        <p className="muted small">
          {ESTADOS[solicitud.estado]} → <strong>{ESTADOS[hacia]}</strong>. El cambio quedará registrado en el historial con tu usuario y la fecha.
        </p>
        {requiereResolucion && (
          <FormField form={form} name="resolucion" label="Resolución documentada" as="textarea" rows={4} required hint="Describe el diagnóstico y el trabajo realizado (mín. 20 caracteres)." />
        )}
        <FormField
          form={form} name="comentario" as="textarea" rows={3} required={requiereComentario}
          label={reapertura ? 'Justificación de la reapertura' : hacia === 'PENDIENTE_INFORMACION' ? 'Información que se requiere del cliente' : 'Comentario'}
        />
      </form>
    </Modal>
  );
}
