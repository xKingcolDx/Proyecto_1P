import { Link } from 'react-router-dom';
import Icon from '../components/Icon.jsx';

export default function NoEncontrado() {
  return (
    <div className="empty-state empty-page">
      <span className="icon-circle icon-circle-lg"><Icon name="alert" size={30} /></span>
      <span className="eyebrow">Error 404</span>
      <h1>Página no encontrada</h1>
      <p>La dirección que buscas no existe.</p>
      <Link to="/" className="btn btn-primary">Ir al inicio</Link>
    </div>
  );
}
