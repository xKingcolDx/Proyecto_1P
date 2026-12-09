import { useState } from 'react';
import { Link } from 'react-router-dom';
import { authService } from '../../api/services.js';
import { useForm } from '../../hooks/useForm.js';
import { email, matches, maxLength, minLength, phone, required, rucEc, strongPassword } from '../../utils/validators.js';
import FormField from '../../components/FormField.jsx';
import { ErrorState } from '../../components/Feedback.jsx';
import AuthLayout from '../../components/AuthLayout.jsx';
import Icon from '../../components/Icon.jsx';

const INICIAL = {
  razonSocial: '', ruc: '', nombre: '', apellido: '', email: '', telefono: '', direccion: '', password: '', confirmar: '',
};

/** Autorregistro de clientes: crea la cuenta y envía un enlace para confirmar el correo. */
export default function Registro() {
  const [error, setError] = useState(null);
  const [creada, setCreada] = useState(null); // correo al que se envió la confirmación
  const [reenviado, setReenviado] = useState(false);

  const form = useForm(INICIAL, {
    razonSocial: [required('Ingresa la razón social'), minLength(3), maxLength(150)],
    ruc: [required('Ingresa el RUC'), rucEc()],
    nombre: [required('Ingresa tu nombre'), minLength(2), maxLength(80)],
    apellido: [required('Ingresa tu apellido'), minLength(2), maxLength(80)],
    email: [required('Ingresa tu correo'), email(), maxLength(120)],
    telefono: [phone()],
    direccion: [maxLength(200)],
    password: [required('Crea una contraseña'), strongPassword(), maxLength(50)],
    confirmar: [required('Repite la contraseña'), matches('password', 'Las contraseñas no coinciden')],
  });

  const onSubmit = form.handleSubmit(async (v) => {
    setError(null);
    const { confirmar, telefono, direccion, ...resto } = v;
    const r = await authService.registro({
      ...resto,
      email: v.email.trim().toLowerCase(),
      razonSocial: v.razonSocial.trim(),
      nombre: v.nombre.trim(),
      apellido: v.apellido.trim(),
      ...(telefono ? { telefono } : {}),
      ...(direccion.trim() ? { direccion: direccion.trim() } : {}),
    });
    setCreada(r.email);
  }, setError);

  if (creada) {
    return (
      <AuthLayout>
        <div className="auth-card">
          <div className="auth-card-logo icon-circle"><Icon name="check" size={26} /></div>
          <h1>Revisa tu correo</h1>
          <p className="muted auth-sub">
            Enviamos un enlace de confirmación a <strong>{creada}</strong>. Ábrelo para activar tu cuenta;
            hasta entonces no podrás iniciar sesión. El enlace vence en 24 horas.
          </p>
          {reenviado ? (
            <div className="alert alert-success" role="status">
              <span className="alert-icon"><Icon name="check" /></span>
              <div className="alert-text">Te enviamos un nuevo enlace. El anterior ya no es válido.</div>
            </div>
          ) : (
            <button
              type="button" className="btn btn-outline btn-block"
              onClick={async () => { await authService.reenviarVerificacion(creada).catch(() => null); setReenviado(true); }}
            >
              No me llegó: reenviar enlace
            </button>
          )}
          <Link to="/login" className="center small back-link">← Ir al inicio de sesión</Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <form className="auth-card wide" onSubmit={onSubmit} noValidate>
        <div className="auth-card-logo icon-circle"><Icon name="user" size={26} /></div>
        <h1>Crear cuenta de cliente</h1>
        <p className="muted auth-sub">Registra a tu empresa para solicitar servicios técnicos. Te enviaremos un correo para confirmar tu dirección.</p>
        <ErrorState error={error} />
        <div className="form-grid">
          <FormField form={form} name="razonSocial" label="Razón social" placeholder="Comercial Guayas S.A." required />
          <FormField form={form} name="ruc" label="RUC" placeholder="0991234567001" inputMode="numeric" maxLength={13} required />
          <FormField form={form} name="nombre" label="Nombre del contacto" autoComplete="given-name" required />
          <FormField form={form} name="apellido" label="Apellido" autoComplete="family-name" required />
          <FormField form={form} name="email" label="Correo electrónico" type="email" autoComplete="email" placeholder="contacto@empresa.ec" required />
          <FormField form={form} name="telefono" label="Teléfono" type="tel" placeholder="0991234567" />
          <div className="span-2">
            <FormField form={form} name="direccion" label="Dirección de la matriz" placeholder="Av. 9 de Octubre 100, Guayaquil" />
          </div>
          <FormField form={form} name="password" label="Contraseña" type="password" autoComplete="new-password" hint="Mín. 8 con mayúscula, minúscula, número y símbolo" required />
          <FormField form={form} name="confirmar" label="Repite la contraseña" type="password" autoComplete="new-password" required />
        </div>
        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={form.submitting}>
          {form.submitting ? 'Creando cuenta…' : 'Crear cuenta'}
        </button>
        <p className="center small auth-alt">¿Ya tienes cuenta? <Link to="/login">Inicia sesión</Link></p>
      </form>
    </AuthLayout>
  );
}
