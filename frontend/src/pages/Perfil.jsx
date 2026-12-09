import { authService } from '../api/services.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useForm } from '../hooks/useForm.js';
import { matches, required, strongPassword } from '../utils/validators.js';
import { ROLE_LABELS } from '../config/constants.js';
import FormField from '../components/FormField.jsx';

export default function Perfil() {
  const { user } = useAuth();
  const toast = useToast();
  const form = useForm(
    { actual: '', nueva: '', confirmar: '' },
    {
      actual: [required('Ingresa tu contraseña actual')],
      nueva: [required(), strongPassword(), (v, all) => (v && v === all.actual ? 'Debe ser distinta de la actual' : null)],
      confirmar: [required('Confirma la nueva contraseña'), matches('nueva', 'Las contraseñas no coinciden')],
    }
  );

  const onSubmit = form.handleSubmit(
    async ({ actual, nueva }) => {
      await authService.changePassword(actual, nueva);
      toast.success('Contraseña actualizada correctamente');
      form.reset();
    },
    (err) => toast.error(err.message)
  );

  return (
    <section>
      <header className="page-header"><h1>Mi perfil</h1></header>
      <div className="grid-2">
        <div className="card">
          <h2>Datos de la cuenta</h2>
          <dl className="dl">
            <dt>Nombre</dt><dd>{user.nombre}</dd>
            <dt>Correo</dt><dd>{user.email}</dd>
            <dt>Rol</dt><dd>{ROLE_LABELS[user.rol]}</dd>
          </dl>
        </div>
        <form className="card" onSubmit={onSubmit} noValidate>
          <h2>Cambiar contraseña</h2>
          <FormField form={form} name="actual" label="Contraseña actual" type="password" autoComplete="current-password" required />
          <FormField form={form} name="nueva" label="Nueva contraseña" type="password" autoComplete="new-password" required hint="Mínimo 8 caracteres con mayúscula, minúscula y número." />
          <FormField form={form} name="confirmar" label="Confirmar nueva contraseña" type="password" autoComplete="new-password" required />
          <button type="submit" className="btn btn-primary" disabled={form.submitting}>
            {form.submitting ? 'Guardando…' : 'Actualizar contraseña'}
          </button>
        </form>
      </div>
    </section>
  );
}
