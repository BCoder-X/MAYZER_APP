
import { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.jsx';
import Icon from '../common/Icon.jsx';
import { NAV_ADMIN, NAV_INSTRUCTOR, NAV_SUPERVISOR, NAV_GERENTE } from './navConfig.js';
import styles from './Sidebar.module.css';

const LS_KEY = 'sidebar_collapsed';

export default function Sidebar({ mobileOpen = false, onCloseMobile }) {
  const { esAdmin, esInstructor, esGerente } = useAuth();
  const nav = esAdmin ? NAV_ADMIN : esInstructor ? NAV_INSTRUCTOR : esGerente ? NAV_GERENTE : NAV_SUPERVISOR;

  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(LS_KEY) === 'true'; }
    catch { return false; }
  });

  useEffect(() => {
    try { localStorage.setItem(LS_KEY, String(collapsed)); }
    catch {}
  }, [collapsed]);

  const toggle = () => setCollapsed(c => !c);

  return (
    <>
      <div
        className={`${styles['mobile-overlay']}${mobileOpen ? ' ' + styles['mobile-overlay-visible'] : ''}`}
        onClick={onCloseMobile}
        aria-hidden="true"
      />
      <aside
        className={`${styles.sidebar}${collapsed ? ' ' + styles.collapsed : ''}${mobileOpen ? ' ' + styles['mobile-open'] : ''}`}
        aria-expanded={!collapsed}
      >
        <div className={styles['sidebar-logo']}>
          <div className={styles['logo-img-wrap']}>
            <img src="/ICON_MAYZER_128.png" alt="MAYZER" />
          </div>
          <div className={styles['logo-texts']}>
            <div className={styles['logo-name']}>MAYZER</div>
            <div className={styles['logo-sub']}>Gestión Integral de Cursos</div>
          </div>
          <button
            className={styles['btn-close-mobile']}
            onClick={onCloseMobile}
            aria-label="Cerrar menú"
            title="Cerrar menú"
          >
            <Icon name="x" size={18} />
          </button>
        </div>

        <button
          className={styles['btn-toggle']}
          onClick={toggle}
          aria-label={collapsed ? 'Expandir menú' : 'Colapsar menú'}
          title={collapsed ? 'Expandir menú' : 'Colapsar menú'}
        >
          <Icon name={collapsed ? 'chevron-right' : 'chevron-left'} size={14} />
        </button>

        <nav className={styles['sidebar-nav']}>
          {nav.map(group => (
            <div key={group.group}>
              <div className={styles['nav-section-label']}>
                <span className={styles['label-text']}>{group.group}</span>
                <span className={styles['label-dot']} aria-hidden="true" />
              </div>
              {group.items.map(item => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={collapsed ? item.label : undefined}
                  onClick={onCloseMobile}
                  className={({ isActive }) =>
                    `${styles['nav-item']}${isActive ? ' ' + styles.active : ''}`
                  }
                >
                  <span className={styles['nav-icon']}>
                    <Icon name={item.icon} size={15} />
                  </span>
                  <span className={styles['nav-label']}>{item.label}</span>
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
}
