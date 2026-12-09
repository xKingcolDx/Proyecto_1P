import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { authService } from '../../api/services.js';
import { useToast } from '../../context/ToastContext.jsx';
import { useForm } from '../../hooks/useForm.js';
import { email, minLength, required } from '../../utils/validators.js';
import FormField from '../../components/FormField.jsx';
import { ErrorState } from '../../components/Feedback.jsx';
import AuthLayout from '../../components/AuthLayout.jsx';
import Icon, { Logo } from '../../components/Icon.jsx';

const CLAVE_DEMO = 'Clave123*';
const USUARIOS_DEMO = [
  ['Administrador', 'admin@servigest.ec'],
  ['Coordinador', 'coordinador@servigest.ec'],
  ['Técnico', 'tecnico1@servigest.ec'],
  ['Cliente', 'cliente1@empresa1.ec'],
];

export default function Login() {
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState(null);
  const [showPass, setShowPass] = useState(false);
  const [reenvio, setReenvio] = useState('');

  const form = useForm(
    { email: '', password: '' },
    {
      email: [required('Ingresa tu correo'), email()],
      password: [required('Ingresa tu contraseña'), minLength(8)],
    }
  );

  const onSubmit = form.handleSubmit(
    async ({ email: correo, password }) => {
      setError(null);
      setReenvio('');
      const usuario = await login(correo.trim().toLowerCase(), password);
      toast.success(`Bienvenido/a, ${usuario.nombre}`);
      navigate(location.state?.from?.pathname || '/', { replace: true });
    },
    (err) => setError(err)
  );

  return (
    <AuthLayout>
      <form className="auth-card" onSubmit={onSubmit} noValidate>
        <div className="auth-card-logo"><Logo size={48} /></div>
        <h1>Bienvenido de nuevo</h1>
        <p className="muted auth-sub">Ingresa con tu cuenta para continuar.</p>

        <ErrorState error={error} />
        {error?.status === 403 && !reenvio && (
          <button
            type="button" className="btn btn-outline btn-block"
            onClick={async () => {
              const r = await authService.reenviarVerificacion(form.values.email.trim().toLowerCase()).catch(() => null);
              setReenvio(r?.message || 'Si el correo está pendiente de confirmar, recibirás un nuevo enlace.');
            }}
          >
            Reenviar enlace de confirmación
          </button>
        )}
        {reenvio && <div className="alert alert-success" role="status"><span className="alert-icon"><Icon name="check" /></span><div className="alert-text">{reenvio}</div></div>}

        <FormField form={form} name="email" label="Correo electrónico" type="email" autoComplete="username" placeholder="nombre@empresa.ec" required />
        <div className="field-with-action">
          <FormField form={form} name="password" label="Contraseña" type={showPass ? 'text' : 'password'} autoComplete="current-password" placeholder="••••••••" required />
          <button type="button" className="link-btn" onClick={() => setShowPass((s) => !s)} aria-pressed={showPass}>
            {showPass ? 'Ocultar' : 'Mostrar'}
          </button>
        </div>
        <div className="auth-row">
          <Link to="/recuperar-password" className="small">¿Olvidaste tu contraseña?</Link>
        </div>

        <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={form.submitting}>
          {form.submitting ? 'Ingresando…' : <>Iniciar sesión <Icon name="arrow" size={18} /></>}
        </button>
        <p className="center small auth-alt">¿Tu empresa aún no tiene cuenta? <Link to="/registro">Crear cuenta</Link></p>

        {/* Accesos rápidos con los usuarios del script database/02_seed.sql (solo en desarrollo). */}
        {import.meta.env.DEV && (
          <div className="demo-box small">
            <strong>Usuarios de prueba</strong> (datos de 02_seed.sql)
            <div className="demo-chips">
              {USUARIOS_DEMO.map(([etiqueta, correo]) => (
                <button
                  key={correo} type="button" className="chip"
                  onClick={() => form.setValues({ email: correo, password: CLAVE_DEMO })}
                >
                  {etiqueta}
                </button>
              ))}
            </div>
          </div>
        )}
      </form>
    </AuthLayout>
  );
}
