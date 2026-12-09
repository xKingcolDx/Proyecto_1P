import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import ProtectedRoute, { PublicOnlyRoute } from './routes/ProtectedRoute.jsx';
import Layout from './components/Layout.jsx';
import { Spinner } from './components/Feedback.jsx';
import { ROLES } from './config/constants.js';

// Carga diferida por ruta (code splitting).
const Login = lazy(() => import('./pages/auth/Login.jsx'));
const RecuperarPassword = lazy(() => import('./pages/auth/RecuperarPassword.jsx'));
const Registro = lazy(() => import('./pages/auth/Registro.jsx'));
const VerificarCorreo = lazy(() => import('./pages/auth/VerificarCorreo.jsx'));
const RestablecerPassword = lazy(() => import('./pages/auth/RestablecerPassword.jsx'));
const Inicio = lazy(() => import('./pages/Inicio.jsx'));
const SolicitudesList = lazy(() => import('./pages/solicitudes/SolicitudesList.jsx'));
const SolicitudNueva = lazy(() => import('./pages/solicitudes/SolicitudNueva.jsx'));
const SolicitudDetalle = lazy(() => import('./pages/solicitudes/SolicitudDetalle.jsx'));
const CatalogoPage = lazy(() => import('./pages/admin/CatalogoPage.jsx'));
const Panel = lazy(() => import('./pages/Panel.jsx'));
const Perfil = lazy(() => import('./pages/Perfil.jsx'));
const NoAutorizado = lazy(() => import('./pages/NoAutorizado.jsx'));
const NoEncontrado = lazy(() => import('./pages/NoEncontrado.jsx'));

const { ADMIN, COORD, TECNICO, CLIENTE } = ROLES;
const TODOS = [ADMIN, COORD, TECNICO, CLIENTE];

export default function App() {
  return (
    <Suspense fallback={<Spinner label="Cargando página…" />}>
      <Routes>
        {/* Rutas públicas */}
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/recuperar-password" element={<RecuperarPassword />} />
          <Route path="/registro" element={<Registro />} />
        </Route>
        {/* Enlaces de los correos: funcionan con o sin sesión abierta */}
        <Route path="/verificar-correo" element={<VerificarCorreo />} />
        <Route path="/restablecer-password" element={<RestablecerPassword />} />

        {/* Rutas privadas: requieren sesión */}
        <Route element={<ProtectedRoute roles={TODOS} />}>
          <Route element={<Layout />}>
            <Route index element={<Inicio />} />
            <Route path="solicitudes" element={<SolicitudesList />} />
            <Route path="solicitudes/:id" element={<SolicitudDetalle />} />
            <Route path="panel" element={<Panel />} />
            <Route path="perfil" element={<Perfil />} />
            <Route path="403" element={<NoAutorizado />} />

            {/* Registrar solicitudes: cliente, coordinador y administrador */}
            <Route element={<ProtectedRoute roles={[ADMIN, COORD, CLIENTE]} />}>
              <Route path="solicitudes/nueva" element={<SolicitudNueva />} />
            </Route>

            {/* Gestión de clientes y técnicos: administrador y coordinador */}
            <Route element={<ProtectedRoute roles={[ADMIN, COORD]} />}>
              <Route path="admin/clientes" element={<CatalogoPage tipo="clientes" />} />
              <Route path="admin/tecnicos" element={<CatalogoPage tipo="tecnicos" />} />
            </Route>

            {/* Catálogos y usuarios: solo administrador */}
            <Route element={<ProtectedRoute roles={[ADMIN]} />}>
              <Route path="admin/especialidades" element={<CatalogoPage tipo="especialidades" />} />
              <Route path="admin/categorias" element={<CatalogoPage tipo="categorias" />} />
              <Route path="admin/usuarios" element={<CatalogoPage tipo="usuarios" />} />
            </Route>

            <Route path="*" element={<NoEncontrado />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}
