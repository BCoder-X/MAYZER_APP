
import { useState, useEffect, useCallback } from 'react';
import { SkeletonTabla } from '../../components/common/Skeleton.jsx';
import { AdminUsuarioService, UbicacionService, CompaniaService } from '../../services';
import ConfirmDialog from '../../components/common/ConfirmDialog.jsx';
import { useToast } from '../../hooks/useToast.jsx';
import Paginador from '../../components/common/Paginador.jsx';
import s from './Administradores.module.css';
import { formatearFechaHora } from '../../utils/fecha.js';
import ResponsiveTable from '../../components/common/ResponsiveTable.jsx';
import Select from '../../components/common/Select.jsx';

const LIMITE = 25;
const RE_SOLO_LETRAS = /^[a-zA-ZÁÉÍÓÚÑÜáéíóúñü\s]+$/;
const RE_USUARIO     = /^[a-zA-Z0-9._-]{3,50}$/;
const RE_EMAIL       = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RE_TELEFONO    = /^[0-9+()\-\s]{7,20}$/;

// Alta conjunta de sede + administrador (solo SUPERVISOR). Cada sede tiene un único
// administrador, por eso no se elige una sede existente: se registra la sede nueva aquí.
const FORM_VACIO = {
  compania_id: '',
  pais_id: '', ciudad_id: '', sede_nombre: '', direccion: '', telefono: '', sede_email: '',
  nombre_completo: '', nombre_usuario: '', email: '', contrasena: '',
};

