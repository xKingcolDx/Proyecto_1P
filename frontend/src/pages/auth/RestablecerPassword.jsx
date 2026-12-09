import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authService } from '../../api/services.js';
import { useForm } from '../../hooks/useForm.js';
import { matches, maxLength, required, strongPassword } from '../../utils/validators.js';
import FormField from '../../components/FormField.jsx';
import { ErrorState } from '../../components/Feedback.jsx';
import AuthLayout from '../../components/AuthLayout.jsx';
import Icon from '../../components/Icon.jsx';

/** Destino del enlace del correo de recuperación: /restablecer-password?token=… */
export default function RestablecerPassword() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [error, setError] = useState(null);
  const [listo, setListo] = useState(false);

  const form = useForm(
    { password: '', confirmar: '' },
    {
      password: [required('Escribe la nueva contraseña'), strongPassword(), maxLength(50)],
      confirmar: [required('Repite la contraseña'), matches('password', 'Las contraseñas no coinciden')],
    }
  );

  const onSubmit = form.handleSubmit(async ({ password }) => {
    setError(null);
    await authService.resetPassword(token, password);
    setListo(true);
  }, setError);

  return (
    <AuthLayout>
      <form className="auth-card" onSubmit={onSubmit} noValidate>
        <div className="auth-card-logo icon-circle"><Icon name={listo ? 'check' : 'shield'} size={26} /></div>
        <h1>{listo ? 'Contraseña actualizada' : 'Nueva contraseña'}</h1>
        {!token ? (
          <>
            <p className="muted auth-sub">El enlace está incompleto. Ábrelo de nuevo desde el correo o solicita uno nuevo.</p>
            <Link to="/recuperar-password" className="btn btn-primary btn-block">Solicitar un enlace</Link>
          </>
        ) : listo ? (
          <>
            <p className="muted auth-sub">Ya puedes ingresar con tu nueva contraseña.</p>
            <Link to="/login" className="btn btn-primary btn-block btn-lg">Iniciar sesión</Link>
          </>
        ) : (
          <>
            <p className="muted auth-sub">Elige una contraseña nueva para tu cuenta. El enlace solo funciona una vez.</p>
            <ErrorState error={error} />
            {error?.status === 400 && (
              <Link to="/recuperar-password" className="btn btn-outline btn-block">Solicitar un enlace nuevo</Link>
            )}
            <FormField form={form} name="password" label="Nueva contraseña" type="password" autoComplete="new-password" hint="Mín. 8 con mayúscula, minúscula, número y símbolo" required />
            <FormField form={form} name="confirmar" label="Repite la contraseña" type="password" autoComplete="new-password" required />
            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={form.submitting}>
              {form.submitting ? 'Guardando…' : 'Guardar contraseña'}
            </button>
          </>
        )}
        {!listo && <Link to="/login" className="center small back-link">← Volver al inicio de sesión</Link>}
      </form>
    </AuthLayout>
  );
}
