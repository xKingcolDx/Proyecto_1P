import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * Protege rutas:
 *  - Sin sesión => redirige a /login recordando la ruta solicitada.
 *  - Con sesión pero rol no permitido => /403.
 * Uso: <Route element={<ProtectedRoute roles={['ADMINISTRADOR']} />}> ... </Route>
 */
export default function ProtectedRoute({ roles }) {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }
  if (roles && !roles.includes(user.rol)) {
    return <Navigate to="/403" replace />;
  }
  return <Outlet />;
}

/** Evita que un usuario autenticado vuelva a ver el login. */
export function PublicOnlyRoute() {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <Navigate to="/" replace /> : <Outlet />;
}