function ModalCrear({ onClose, onDone }) {
  const [form, setForm] = useState(FORM_VACIO);
  const [enviando, setEnviando] = useState(false);
  const [paises, setPaises] = useState([]);
  const [ciudades, setCiudades] = useState([]);
  const [companias, setCompanias] = useState([]);
  const toast = useToast();
  const cambiar = e => setForm(p => ({ ...p, [e.target.name]: e.target.value }));
  // País y ciudad salen de los listados: al cambiar el país se limpia la ciudad elegida.
  const cambiarPais = e => setForm(p => ({ ...p, pais_id: e.target.value, ciudad_id: '' }));

  useEffect(() => {
    let vivo = true;
    Promise.all([UbicacionService.listarPaises(), UbicacionService.listarCiudades()])
      .then(([p, c]) => {
        if (!vivo) return;
        setPaises(p.data);
        setCiudades(c.data);
        const colombia = p.data.find(x => x.nombre === 'Colombia');
        if (colombia) setForm(f => (f.pais_id ? f : { ...f, pais_id: String(colombia.id) }));
      })
      .catch(() => { if (vivo) toast('Error al cargar países y ciudades', 'danger'); });
    return () => { vivo = false; };
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps

  // Compañías con cupo para otra cuenta institucional (el backend vuelve a validarlo).
  useEffect(() => {
    let vivo = true;
    CompaniaService.listar().then(({ data }) => { if (vivo) setCompanias(data); }).catch(() => {});
    return () => { vivo = false; };
  }, []);
  const companiasConCupo = companias.filter(c => c.activo && c.cuentas_usadas < c.cuentas_contratadas);

  const ciudadesDelPais = ciudades.filter(c => String(c.pais_id) === form.pais_id);

  async function guardar(e) {
    e.preventDefault();
    const d = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, k === 'contrasena' ? v : v.trim()]));
    if (!d.pais_id || !d.ciudad_id) { toast('Selecciona el país y la ciudad de la sede', 'danger'); return; }
    if (!d.sede_nombre || !d.direccion) { toast('Nombre y dirección de la sede son obligatorios', 'danger'); return; }
    if (!RE_TELEFONO.test(d.telefono)) { toast('Teléfono de la sede inválido (7 a 20 dígitos)', 'danger'); return; }
    if (!RE_EMAIL.test(d.sede_email)) { toast('Correo de la sede inválido', 'danger'); return; }
    if (!d.nombre_completo || !RE_SOLO_LETRAS.test(d.nombre_completo)) { toast('El nombre del administrador es obligatorio y solo debe contener letras', 'danger'); return; }
    if (!RE_USUARIO.test(d.nombre_usuario)) { toast('El usuario debe tener 3-50 caracteres (letras, números, . _ -)', 'danger'); return; }
    if (!RE_EMAIL.test(d.email)) { toast('Correo del administrador inválido', 'danger'); return; }
    if (d.contrasena.length < 8) { toast('La contraseña debe tener al menos 8 caracteres', 'danger'); return; }
    setEnviando(true);
    try {
      await AdminUsuarioService.crear({
        ...(form.compania_id ? { compania_id: Number(form.compania_id) } : {}),
        nombre_completo: d.nombre_completo, nombre_usuario: d.nombre_usuario, email: d.email, contrasena: d.contrasena,
        sede: {
          ciudad_id: Number(d.ciudad_id), nombre: d.sede_nombre,
          direccion: d.direccion, telefono: d.telefono, email: d.sede_email,
        },
      });
      toast('Administrador y sede creados correctamente', 'sena');
      onDone();
    } catch (err) {
      toast(err.response?.data?.error || 'Error al crear el administrador y la sede', 'danger');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <form className="modal modal-lg" onSubmit={guardar}>
        <div className="modal-title">Nuevo administrador y sede</div>
        <div className="form-group">
          <label>Compañía a la que pertenece la cuenta</label>
          <Select name="compania_id" value={form.compania_id || ''} onChange={cambiar}>
            <option value="">Nueva compañía institucional (1 cuenta)</option>
            {companiasConCupo.map(c => (
              <option key={c.id} value={String(c.id)}>{c.nombre} · {c.plan_nombre} ({c.cuentas_usadas}/{c.cuentas_contratadas})</option>
            ))}
          </Select>
          <div className="text-muted">Cada sede es una cuenta institucional y siempre pertenece a una compañía. Los planes y gerentes se gestionan en «Compañías».</div>
        </div>
        <div className="form-group"><label><strong>Datos de la sede</strong></label></div>
        <div className="form-group">
          <label>País</label>
          <Select name="pais_id" value={form.pais_id} onChange={cambiarPais}>
            <option value="">Selecciona un país</option>
            {paises.map(p => <option key={p.id} value={String(p.id)}>{p.nombre}</option>)}
          </Select>
        </div>
        <div className="form-group">
          <label>Ciudad</label>
          <Select name="ciudad_id" value={form.ciudad_id} onChange={cambiar} disabled={!form.pais_id}>
            <option value="">{form.pais_id ? 'Selecciona una ciudad' : 'Primero selecciona un país'}</option>
            {ciudadesDelPais.map(c => <option key={c.id} value={String(c.id)}>{c.nombre} ({c.departamento})</option>)}
          </Select>
          {form.pais_id && ciudadesDelPais.length === 0 && (
            <div className="text-muted">Este país no tiene ciudades: un administrador debe agregarlas en «Países y ciudades».</div>
          )}
        </div>
        <div className="form-group">
          <label>Nombre de la sede</label>
          <input name="sede_nombre" value={form.sede_nombre} onChange={cambiar} />
        </div>
        <div className="form-group">
          <label>Dirección</label>
          <input name="direccion" value={form.direccion} onChange={cambiar} />
        </div>
        <div className="form-group">
          <label>Teléfono</label>
          <input name="telefono" value={form.telefono} onChange={cambiar} />
        </div>
        <div className="form-group">
          <label>Correo de la sede</label>
          <input type="email" name="sede_email" value={form.sede_email} onChange={cambiar} />
        </div>
        <div className="form-group"><label><strong>Datos del administrador</strong></label></div>
        <div className="form-group">
          <label>Nombre completo</label>
          <input name="nombre_completo" value={form.nombre_completo} onChange={cambiar} />
        </div>
        <div className="form-group">
          <label>Usuario</label>
          <input name="nombre_usuario" value={form.nombre_usuario} onChange={cambiar} autoComplete="off" />
        </div>
        <div className="form-group">
          <label>Correo</label>
          <input type="email" name="email" value={form.email} onChange={cambiar} />
        </div>
        <div className="form-group">
          <label>Contraseña</label>
          <input type="password" name="contrasena" value={form.contrasena} onChange={cambiar} placeholder="Mínimo 8 caracteres" autoComplete="new-password" />
        </div>
        <div className="modal-actions">
          <button type="submit" className="btn btn-sena" disabled={enviando}>
            {enviando ? 'Creando...' : 'Crear administrador y sede'}
          </button>
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancelar</button>
        </div>
      </form>
    </div>
  );
}

