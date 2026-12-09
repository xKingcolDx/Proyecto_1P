import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { MENU, ROLE_LABELS } from '../config/constants.js';
import { useOnlineStatus } from '../hooks/useOnlineStatus.js';
import CampanaNotificaciones from './CampanaNotificaciones.jsx';
import Icon, { Logo } from './Icon.jsx';

const iniciales = (nombre = '') => nombre.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?';

export default function Layout() {
  const { user, logout } = useAuth();
  const online = useOnlineStatus();
  const [menuOpen, setMenuOpen] = useState(false);
  const location = useLocation();

  // Cierra el menú móvil al navegar.
  useEffect(() => setMenuOpen(false), [location.pathname]);

  const items = MENU.filter((m) => m.roles.includes(user.rol));
  // Opción del menú con el prefijo más largo que coincide con la ruta actual (para el breadcrumb).
  const actual = items
    .filter((m) => (m.to === '/' ? location.pathname === '/' : location.pathname.startsWith(m.to)))
    .sort((a, b) => b.to.length - a.to.length)[0];

  return (
    <div className="app-shell">
      <a href="#contenido" className="skip-link">Saltar al contenido</a>
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`} aria-label="Menú principal">
        <div className="brand">
          <Logo />
          <div>
            <span className="brand-name">ServiGest</span>
            <small className="brand-sub">Ecuador</small>
          </div>
        </div>
        <p className="nav-section">Menú</p>
        <nav>
          {items.map((m) => (
            <NavLink key={m.to} to={m.to} end={m.end ?? m.to === '/solicitudes'} className="nav-link">
              <Icon name={m.icon} /> <span>{m.label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="avatar avatar-sm" aria-hidden="true">{iniciales(user.nombre)}</div>
          <div className="sidebar-user">
            <strong>{user.nombre}</strong>
            <small>{ROLE_LABELS[user.rol]}</small>
          </div>
          <button type="button" className="icon-btn sidebar-logout" onClick={logout} aria-label="Cerrar sesión" title="Cerrar sesión">
            <Icon name="logout" />
          </button>
        </div>
      </aside>
      {menuOpen && <div className="sidebar-backdrop" onClick={() => setMenuOpen(false)} />}

      <div className="main">
        <header className="topbar">
          <button type="button" className="icon-btn menu-toggle" aria-label="Abrir menú" aria-expanded={menuOpen} onClick={() => setMenuOpen((o) => !o)}>
            <Icon name="menu" size={22} />
          </button>
          <div className="breadcrumb">
            <span className="muted">ServiGest</span>
            <span className="muted" aria-hidden="true">/</span>
            <strong>{actual?.label || 'Inicio'}</strong>
          </div>
          <div className="topbar-spacer" />
          <CampanaNotificaciones />
          <span className={`role-pill role-${user.rol.toLowerCase()}`}>{ROLE_LABELS[user.rol]}</span>
          <div className="avatar" aria-hidden="true">{iniciales(user.nombre)}</div>
          <button type="button" className="btn btn-ghost btn-sm topbar-logout" onClick={logout}>
            <Icon name="logout" size={18} /> <span>Salir</span>
          </button>
        </header>

        {!online && (
          <div className="offline-banner" role="alert">
            <Icon name="alert" size={18} /> Sin conexión a internet. Los cambios no se guardarán hasta recuperar la conexión.
          </div>
        )}

        <main id="contenido" className="content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
