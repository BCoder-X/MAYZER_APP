/**
 * pages/admin/InicioGerente.jsx
 * Responsabilidad : Supervisión empresarial (solo lectura) para el gerente de una compañía: cuentas
 *                   institucionales vinculadas, administradores, instructores y estado operativo.
 *                   No modifica nada: la operación de cada sede es del administrador de esa cuenta.
 *                   La compañía la determina el backend a partir de la sesión.
 */
import { useCallback, useEffect, useState } from 'react';
import { CompaniaService } from '../../services';
import { SkeletonPanel } from '../../components/common/Skeleton.jsx';
import ResponsiveTable from '../../components/common/ResponsiveTable.jsx';
import PerfilBadge from '../../components/common/PerfilBadge.jsx';
import Icon from '../../components/common/Icon.jsx';
import { formatearFechaHora } from '../../utils/fecha.js';
import s from './InicioGerente.module.css';

function DetalleCuenta({ sedeId, onClose }) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let vivo = true;
    CompaniaService.detalleCuenta(sedeId)
      .then(({ data }) => { if (vivo) setDatos(data); })
      .catch((e) => { if (vivo) setError(e.response?.data?.error || 'No se pudo cargar la cuenta'); });
    return () => { vivo = false; };
  }, [sedeId]);

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal modal-lg" role="dialog" aria-modal="true" aria-label="Detalle de la cuenta institucional">
        {error ? <div className="alert alert-danger">{error}</div> : !datos ? <SkeletonPanel tarjetas={2} /> : (
          <>
            <div className="modal-title">{datos.cuenta.nombre}</div>
            <p className="text-muted">{[datos.cuenta.ciudad_nombre, datos.cuenta.direccion, datos.cuenta.telefono].filter(Boolean).join(' · ')}</p>
            <h4 className={s.subtitulo}>Administrador institucional</h4>
            {datos.administradores.length === 0 ? <p className="text-muted">Sin administrador asignado.</p> : datos.administradores.map(a => (
              <div key={a.id} className={s.persona}>
                <strong>{a.nombre_completo}</strong>
                <span className="text-muted">{a.email} · último acceso {formatearFechaHora(a.ultimo_login) || 'sin registro'}</span>
                <span className={`badge badge-${a.activo ? 'success' : 'danger'}`}>{a.activo ? 'Activo' : 'Inactivo'}</span>
              </div>
            ))}
            <h4 className={s.subtitulo}>Instructores ({datos.instructores.length})</h4>
            {datos.instructores.length === 0 ? <p className="text-muted">Aún no hay instructores en esta cuenta.</p> : datos.instructores.map(i => (
              <div key={i.id} className={s.persona}>
                <strong>{i.nombre_completo}</strong>
                <span className="text-muted">{i.email}{i.especialidad ? ` · ${i.especialidad}` : ''}</span>
                <span className={`badge badge-${i.activo ? 'success' : 'danger'}`}>{i.activo ? 'Activo' : 'Inactivo'}</span>
              </div>
            ))}
            <div className="modal-actions"><button type="button" className="btn btn-outline" onClick={onClose}>Cerrar</button></div>
          </>
        )}
      </div>
    </div>
  );
}

export default function InicioGerente() {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [detalle, setDetalle] = useState(null);

  const cargar = useCallback(async () => {
    setError('');
    try { setDatos((await CompaniaService.miCompania()).data); }
    catch (e) { setError(e.response?.data?.error || 'No se pudo cargar la supervisión empresarial'); }
  }, []);
  useEffect(() => { cargar(); }, [cargar]);

  if (error) {
    return (
      <div className="page-inner">
        <div className="alert alert-danger">{error}</div>
        <button className="btn btn-outline" onClick={cargar}>Reintentar</button>
      </div>
    );
  }
  if (!datos) return <div className="page-inner"><SkeletonPanel etiqueta="Cargando supervisión…" tarjetas={4} /></div>;

  const { compania, consolidado, cuentas } = datos;
  const tarjetas = [
    { etiqueta: 'Cuentas institucionales', valor: `${consolidado.cuentas_usadas}/${compania.cuentas_contratadas}`, sub: `${consolidado.cuentas_activas} activas · plan ${compania.plan_nombre}`, icono: 'building', color: 'var(--brand)' },
    { etiqueta: 'Instructores', valor: consolidado.instructores, sub: 'En todas las cuentas', icono: 'users', color: 'var(--blue)' },
    { etiqueta: 'Cursos activos', valor: consolidado.cursos_activos, sub: 'En todas las cuentas', icono: 'book', color: 'var(--green)' },
    { etiqueta: 'Grupos vigentes', valor: consolidado.grupos_vigentes, sub: `${consolidado.solicitudes_pendientes} solicitud(es) pendiente(s)`, icono: 'calendar', color: 'var(--purple, #7c3aed)' },
  ];

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h2>{compania.nombre}</h2>
          <p className="text-muted">Supervisión empresarial · consulta de sus cuentas institucionales</p>
        </div>
        <div className={s.cabeceraMeta}>
          <PerfilBadge tipo={compania.tipo} />
          {!compania.activo && <span className="badge badge-danger">Compañía inactiva</span>}
          <button className="btn btn-outline" onClick={cargar}>Actualizar</button>
        </div>
      </div>

      <div className={s.aviso} role="note">
        <Icon name="shield" size={16} />
        <span>Vista de solo lectura. Cada cuenta institucional es administrada de forma independiente por su administrador; desde aquí no se modifican sus datos.</span>
      </div>

      <div className={s.grid}>
        {tarjetas.map(t => (
          <div key={t.etiqueta} className="stat-card">
            <div className="stat-accent" style={{ background: t.color }} />
            <div className="stat-label">{t.etiqueta}</div>
            <div className="stat-value">{t.valor}</div>
            <div className="stat-sub">{t.sub}</div>
          </div>
        ))}
      </div>

      <div className="card">
        <h3 className={s.tituloTabla}>Cuentas institucionales</h3>
        {cuentas.length === 0 ? (
          <p className={`text-muted ${s.vacioCuentas}`}>Tu compañía todavía no tiene cuentas institucionales vinculadas. Contacta a MAYZER para activarlas.</p>
        ) : (
          <ResponsiveTable mode="stack" minWidth={820}>
            <table className="data-table">
              <thead>
                <tr><th>Cuenta</th><th>Administrador</th><th>Instructores</th><th>Cursos activos</th><th>Grupos vigentes</th><th>Estado</th><th>Detalle</th></tr>
              </thead>
              <tbody>
                {cuentas.map(c => (
                  <tr key={c.id}>
                    <td><strong>{c.nombre}</strong><div className="text-muted">{c.ciudad_nombre}</div></td>
                    <td>{c.administrador_nombre || <span className="text-muted">Sin administrador</span>}
                      {c.administrador_nombre && !c.administrador_activo && <> <span className="badge badge-danger">Inactivo</span></>}</td>
                    <td>{c.instructores}</td>
                    <td>{c.cursos_activos}</td>
                    <td>{c.grupos_vigentes}</td>
                    <td><span className={`badge badge-${c.activo ? 'success' : 'danger'}`}>{c.activo ? 'Operativa' : 'Inactiva'}</span></td>
                    <td><button className="btn btn-outline btn-sm" onClick={() => setDetalle(c.id)}>Ver</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ResponsiveTable>
        )}
      </div>
      {detalle && <DetalleCuenta sedeId={detalle} onClose={() => setDetalle(null)} />}
    </div>
  );
}
