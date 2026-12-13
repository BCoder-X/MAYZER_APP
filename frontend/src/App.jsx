import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { AuthProvider, useAuth } from './hooks/useAuth.jsx';
import { SkeletonPagina } from './components/common/Skeleton.jsx';
import { ToastProvider }         from './hooks/useToast.jsx';
import { Toaster }               from 'sonner';
import { ROL }                   from './constants/index.js';

import Layout      from './components/layout/Layout.jsx';
import LoginPage   from './pages/auth/Login.jsx';
import FormPublico from './pages/public/FormPublico.jsx';
import Landing     from './pages/public/Landing.jsx';
import PublicLayout from './components/public/PublicLayout.jsx';

const SplashScreen    = lazy(() => import('./components/splash/SplashScreen.jsx'));
const Inicio          = lazy(() => import('./pages/admin/Inicio.jsx'));
const Solicitudes     = lazy(() => import('./pages/admin/Solicitudes.jsx'));
const Aspirantes      = lazy(() => import('./pages/admin/Aspirantes.jsx'));
const Grupos          = lazy(() => import('./pages/admin/Grupos.jsx'));
const Cursos          = lazy(() => import('./pages/admin/Cursos.jsx'));
const Instructores    = lazy(() => import('./pages/admin/Instructores.jsx'));
const Calendario      = lazy(() => import('./pages/admin/Calendario.jsx'));
const Reportes        = lazy(() => import('./pages/admin/Reportes.jsx'));
const Empresas        = lazy(() => import('./pages/admin/Empresas.jsx'));
const Instituciones   = lazy(() => import('./pages/admin/Instituciones.jsx'));
const Ubicaciones     = lazy(() => import('./pages/admin/Ubicaciones.jsx'));
const Administradores = lazy(() => import('./pages/admin/Administradores.jsx'));
const Respaldos       = lazy(() => import('./pages/admin/Respaldos.jsx'));
const AcercaDe        = lazy(() => import('./pages/admin/AcercaDe.jsx'));
const Ayuda           = lazy(() => import('./pages/public/Ayuda.jsx'));
const PlanesPage      = lazy(() => import('./pages/public/Planes.jsx'));
const Acerca          = lazy(() => import('./pages/public/Acerca.jsx'));
const Contacto        = lazy(() => import('./pages/public/Contacto.jsx'));
const Companias       = lazy(() => import('./pages/admin/Companias.jsx'));
const GestionPlanes   = lazy(() => import('./pages/admin/GestionPlanes.jsx'));
const ReportarProblema = lazy(() => import('./pages/admin/ReportarProblema.jsx'));
const Contactos       = lazy(() => import('./pages/admin/Contactos.jsx'));

function PageSpinner() {
  return <SkeletonPagina etiqueta="Cargando página…" />;
}

function RutaProtegida({ children, rolesPermitidos }) {
  const { usuario, cargando } = useAuth();

  if (cargando) {
    return (
      <div className="loading-wrap">
        <div className="spinner" />
      </div>
    );
  }

  if (!usuario) return <Navigate to="/login" replace />;

  if (rolesPermitidos && !rolesPermitidos.includes(usuario.rol_id)) {
    return <Navigate to="/inicio" replace />;
  }

  return children;
}

function SplashWrapper() {
  const { recienLogueado, marcarSplashMostrado } = useAuth();
  const yaFueMostrado = sessionStorage.getItem('splash_shown') === '1';
  if (!recienLogueado || yaFueMostrado) return null;
  return (
    <Suspense fallback={null}>
      <SplashScreen onDone={marcarSplashMostrado} />
    </Suspense>
  );
}

function AppRoutes() {
  return (
    <>
      <SplashWrapper />
      <Suspense fallback={<PageSpinner />}>
        <Routes>
          {/* Experiencia pública y comercial (layout propio: cabecera + footer) */}
          <Route element={<PublicLayout />}>
            <Route path="/"         element={<Landing />} />
            <Route path="/planes"   element={<PlanesPage />} />
            <Route path="/acerca"   element={<Acerca />} />
            <Route path="/contacto" element={<Contacto />} />
            <Route path="/ayuda"    element={<Ayuda />} />
          </Route>
          <Route path="/solicitud" element={<FormPublico />} />
          <Route path="/login"     element={<LoginPage />} />

          <Route element={<RutaProtegida><Layout /></RutaProtegida>}>
            <Route path="inicio" element={<Inicio />} />

            <Route path="solicitudes"  element={<RutaProtegida rolesPermitidos={[ROL.ADMIN]}><Solicitudes /></RutaProtegida>} />
            <Route path="aspirantes"   element={<RutaProtegida rolesPermitidos={[ROL.ADMIN]}><Aspirantes /></RutaProtegida>} />
            <Route path="grupos"       element={<RutaProtegida rolesPermitidos={[ROL.ADMIN, ROL.INSTRUCTOR]}><Grupos /></RutaProtegida>} />
            <Route path="cursos"       element={<RutaProtegida rolesPermitidos={[ROL.ADMIN]}><Cursos /></RutaProtegida>} />
            <Route path="instructores" element={<RutaProtegida rolesPermitidos={[ROL.ADMIN]}><Instructores /></RutaProtegida>} />
            <Route path="calendario"   element={<RutaProtegida rolesPermitidos={[ROL.ADMIN, ROL.INSTRUCTOR]}><Calendario /></RutaProtegida>} />
            <Route path="reportes"     element={<RutaProtegida rolesPermitidos={[ROL.ADMIN]}><Reportes /></RutaProtegida>} />
            <Route path="empresas"     element={<RutaProtegida rolesPermitidos={[ROL.ADMIN]}><Empresas /></RutaProtegida>} />
            <Route path="instituciones" element={<RutaProtegida rolesPermitidos={[ROL.ADMIN]}><Instituciones /></RutaProtegida>} />
            <Route path="ubicaciones"  element={<RutaProtegida rolesPermitidos={[ROL.SUPERVISOR]}><Ubicaciones /></RutaProtegida>} />
            <Route path="companias"   element={<RutaProtegida rolesPermitidos={[ROL.SUPERVISOR]}><Companias /></RutaProtegida>} />
            <Route path="gestion-planes" element={<RutaProtegida rolesPermitidos={[ROL.SUPERVISOR]}><GestionPlanes /></RutaProtegida>} />
            <Route path="reportar-problema" element={<RutaProtegida rolesPermitidos={[ROL.ADMIN, ROL.INSTRUCTOR]}><ReportarProblema /></RutaProtegida>} />
            <Route path="contactos"   element={<RutaProtegida rolesPermitidos={[ROL.SUPERVISOR]}><Contactos /></RutaProtegida>} />
            <Route path="administradores" element={<RutaProtegida rolesPermitidos={[ROL.SUPERVISOR]}><Administradores /></RutaProtegida>} />
            <Route path="respaldos" element={<RutaProtegida rolesPermitidos={[ROL.SUPERVISOR]}><Respaldos /></RutaProtegida>} />
            <Route path="acerca-de"   element={<RutaProtegida rolesPermitidos={[ROL.ADMIN]}><AcercaDe /></RutaProtegida>} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <AuthProvider>
        <ToastProvider>
          <AppRoutes />
          <Toaster
            position="bottom-right"
            richColors
            closeButton
            duration={3500}
            toastOptions={{ style: { fontSize: '13px' } }}
          />
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
