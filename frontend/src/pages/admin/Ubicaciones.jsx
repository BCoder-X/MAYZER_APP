import { useState, useEffect, useCallback } from 'react';
import { SkeletonTabla } from '../../components/common/Skeleton.jsx';
import { UbicacionService } from '../../services';
import { useToast } from '../../hooks/useToast.jsx';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import ResponsiveTable from '../../components/common/ResponsiveTable.jsx';
import Select from '../../components/common/Select.jsx';
import ModalPais from '../../components/ubicaciones/ModalPais.jsx';
import ModalCiudad from '../../components/ubicaciones/ModalCiudad.jsx';
import s from './Ubicaciones.module.css';

// Gestión de los listados de países y ciudades (SUPERVISOR). Alimentan los desplegables de país y
// ciudad (p. ej. al crear un administrador y su sede). Cada ciudad pertenece a un país.
export default function Ubicaciones() {
  const [paises, setPaises]     = useState([]);
  const [ciudades, setCiudades] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [filtroPais, setFiltroPais] = useState('');
  const [modal, setModal]       = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const toast = useToast();

  const cargar = useCallback(async () => {
    try {
      setCargando(true);
      const [p, c] = await Promise.all([UbicacionService.listarPaises(), UbicacionService.listarCiudades()]);
      setPaises(p.data);
      setCiudades(c.data);
    } catch (e) {
      if (e?.response?.status !== 401) toast('Error al cargar países y ciudades', 'danger');
    } finally {
      setCargando(false);
    }
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { cargar(); }, [cargar]);

  const cerrarYRecargar = () => { setModal(null); cargar(); };

  function pedirEliminar({ mensaje, accion }) {
    setConfirmState({
      mensaje, labelConfirmar: 'Eliminar', variante: 'danger',
      onConfirm: async () => {
        setConfirmState(null);
        try {
          await accion();
          toast('Eliminado correctamente', 'sena');
          cargar();
        } catch (e) {
          toast(e.response?.data?.error || 'No se pudo eliminar', 'danger');
        }
      },
    });
  }

  const eliminarPais = (p) => pedirEliminar({
    mensaje: `¿Eliminar el país «${p.nombre}»?`,
    accion: () => UbicacionService.eliminarPais(p.id),
  });
  const eliminarCiudad = (c) => pedirEliminar({
    mensaje: `¿Eliminar la ciudad «${c.nombre}»?`,
    accion: () => UbicacionService.eliminarCiudad(c.id),
  });

  const ciudadesVisibles = filtroPais ? ciudades.filter(c => String(c.pais_id) === filtroPais) : ciudades;

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h2>Países y ciudades</h2>
          <p className="text-muted">Listados que se ofrecen en los desplegables de país y ciudad</p>
        </div>
        <div className="td-actions">
          <button className="btn btn-outline" onClick={cargar}>Actualizar</button>
        </div>
      </div>

      <div className={`card ${s.cardTable}`}>
        <div className={s.cabecera}>
          <h3 className={s.titulo}>Países</h3>
          <div className={s.acciones}>
            <button className="btn btn-primary" onClick={() => setModal({ tipo: 'pais' })}>Agregar país</button>
          </div>
        </div>
        {cargando ? (
          <SkeletonTabla filas={4} columnas={3} etiqueta="Cargando..." />
        ) : paises.length === 0 ? (
          <div className={s.estadoVacio}>No hay países registrados.</div>
        ) : (
          <ResponsiveTable mode="stack" minWidth={420}>
            <table className="data-table">
              <thead>
                <tr><th>País</th><th>Ciudades</th><th>Acciones</th></tr>
              </thead>
              <tbody>
                {paises.map(p => (
                  <tr key={p.id}>
                    <td><strong>{p.nombre}</strong></td>
                    <td>{p.total_ciudades}</td>
                    <td>
                      <div className="td-actions">
                        <button className="btn btn-sm btn-outline" onClick={() => setModal({ tipo: 'pais', pais: p })}>Editar</button>
                        <button
                          className="btn btn-sm btn-danger"
                          onClick={() => eliminarPais(p)}
                          disabled={p.total_ciudades > 0}
                          title={p.total_ciudades > 0 ? 'Tiene ciudades: elimínalas primero' : 'Eliminar país'}
                        >
                          Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ResponsiveTable>
        )}
      </div>

      <div className={`card ${s.cardTable}`}>
        <div className={s.cabecera}>
          <h3 className={s.titulo}>Ciudades</h3>
          <div className={s.acciones}>
            <Select
              className={s.filtro}
              value={filtroPais}
              onChange={e => setFiltroPais(e.target.value)}
              aria-label="Filtrar ciudades por país"
            >
              <option value="">Todos los países</option>
              {paises.map(p => <option key={p.id} value={String(p.id)}>{p.nombre}</option>)}
            </Select>
            <button
              className="btn btn-primary"
              onClick={() => setModal({ tipo: 'ciudad' })}
              disabled={paises.length === 0}
              title={paises.length === 0 ? 'Primero agrega un país' : undefined}
            >
              Agregar ciudad
            </button>
          </div>
        </div>
        {cargando ? (
          <SkeletonTabla filas={4} columnas={3} etiqueta="Cargando..." />
        ) : ciudadesVisibles.length === 0 ? (
          <div className={s.estadoVacio}>No hay ciudades{filtroPais ? ' para este país' : ' registradas'}.</div>
        ) : (
          <ResponsiveTable mode="stack" minWidth={640}>
            <table className="data-table">
              <thead>
                <tr><th>Ciudad</th><th>Departamento o estado</th><th>País</th><th>Estado</th><th>Acciones</th></tr>
              </thead>
              <tbody>
                {ciudadesVisibles.map(c => (
                  <tr key={c.id}>
                    <td><strong>{c.nombre}</strong></td>
                    <td>{c.departamento}</td>
                    <td>{c.pais}</td>
                    <td>
                      {c.en_uso
                        ? <span className="badge badge-success">En uso</span>
                        : <span className="badge badge-default">Sin uso</span>}
                    </td>
                    <td>
                      <div className="td-actions">
                        <button className="btn btn-sm btn-outline" onClick={() => setModal({ tipo: 'ciudad', ciudad: c })}>Editar</button>
                        <button
                          className="btn btn-sm btn-danger"
                          onClick={() => eliminarCiudad(c)}
                          disabled={!!c.en_uso}
                          title={c.en_uso ? 'En uso por sedes o empresas: no se puede eliminar' : 'Eliminar ciudad'}
                        >
                          Eliminar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ResponsiveTable>
        )}
      </div>

      {modal?.tipo === 'pais' && (
        <ModalPais pais={modal.pais} onClose={() => setModal(null)} onDone={cerrarYRecargar} />
      )}
      {modal?.tipo === 'ciudad' && (
        <ModalCiudad ciudad={modal.ciudad} paises={paises} paisInicial={filtroPais} onClose={() => setModal(null)} onDone={cerrarYRecargar} />
      )}

      <ConfirmDialog
        open={!!confirmState}
        mensaje={confirmState?.mensaje}
        labelConfirmar={confirmState?.labelConfirmar}
        variante={confirmState?.variante || 'danger'}
        onConfirm={confirmState?.onConfirm}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
}
