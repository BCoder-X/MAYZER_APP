/**
 * pages/public/Ayuda.jsx
 * Responsabilidad : Página pública «Ayuda, contacto y legal» (ruta «/ayuda», sin sesión).
 *                   Reutiliza el contenido de «Acerca de» (ayuda, versión y autoría, privacidad,
 *                   condiciones, derechos y contacto) para que cualquier persona pueda leerlo
 *                   antes de enviar el formulario público. No consulta la API.
 * Admite enlaces con ancla: /ayuda#privacidad, /ayuda#condiciones, /ayuda#contacto.
 */
import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import AcercaDe from '../admin/AcercaDe.jsx';
import { NOMBRE_APP, LEMA_APP, VERSION_APP } from '../../config/acercaDe.js';
import styles from './Landing.module.css';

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
    <div className={styles.page}>
      <header className={styles.topbar}>
        <Link to="/" className={styles.brand} aria-label={`${NOMBRE_APP} — inicio`}>
          <span className={styles.logo}><img src="/ICON_MAYZER_128.png" alt="" /></span>
          <span className={styles.brandText}>
            <span className={styles.brandName}>{NOMBRE_APP}</span>
            <span className={styles.brandSub}>{LEMA_APP}</span>
          </span>
        </Link>
        <Link to="/" className={styles.panelLink}>Volver al inicio</Link>
      </header>

      <main style={{ padding: '24px 16px 48px' }}>
        <AcercaDe />
      </main>

      <footer className={styles.footer}>
        <span>{NOMBRE_APP} · {LEMA_APP}</span>
        <span>Versión {VERSION_APP}</span>
      </footer>
    </div>
  );
}
