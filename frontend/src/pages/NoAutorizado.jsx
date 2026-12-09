import { Link } from 'react-router-dom';
import Icon from '../components/Icon.jsx';

export default function NoAutorizado() {
  return (
    <div className="empty-state empty-page">
      <span className="icon-circle icon-circle-lg"><Icon name="shield" size={30} /></span>
      <span className="eyebrow">Error 403</span>
      <h1>Acceso restringido</h1>
      <p>Tu rol no tiene permisos para ver esta sección.</p>
      <Link to="/" className="btn btn-primary">Ir al inicio</Link>
    </div>
  );
}
