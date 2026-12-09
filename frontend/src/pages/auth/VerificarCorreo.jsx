import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authService } from '../../api/services.js';
import { Spinner } from '../../components/Feedback.jsx';
import AuthLayout from '../../components/AuthLayout.jsx';
import Icon from '../../components/Icon.jsx';

/** Destino del enlace del correo de confirmación: /verificar-correo?token=… */
export default function VerificarCorreo() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [estado, setEstado] = useState(token ? 'cargando' : 'error');
  const [mensaje, setMensaje] = useState(token ? '' : 'El enlace está incompleto. Ábrelo de nuevo desde el correo.');
  const enviado = useRef(false); // el token es de un solo uso: evita el doble envío del modo estricto de React

  useEffect(() => {
    if (!token || enviado.current) return;
    enviado.current = true;
    authService
      .verificarCorreo(token)
      .then((r) => { setEstado('ok'); setMensaje(r.message); })
      .catch((e) => { setEstado('error'); setMensaje(e.message); });
  }, [token]);

  return (
    <AuthLayout>
      <div className="auth-card">
        {estado === 'cargando' ? (
          <Spinner label="Confirmando tu correo…" />
        ) : (
          <>
            <div className="auth-card-logo icon-circle"><Icon name={estado === 'ok' ? 'check' : 'alert'} size={26} /></div>
            <h1>{estado === 'ok' ? 'Correo confirmado' : 'No se pudo confirmar'}</h1>
            <p className="muted auth-sub">{mensaje}</p>
            {estado === 'ok' ? (
              <Link to="/login" className="btn btn-primary btn-block btn-lg">Iniciar sesión</Link>
            ) : (
              <p className="small muted">
                Si el enlace venció, intenta iniciar sesión: allí podrás pedir que te enviemos uno nuevo.
              </p>
            )}
            {estado !== 'ok' && <Link to="/login" className="center small back-link">← Ir al inicio de sesión</Link>}
          </>
        )}
      </div>
    </AuthLayout>
  );
}
