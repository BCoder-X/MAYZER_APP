import { useMemo, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from './Inicio.module.css';
import { useAuth } from '../../hooks/useAuth.jsx';
import Icon from '../../components/common/Icon.jsx';
import { RespaldoService } from '../../services';
import { haceCuanto } from '../../utils/respaldo.js';

// Panel inicial del SUPERVISOR: gestionar administradores y vigilar los respaldos.
export default function InicioSupervisor() {
  const { usuario } = useAuth();
  const nav = useNavigate();
  const [salud, setSalud] = useState(null);
  useEffect(() => {
    let vivo = true;
    RespaldoService.estado().then(d => vivo && setSalud(d.salud)).catch(() => {});
    return () => { vivo = false; };
  }, []);

  const saludo = useMemo(() => {
    const hora = new Date().getHours();
    return hora < 12 ? 'Buenos días' : hora < 18 ? 'Buenas tardes' : 'Buenas noches';
  }, []);

  const fecha = useMemo(
    () => new Date().toLocaleDateString('es-CO', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
    []
  );

  return (
    <div>
      <div className={styles['inicio-header']}>
        <div>
          <h1 className={styles['inicio-header-title']}>{saludo}, {usuario?.nombre?.split(' ')[0]} 👋</h1>
          <p className={styles['inicio-header-sub']}>{fecha}</p>
        </div>
        <div className={styles['inicio-header-actions']}>
          <button className="btn btn-sena btn-sm" onClick={() => nav('/administradores')}>Gestionar administradores</button>
        </div>
      </div>

      {salud && (
        <div className={`alert ${salud.nivel === 'ok' ? 'alert-success' : salud.nivel === 'alerta' ? 'alert-warn' : 'alert-danger'}`}
             role="status" style={{ marginBottom: 20, alignItems: 'center' }}>
          <Icon name="database" size={16} />
          <div style={{ flex: 1 }}>
            {salud.nivel === 'ok'
              ? <>Respaldos al día: último verificado <strong>{haceCuanto(salud.ultimo_verificado?.creado)}</strong>.</>
              : <strong>{salud.mensajes[0] || 'Revisa los respaldos.'}</strong>}
          </div>
          <button className="btn btn-outline btn-sm" onClick={() => nav('/respaldos')}>Ver respaldos</button>
        </div>
      )}

      <div className="card">
        <div className="card-body">
          <div className="empty-state">
            <div className="empty-icon"><Icon name="shield" size={22} /></div>
            <div className="empty-text">Gestión de administradores</div>
            <div className="empty-sub">Crea sedes con su administrador, edita sus cuentas y activa o desactiva el acceso.</div>
            <button className="btn btn-sena" onClick={() => nav('/administradores')}>Gestionar administradores</button>
          </div>
        </div>
      </div>
    </div>
  );
}
