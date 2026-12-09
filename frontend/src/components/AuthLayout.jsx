import Icon, { Logo } from './Icon.jsx';

const FEATURES = [
  { icon: 'bolt', text: 'Registra y da seguimiento a tus solicitudes en tiempo real' },
  { icon: 'wrench', text: 'Asignación de técnicos por especialidad y carga de trabajo' },
  { icon: 'shield', text: 'Acceso seguro según tu rol en la organización' },
];

/** Pantalla dividida para login y recuperación: panel ilustrado + formulario. */
export default function AuthLayout({ children }) {
  return (
    <div className="auth-page">
      <section className="auth-hero" aria-hidden="true">
        <div className="auth-hero-brand">
          <Logo size={44} />
          <div>
            <strong>ServiGest Ecuador</strong>
            <small>Servicios técnicos y mantenimiento</small>
          </div>
        </div>
        <h2 className="auth-hero-title">
          Gestiona cada solicitud,
          <span> de principio a fin.</span>
        </h2>
        <ul className="auth-features">
          {FEATURES.map((f) => (
            <li key={f.icon}><span className="feature-icon"><Icon name={f.icon} size={18} /></span>{f.text}</li>
          ))}
        </ul>
      </section>
      <section className="auth-panel">
        {children}
      </section>
    </div>
  );
}
