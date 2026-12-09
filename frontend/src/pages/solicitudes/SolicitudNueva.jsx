import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { categoriasService, clientesService, sedesService, solicitudesService } from '../../api/services.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useFetch } from '../../hooks/useFetch.js';
import { useForm } from '../../hooks/useForm.js';
import { maxLength, minLength, required } from '../../utils/validators.js';
import { asList } from '../../utils/format.js';
import { PRIORIDADES, ROLES } from '../../config/constants.js';
import FormField from '../../components/FormField.jsx';
import { ErrorState, Spinner } from '../../components/Feedback.jsx';

const MAX_ARCHIVOS = 3;
const MAX_MB = 5;
const TIPOS = ['image/png', 'image/jpeg', 'application/pdf'];

export default function SolicitudNueva() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const esCliente = user.rol === ROLES.CLIENTE;
  const [archivos, setArchivos] = useState([]);
  const [archivoError, setArchivoError] = useState(null);
  const [submitError, setSubmitError] = useState(null);

  // Catálogos necesarios para el formulario.
  const catalogos = useFetch(async () => {
    const [cats, clientes, sedes] = await Promise.all([
      categoriasService.list({ limit: 100 }),
      esCliente ? Promise.resolve([]) : clientesService.list({ limit: 100 }),
      // El cliente solo recibe sus propias sedes; el coordinador las toma del cliente elegido.
      esCliente ? sedesService.list({ activo: true }) : Promise.resolve([]),
    ]);
    return {
      categorias: asList(cats).filter((c) => c.activo !== false),
      clientes: asList(clientes).filter((c) => c.activo !== false),
      sedesCliente: asList(sedes),
    };
  }, [esCliente]);

  const form = useForm(
    { clienteId: '', categoriaId: '', prioridad: 'MEDIA', sedeId: '', equipo: '', descripcion: '' },
    {
      ...(esCliente ? {} : { clienteId: [required('Selecciona el cliente')] }),
      categoriaId: [required('Selecciona una categoría')],
      prioridad: [required()],
      sedeId: [required('Selecciona la sede')],
      equipo: [required('Indica el equipo o recurso afectado'), maxLength(150)],
      descripcion: [required('Describe el problema'), minLength(20), maxLength(2000)],
    }
  );

  const onFiles = (e) => {
    const files = Array.from(e.target.files || []);
    setArchivoError(null);
    if (files.length > MAX_ARCHIVOS) return setArchivoError(`Máximo ${MAX_ARCHIVOS} archivos`);
    const invalido = files.find((f) => !TIPOS.includes(f.type) || f.size > MAX_MB * 1024 * 1024);
    if (invalido) return setArchivoError(`"${invalido.name}" no es válido: solo PNG, JPG o PDF de hasta ${MAX_MB} MB`);
    setArchivos(files);
  };

  const onSubmit = form.handleSubmit(
    async (v) => {
      if (archivoError) return;
      setSubmitError(null);
      const body = {
        categoriaId: Number(v.categoriaId),
        prioridad: v.prioridad,
        sedeId: Number(v.sedeId),
        equipoAfectado: v.equipo.trim(),
        descripcion: v.descripcion.trim(),
        ...(esCliente ? {} : { clienteId: Number(v.clienteId) }),
      };
      const creada = await solicitudesService.create(body, archivos);
      toast.success(`Solicitud ${creada.codigo || ''} registrada correctamente`);
      navigate(`/solicitudes/${creada.id}`);
    },
    (err) => { setSubmitError(err); toast.error(err.message); }
  );

  if (catalogos.loading) return <Spinner label="Cargando catálogos…" />;
  if (catalogos.error) return <ErrorState error={catalogos.error} onRetry={catalogos.reload} />;
  const { categorias, clientes, sedesCliente } = catalogos.data;
  const sedes = esCliente
    ? sedesCliente
    : clientes.find((c) => String(c.id) === String(form.values.clienteId))?.sedes || [];

  return (
    <section>
      <header className="page-header">
        <div>
          <h1>Nueva solicitud de servicio</h1>
          <p className="muted">Los campos con * son obligatorios. El plazo de atención se calcula según la prioridad.</p>
        </div>
      </header>

      <form className="card form-grid" onSubmit={onSubmit} noValidate>
        <ErrorState error={submitError} />

        {!esCliente && (
          <FormField form={form} name="clienteId" label="Cliente" as="select" required>
            <option value="">Seleccione…</option>
            {clientes.map((c) => <option key={c.id} value={c.id}>{c.razonSocial || c.nombre}</option>)}
          </FormField>
        )}
        <FormField form={form} name="categoriaId" label="Categoría de servicio" as="select" required>
          <option value="">Seleccione…</option>
          {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </FormField>
        <FormField form={form} name="prioridad" label="Prioridad solicitada" as="select" required>
          {Object.entries(PRIORIDADES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </FormField>
        <FormField form={form} name="sedeId" label="Sede / ubicación" as="select" required
          hint={!esCliente && !form.values.clienteId ? 'Primero selecciona el cliente' : undefined}>
          <option value="">Seleccione…</option>
          {sedes.map((s) => <option key={s.id} value={s.id}>{s.nombre} — {s.direccion}</option>)}
        </FormField>
        <FormField form={form} name="equipo" label="Equipo o recurso afectado" placeholder="Ej.: Impresora HP LaserJet 4ª planta" required />
        <FormField
          form={form} name="descripcion" label="Descripción del problema" as="textarea" rows={5} required className="span-2"
          hint={`${form.values.descripcion.length}/2000 caracteres (mínimo 20)`}
        />

        <div className={`field span-2 ${archivoError ? 'field-error' : ''}`}>
          <label htmlFor="adjuntos">Adjuntos (opcional)</label>
          <input id="adjuntos" type="file" multiple accept=".png,.jpg,.jpeg,.pdf" onChange={onFiles} />
          {archivoError
            ? <small className="error-text" role="alert">{archivoError}</small>
            : <small className="hint">Hasta {MAX_ARCHIVOS} archivos PNG, JPG o PDF de {MAX_MB} MB.</small>}
        </div>

        <div className="form-actions span-2">
          <Link to="/solicitudes" className="btn btn-outline">Cancelar</Link>
          <button type="submit" className="btn btn-primary" disabled={form.submitting}>
            {form.submitting ? 'Registrando…' : 'Registrar solicitud'}
          </button>
        </div>
      </form>
    </section>
  );
}
