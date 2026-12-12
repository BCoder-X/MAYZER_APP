/**
 * components/public/PublicLayout.jsx
 * Responsabilidad : Layout de la experiencia PÚBLICA y comercial (landing, planes, acerca de, contacto,
 *                   ayuda): cabecera con navegación + contenido + footer. La aplicación autenticada
 *                   conserva su propio layout (Layout.jsx), con otra jerarquía y otra navegación.
 */
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.jsx';
import Icon from '../common/Icon.jsx';
import PublicFooter from './PublicFooter.jsx';
import { NOMBRE_APP, LEMA_APP } from '../../config/acercaDe.js';
import styles from './Publico.module.css';

const ENLACES = [
  { to: '/#plataforma', etiqueta: 'Plataforma', ancla: true },
  { to: '/planes',      etiqueta: 'Planes y precios' },
  { to: '/acerca',      etiqueta: 'Acerca de' },
  { to: '/contacto',    etiqueta: 'Contacto' },
  { to: '/ayuda',       etiqueta: 'Ayuda' },
];

export default function PublicLayout() {
  const { usuario } = useAuth();
  const { pathname, hash } = useLocation();
  const [abierto, setAbierto] = useState(false);

  // Al navegar: cierra el menú móvil y lleva a la ancla pedida (o arriba). Las páginas con carga diferida
  // (Ayuda) resuelven su propia ancla cuando terminan de montarse.
  useEffect(() => {
    setAbierto(false);
    const id = hash ? decodeURIComponent(hash.slice(1)) : '';
    const el = id ? document.getElementById(id) : null;
    if (el) el.scrollIntoView({ block: 'start' });
    else if (!id) window.scrollTo(0, 0);
  }, [pathname, hash]);

  return (
    <div className={styles.page}>
      <a href="#contenido" className={styles.saltar}>Saltar al contenido</a>
      <header className={styles.cabecera}>
        <div className={styles.cabeceraInterna}>
          <Link to="/" className={styles.marca} aria-label={`${NOMBRE_APP} — inicio`}>
            <span className={styles.logo}><img src="/ICON_MAYZER_128.png" alt="" /></span>
            <span className={styles.marcaTexto}>
              <span className={styles.marcaNombre}>{NOMBRE_APP}</span>
              <span className={styles.marcaLema}>{LEMA_APP}</span>
            </span>
          </Link>

          <nav id="menu-publico" className={`${styles.nav} ${abierto ? styles.navAbierta : ''}`} aria-label="Navegación principal">
            {ENLACES.map(e => (e.ancla
              ? <Link key={e.to} to={e.to} className={styles.enlace}>{e.etiqueta}</Link>
              : <NavLink key={e.to} to={e.to} className={({ isActive }) => `${styles.enlace} ${isActive ? styles.enlaceActivo : ''}`}>{e.etiqueta}</NavLink>))}
            <Link to={usuario ? '/inicio' : '/login'} className={`${styles.btn} ${styles.btnContorno} ${styles.navAcceso}`}>
              {usuario ? 'Ir a mi panel' : 'Iniciar sesión'}
            </Link>
          </nav>

          <button type="button" className={styles.hamburguesa} aria-expanded={abierto} aria-controls="menu-publico"
            aria-label={abierto ? 'Cerrar menú' : 'Abrir menú'} onClick={() => setAbierto(v => !v)}>
            <Icon name={abierto ? 'x' : 'menu'} size={22} />
          </button>
        </div>
      </header>

      <main id="contenido" tabIndex={-1}><Outlet /></main>
      <PublicFooter />
    </div>
  );
}
