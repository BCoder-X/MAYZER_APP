
import { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.jsx';
import { useToast } from '../../hooks/useToast.jsx';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';
import PerfilService from '../../services/perfil.service.js';

export default function Layout() {
  const { logout, usuario, actualizarUsuario } = useAuth();
  const toast      = useToast();
  const navigate   = useNavigate();
  const location   = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  // El perfil comercial (Profesional / Empresarial, compañía y plan) se confirma con el backend al entrar:
  // lo guardado en el navegador puede venir de una sesión anterior o de antes de un cambio de plan.
  const usuarioId = usuario?.id;
  useEffect(() => {
    if (!usuarioId) return undefined;
    let activo = true;
    PerfilService.obtener().then(({ data }) => {
      if (!activo) return;
      actualizarUsuario({
        tipo_cuenta: data.tipo_cuenta ?? null, compania_id: data.compania_id ?? null,
        compania_nombre: data.compania_nombre ?? null, plan: data.plan ?? null, plan_nombre: data.plan_nombre ?? null,
        sede_nombre: data.sede_nombre ?? null,
      });
    }).catch(() => {});   // sin red o sesión vencida: el interceptor de autenticación se encarga
    return () => { activo = false; };
  }, [usuarioId]);   // eslint-disable-line react-hooks/exhaustive-deps

  async function handleLogout() {
    await logout();
    toast('Sesión cerrada correctamente', 'sena');
    navigate('/login');
  }

  return (
    <div className="app-layout">
      <Sidebar
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="main-area">
        <Topbar onOpenMobileMenu={() => setMobileOpen(true)} onLogout={handleLogout} />
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