function ModalCompaniaCuenta({ admin, onClose, onDone }) {
  const [companias, setCompanias] = useState([]);
  const [destino, setDestino] = useState('');
  const [enviando, setEnviando] = useState(false);
  const toast = useToast();
  useEffect(() => {
    let vivo = true;
    CompaniaService.listar().then(({ data }) => { if (vivo) setCompanias(data); }).catch(() => toast('Error al cargar las compañías', 'danger'));
    return () => { vivo = false; };
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  const opciones = companias.filter(c => c.activo && c.id !== admin.compania_id && c.cuentas_usadas < c.cuentas_contratadas);

  async function guardar(e) {
    e.preventDefault();
    if (!destino) { toast('Selecciona la compañía de destino', 'danger'); return; }
    setEnviando(true);
    try {
      await CompaniaService.moverCuenta(admin.sede_id, Number(destino));
      toast('Cuenta vinculada a la nueva compañía', 'sena');
      onDone();
    } catch (err) {
      toast(err.response?.data?.error || 'No se pudo cambiar la compañía', 'danger');
    } finally { setEnviando(false); }
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <form className="modal" onSubmit={guardar}>
        <div className="modal-title">Compañía de la cuenta</div>
        <p className="text-muted">Cuenta institucional: <strong>{admin.sede_nombre}</strong> · actualmente en <strong>{admin.compania_nombre}</strong>.
          Al moverla, el gerente de la compañía anterior deja de verla y el de la nueva la ve.</p>
        <div className="form-group">
          <label htmlFor="mover-destino">Compañía de destino</label>
          <Select id="mover-destino" value={destino} onChange={e => setDestino(e.target.value)}>
            <option value="">Selecciona una compañía con cupo</option>
            {opciones.map(c => <option key={c.id} value={String(c.id)}>{c.nombre} · {c.plan_nombre} ({c.cuentas_usadas}/{c.cuentas_contratadas})</option>)}
          </Select>
        </div>
        <div className="modal-actions">
          <button type="submit" className="btn btn-sena" disabled={enviando}>{enviando ? 'Guardando…' : 'Mover cuenta'}</button>
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancelar</button>
        </div>
      </form>
    </div>
  );
}

function ModalNombre({ admin, onClose, onDone }) {
  const [nombre, setNombre]     = useState(admin.nombre_completo);
  const [enviando, setEnviando] = useState(false);
  const toast = useToast();

  async function guardar(e) {
    e.preventDefault();
    const valor = nombre.trim();
    if (!valor) {
      toast('El nombre del administrador es obligatorio', 'danger'); return;
    }
    if (!RE_SOLO_LETRAS.test(valor)) {
      toast('El nombre del administrador solo debe contener letras', 'danger'); return;
    }
    setEnviando(true);
    try {
      await AdminUsuarioService.editarNombre(admin.id, valor);
      toast('Nombre actualizado correctamente', 'sena');
      onDone();
    } catch (e) {
      toast(e.response?.data?.error || 'Error al actualizar el nombre', 'danger');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <form className="modal" onSubmit={guardar}>
        <div className="modal-title">Editar nombre de {admin.nombre_completo}</div>
        <div className="form-group">
          <label>Nombre completo</label>
          <input
            type="text"
            value={nombre}
            onChange={e => setNombre(e.target.value)}
            placeholder="Nombre completo del administrador"
            autoFocus
          />
        </div>
        <div className="modal-actions">
          <button type="submit" className="btn btn-sena" disabled={enviando}>
            {enviando ? 'Guardando...' : 'Guardar nombre'}
          </button>
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancelar</button>
        </div>
      </form>
    </div>
  );
}

function ModalPassword({ admin, onClose, onDone }) {
  const [contrasena, setContrasena]         = useState('');
  const [confirmacion, setConfirmacion]     = useState('');
  const [enviando, setEnviando]             = useState(false);
  const toast = useToast();

  async function guardar(e) {
    e.preventDefault();
    if (contrasena.trim().length < 8) {
      toast('La contraseña debe tener al menos 8 caracteres', 'danger'); return;
    }
    if (contrasena !== confirmacion) {
      toast('Las contraseñas no coinciden', 'danger'); return;
    }
    setEnviando(true);
    try {
      await AdminUsuarioService.cambiarPassword(admin.id, contrasena.trim());
      toast('Contraseña actualizada correctamente', 'sena');
      onDone();
    } catch (e) {
      toast(e.response?.data?.error || 'Error al cambiar la contraseña', 'danger');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <form className="modal" onSubmit={guardar}>
        <div className="modal-title">Cambiar contraseña de {admin.nombre_completo}</div>
        <div className="form-group">
          <label>Nueva contraseña</label>
          <input
            type="password"
            value={contrasena}
            onChange={e => setContrasena(e.target.value)}
            placeholder="Mínimo 8 caracteres"
            autoFocus
          />
        </div>
        <div className="form-group">
          <label>Confirmar contraseña</label>
          <input
            type="password"
            value={confirmacion}
            onChange={e => setConfirmacion(e.target.value)}
            placeholder="Repita la contraseña"
          />
        </div>
        <div className="modal-actions">
          <button type="submit" className="btn btn-sena" disabled={enviando}>
            {enviando ? 'Guardando...' : 'Guardar contraseña'}
          </button>
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancelar</button>
        </div>
      </form>
    </div>
  );
}

export default function Administradores() {
  const [admins, setAdmins]   = useState([]);
  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [modalPassword, setModalPassword] = useState(null);
  const [modalNombre, setModalNombre] = useState(null);
  const [modalCompania, setModalCompania] = useState(null);
  const [pagina, setPagina] = useState(1);
  const [modalCrear, setModalCrear] = useState(false);
  const toast = useToast();

  const cargar = useCallback(async () => {
    try {
      setCargando(true);
      const { data } = await AdminUsuarioService.listar();
      setAdmins(data);
    } catch {
      toast('Error al cargar administradores', 'danger');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { cargar(); }, [cargar]);

  function toggleEstado(admin) {
    const accion = admin.activo ? 'desactivar' : 'activar';
    setConfirmState({
      mensaje: `¿Deseas ${accion} la cuenta de ${admin.nombre_completo}?`,
      labelConfirmar: accion.charAt(0).toUpperCase() + accion.slice(1),
      variante: accion === 'desactivar' ? 'danger' : 'primary',
      onConfirm: async () => {
        setConfirmState(null);
        setProcesando(admin.id);
        try {
          await AdminUsuarioService.toggleEstado(admin.id, accion);
          toast(`Cuenta ${accion === 'activar' ? 'activada' : 'desactivada'} correctamente`, 'sena');
          cargar();
        } catch (e) {
          toast(e.response?.data?.error || 'Error al actualizar cuenta', 'danger');
        } finally {
          setProcesando(null);
        }
      },
    });
  }

  const fmt = formatearFechaHora;

  const totalPaginas  = Math.max(1, Math.ceil(admins.length / LIMITE));
  const adminsPagina  = admins.slice((pagina - 1) * LIMITE, pagina * LIMITE);

  return (
    <div className="page-inner">
      <div className="page-header">
        <div>
          <h2>Administradores</h2>
          <p className="text-muted">
            Gestión de cuentas de administrador de todas las sedes
          </p>
        </div>
        <div className="td-actions">
          <button className="btn btn-sena" onClick={() => setModalCrear(true)}>Crear nuevo administrador</button>
          <button className="btn btn-outline" onClick={cargar}>Actualizar</button>
        </div>
      </div>

      <div className={`card ${s.cardTable}`}>
        {cargando ? (
          <SkeletonTabla filas={4} columnas={5} etiqueta="Cargando..." />
        ) : admins.length === 0 ? (
          <div className={s.estadoVacio}>
            No se encontraron cuentas de administrador.
          </div>
        ) : (
          <ResponsiveTable mode="stack" minWidth={760}>
<table className="data-table">
            <thead>
              <tr>
                <th>Administrador</th>
                <th>Usuario</th>
                <th>Correo</th>
                <th>Sede</th>
                <th>Último login</th>
                <th>Estado</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {adminsPagina.map(a => (
                <tr key={a.id}>
                  <td>
                    <div className={s.adminNombre}>
                      <div className={`${s.adminAvatar} ${a.activo ? s.adminAvatarActivo : s.adminAvatarInactivo}`}>
                        {a.nombre_completo.charAt(0).toUpperCase()}
                      </div>
                      <span className={s.adminNombreTexto}>{a.nombre_completo}</span>
                    </div>
                  </td>
                  <td><code className={s.codigoUsuario}>{a.nombre_usuario}</code></td>
                  <td className={s.emailTexto}>{a.email}</td>
                  <td>
                    {a.sede_nombre}{a.ciudad_nombre ? ` · ${a.ciudad_nombre}` : ''}{a.pais ? `, ${a.pais}` : ''}
                    {a.compania_nombre && <div className="text-muted">Compañía: {a.compania_nombre}</div>}
                    {!a.sede_activa && <> <span className="badge badge-danger">Sede inactiva</span></>}
                    <div className="text-muted">{[a.sede_direccion, a.sede_telefono, a.sede_email].filter(Boolean).join(' · ')}</div>
                  </td>
                  <td className={s.fechaLogin}>{fmt(a.ultimo_login)}</td>
                  <td>
                    <span className={`badge badge-${a.activo ? 'success' : 'danger'}`}>
                      {a.activo ? 'Activa' : 'Inactiva'}
                    </span>
                  </td>
                  <td>
                    <div className="td-actions">
                      <button
                        className="btn btn-sm btn-outline"
                        onClick={() => setModalNombre(a)}
                      >
                        Editar nombre
                      </button>
                      <button
                        className="btn btn-sm btn-outline"
                        onClick={() => setModalCompania(a)}
                      >
                        Compañía
                      </button>
                      <button
                        className="btn btn-sm btn-outline"
                        onClick={() => setModalPassword(a)}
                      >
                        Cambiar contraseña
                      </button>
                      <button
                        className={`btn btn-sm ${a.activo ? 'btn-danger' : 'btn-sena'}`}
                        onClick={() => toggleEstado(a)}
                        disabled={procesando === a.id}
                      >
                        {procesando === a.id ? '...' : a.activo ? 'Desactivar' : 'Activar'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
</ResponsiveTable>
        )}
        <Paginador
          pagina={pagina}
          totalPaginas={totalPaginas}
          total={admins.length}
          limite={LIMITE}
          onChange={setPagina}
        />
      </div>

      <div className={`card ${s.notaInfo}`}>
        <p className={s.notaInfoTexto}>
          <strong>ℹ️ Nota:</strong> Como Supervisor creas cada sede junto con su administrador (uno por sede) y gestionas sus cuentas.
          {' '}Una cuenta desactivada no podrá iniciar sesión, sus sesiones activas se cierran y su sede deja de recibir solicitudes hasta reactivarla.
        </p>
      </div>
      <ConfirmDialog
        open={!!confirmState}
        mensaje={confirmState?.mensaje}
        labelConfirmar={confirmState?.labelConfirmar}
        variante={confirmState?.variante || 'danger'}
        onConfirm={confirmState?.onConfirm}
        onCancel={() => setConfirmState(null)}
      />
      {modalCrear && (
        <ModalCrear
          onClose={() => setModalCrear(false)}
          onDone={() => { setModalCrear(false); cargar(); }}
        />
      )}
      {modalPassword && (
        <ModalPassword
          admin={modalPassword}
          onClose={() => setModalPassword(null)}
          onDone={() => setModalPassword(null)}
        />
      )}
      {modalCompania && (
        <ModalCompaniaCuenta
          admin={modalCompania}
          onClose={() => setModalCompania(null)}
          onDone={() => { setModalCompania(null); cargar(); }}
        />
      )}
      {modalNombre && (
        <ModalNombre
          admin={modalNombre}
          onClose={() => setModalNombre(null)}
          onDone={() => { setModalNombre(null); cargar(); }}
        />
      )}
    </div>
  );
}
