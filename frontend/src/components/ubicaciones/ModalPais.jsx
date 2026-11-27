import { useState } from 'react';
import { UbicacionService } from '../../services';
import { useToast } from '../../hooks/useToast.jsx';
import { errorNombreUbicacion } from '../../utils/ubicacion.js';

export default function ModalPais({ pais, onClose, onDone }) {
  const [nombre, setNombre]     = useState(pais?.nombre || '');
  const [enviando, setEnviando] = useState(false);
  const toast = useToast();

  async function guardar(e) {
    e.preventDefault();
    const fallo = errorNombreUbicacion(nombre, 'El nombre del país');
    if (fallo) { toast(fallo, 'danger'); return; }
    setEnviando(true);
    try {
      if (pais) await UbicacionService.editarPais(pais.id, nombre.trim());
      else      await UbicacionService.crearPais(nombre.trim());
      toast(pais ? 'País actualizado' : 'País creado correctamente', 'sena');
      onDone();
    } catch (err) {
      toast(err.response?.data?.error || 'Error al guardar el país', 'danger');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <form className="modal" onSubmit={guardar}>
        <div className="modal-title">{pais ? 'Editar país' : 'Agregar país'}</div>
        <div className="form-group">
          <label>Nombre del país <span className="required">*</span></label>
          <input value={nombre} onChange={e => setNombre(e.target.value)} placeholder="Ej: Colombia" maxLength={100} autoFocus />
        </div>
        {pais && pais.total_ciudades > 0 && (
          <p className="text-muted">El nuevo nombre se aplicará también a sus {pais.total_ciudades} ciudad(es).</p>
        )}
        <div className="modal-actions">
          <button type="submit" className="btn btn-primary" disabled={enviando}>
            {enviando ? 'Guardando...' : pais ? 'Guardar cambios' : 'Crear país'}
          </button>
          <button type="button" className="btn btn-outline" onClick={onClose}>Cancelar</button>
        </div>
      </form>
    </div>
  );
}
