import { useState } from 'react';
import { UbicacionService } from '../../services';
import { useToast } from '../../hooks/useToast.jsx';
import Select from '../common/Select.jsx';
import { errorNombreUbicacion } from '../../utils/ubicacion.js';

// El país se elige de una lista desplegable: una ciudad siempre pertenece a un país existente.
export default function ModalCiudad({ ciudad, paises, paisInicial = '', onClose, onDone }) {
  const [form, setForm] = useState({
    pais_id: ciudad ? String(ciudad.pais_id) : String(paisInicial || ''),
    nombre: ciudad?.nombre || '',
    departamento: ciudad?.departamento || '',
  });
  const [enviando, setEnviando] = useState(false);
  const toast = useToast();
  const cambiar = e => setForm(p => ({ ...p, [e.target.name]: e.target.value }));

  async function guardar(e) {
    e.preventDefault();
    if (!form.pais_id) { toast('Selecciona un país', 'danger'); return; }
    const fallo = errorNombreUbicacion(form.nombre, 'El nombre de la ciudad')
      || errorNombreUbicacion(form.departamento, 'El departamento o estado');
    if (fallo) { toast(fallo, 'danger'); return; }
    setEnviando(true);
    const datos = { pais_id: Number(form.pais_id), nombre: form.nombre.trim(), departamento: form.departamento.trim() };
    try {
      if (ciudad) await UbicacionService.editarCiudad(ciudad.id, datos);
      else        await UbicacionService.crearCiudad(datos);
      toast(ciudad ? 'Ciudad actualizada' : 'Ciudad creada correctamente', 'sena');
      onDone();
    } catch (err) {
      toast(err.response?.data?.error || 'Error al guardar la ciudad', 'danger');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <form className="modal" onSubmit={guardar}>
        <div className="modal-title">{ciudad ? 'Editar ciudad' : 'Agregar ciudad'}</div>
        <div className="form-group">
          <label>País <span className="required">*</span></label>
          <Select name="pais_id" value={form.pais_id} onChange={cambiar}>
            <option value="">Selecciona un país</option>
            {paises.map(p => <option key={p.id} value={String(p.id)}>{p.nombre}</option>)}
          </Select>
        </div>
        <div className="form-group">
          <label>Ciudad <span className="required">*</span></label>
          <input name="nombre" value={form.nombre} onChange={cambiar} placeholder="Ej: Palmira" maxLength={100} autoFocus={!!form.pais_id} />
        </div>
        <div className="form-group">
          <label>Departamento o estado <span className="required">*</span></label>
          <input name="departamento" value={form.departamento} onChange={cambiar} placeholder="Ej: Valle del Cauca" maxLength={100} />
        </div>
        <div className="modal-actions">
          <button type="submit" className="btn btn-primary" disabled={enviando}>
            {enviando ? 'Guardando...' : ciudad ? 'Guardar cambios' : 'Crear ciudad'}
          </button>
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancelar</button>
        </div>
      </form>
    </div>
  );
}
