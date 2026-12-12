/**
 * pages/public/Ayuda.jsx
 * Responsabilidad : Página pública «Ayuda, contacto y legal» (ruta «/ayuda», sin sesión), dentro del
 *                   layout público (la cabecera y el footer los pone PublicLayout).
 *                   Reutiliza el contenido de «Acerca de» (ayuda, versión y autoría, privacidad,
 *                   condiciones, derechos y contacto) para que cualquier persona pueda leerlo
 *                   antes de enviar el formulario público. No consulta la API.
 * Admite enlaces con ancla: /ayuda#privacidad, /ayuda#condiciones, /ayuda#contacto.
 */
import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import AcercaDe from '../admin/AcercaDe.jsx';
import { NOMBRE_APP, LEMA_APP } from '../../config/acercaDe.js';

export default function Ayuda() {
  const { hash } = useLocation();

  useEffect(() => {
    document.title = `Ayuda y contacto · ${NOMBRE_APP}`;
    const id = hash ? decodeURIComponent(hash.slice(1)) : '';
    const el = id ? document.getElementById(id) : null;
    if (el) el.scrollIntoView({ block: 'start' });
    else window.scrollTo(0, 0);
    return () => { document.title = `${NOMBRE_APP} – ${LEMA_APP}`; };
  }, [hash]);

  return (
    <div style={{ padding: '24px 16px 48px' }}>
      <AcercaDe />
    </div>
  );
}
