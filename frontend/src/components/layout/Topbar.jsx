import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import Icon from '../common/Icon.jsx';
import { PAGE_TITLES } from './navConfig.js';
import { useAuth } from '../../hooks/useAuth.jsx';
import ModalPerfil from './ModalPerfil.jsx';
import PerfilBadge from '../common/PerfilBadge.jsx';
import styles from './Topbar.module.css';

export default function Topbar({ onOpenMobileMenu, onLogout }) {
  const location = useLocation();
  const { usuario } = useAuth();
  const [perfilAbierto, setPerfilAbierto] = useState(false);
  const pageInfo = PAGE_TITLES[location.pathname] || { title: 'Mayzer', sub: '' };

  return (
    <div className={styles.topbar}>
      <div className={styles['topbar-left']}>
        <button
          className={styles['btn-menu-mobile']}
          onClick={onOpenMobileMenu}
          aria-label="Abrir menú de navegación"
          title="Abrir menú"
        >
          <Icon name="menu" size={20} />
        </button>
        <div className={styles['topbar-breadcrumb']}>
          <div>
            <div className={styles['topbar-title']}>{pageInfo.title}</div>
            {pageInfo.sub && <div className={styles['topbar-sub']}>{pageInfo.sub}</div>}
          </div>
        </div>
      </div>
      <div className={styles['topbar-right']}>
        <div className={styles['topbar-pill']}>
          <img src="/ICON_MAYZER_128.png" alt="MAYZER" />
          <span>{usuario?.sede_nombre || usuario?.compania_nombre || 'Todas las sedes'}</span>
        </div>
        <PerfilBadge tipo={usuario?.tipo_cuenta} className={styles['topbar-badge']} />
        <button
          type="button"
          className={styles['topbar-profile']}
          onClick={() => setPerfilAbierto(true)}
          aria-label="Abrir mi perfil y ajustes"
          aria-haspopup="dialog"
          title="Mi perfil"
        >
          {usuario?.nombre?.charAt(0)?.toUpperCase() || <Icon name="user" size={16} />}
        </button>
        <button
          type="button"
          className={styles['topbar-logout']}
          onClick={onLogout}
          aria-label="Cerrar sesión"
          title="Cerrar sesión"
        >
          <Icon name="log-out" size={16} />
        </button>
      </div>
      {perfilAbierto && <ModalPerfil onClose={() => setPerfilAbierto(false)} />}
    </div>
  );
}
