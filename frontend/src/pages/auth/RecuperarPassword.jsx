import { useState } from 'react';
import { Link } from 'react-router-dom';
import { authService } from '../../api/services.js';
import { useForm } from '../../hooks/useForm.js';
import { email, required } from '../../utils/validators.js';
import FormField from '../../components/FormField.jsx';
import { ErrorState } from '../../components/Feedback.jsx';
import AuthLayout from '../../components/AuthLayout.jsx';
import Icon from '../../components/Icon.jsx';

export default function RecuperarPassword() {
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState(null);
  const form = useForm({ email: '' }, { email: [required('Ingresa tu correo'), email()] });

  const onSubmit = form.handleSubmit(
    async ({ email: correo }) => {
      setError(null);
      await authService.forgotPassword(correo.trim().toLowerCase());
      setEnviado(true);
    },
    setError
  );

  return (
    <AuthLayout>
      <form className="auth-card" onSubmit={onSubmit} noValidate>
        <div className="auth-card-logo icon-circle"><Icon name="shield" size={26} /></div>
        <h1>Recuperar contraseña</h1>
        {enviado ? (
          <div className="alert alert-success" role="status">
            <span className="alert-icon"><Icon name="check" /></span>
            <div className="alert-text">Si el correo está registrado, recibirás un enlace para restablecer tu contraseña.</div>
          </div>
        ) : (
          <>
            <p className="muted auth-sub">Ingresa el correo asociado a tu cuenta y te enviaremos las instrucciones.</p>
            <ErrorState error={error} />
            <FormField form={form} name="email" label="Correo electrónico" type="email" placeholder="nombre@empresa.ec" required />
            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={form.submitting}>
              {form.submitting ? 'Enviando…' : 'Enviar instrucciones'}
            </button>
          </>
        )}
        <Link to="/login" className="center small back-link">← Volver al inicio de sesión</Link>
      </form>
    </AuthLayout>
  );
}
