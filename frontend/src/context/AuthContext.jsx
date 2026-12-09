import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { authService } from '../api/services.js';
import { TOKEN_KEY, USER_KEY } from '../api/client.js';
import { useToast } from './ToastContext.jsx';

const AuthContext = createContext(null);

function readStoredUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY));
  } catch {
    return null;
  }
}

/** Decodifica la fecha de expiración del JWT (sin verificar firma: eso lo hace el backend). */
function tokenExpirado(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return payload.exp ? payload.exp * 1000 < Date.now() : false;
  } catch {
    return false; // token no-JWT (modo simulado): se confía en el 401 del servidor
  }
}

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const toast = useToast();
  const [user, setUser] = useState(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    return token && !tokenExpirado(token) ? readStoredUser() : null;
  });

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setUser(null);
  }, []);

  const login = useCallback(async (email, password) => {
    const { token, usuario } = await authService.login(email, password);
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(usuario));
    setUser(usuario);
    return usuario;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    clearSession();
    navigate('/login', { replace: true });
  }, [clearSession, navigate]);

  // El interceptor de axios emite este evento ante un 401.
  useEffect(() => {
    const onExpired = () => {
      clearSession();
      toast.warning('Tu sesión expiró. Inicia sesión nuevamente.');
      navigate('/login', { replace: true });
    };
    window.addEventListener('auth:expired', onExpired);
    return () => window.removeEventListener('auth:expired', onExpired);
  }, [clearSession, navigate, toast]);

  const value = useMemo(
    () => ({ user, isAuthenticated: !!user, login, logout, hasRole: (...roles) => !!user && roles.includes(user.rol) }),
    [user, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
