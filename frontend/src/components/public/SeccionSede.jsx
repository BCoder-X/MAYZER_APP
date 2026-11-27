import Select from '../common/Select.jsx';
// Ciudad → Sede donde se solicita la formación. La sede determina los cursos
// disponibles y qué equipo administrativo recibe la solicitud.
// `fase` permite mostrar solo la selección de ciudad ('ciudad') o solo la de sede ('sede');
// sin `fase` se muestran ambas (comportamiento original).
export default function SeccionSede({ ciudades, ciudadId, onCiudad, sedes, sedeId, onSede, fase }) {
  return (
    <div className="fp-card">
      <div className="fp-card-title">Sede donde se realizará la formación</div>
      {fase !== 'sede' && (
        <div className="fp-field">
          <label htmlFor="fp-sede-ciudad">Ciudad <span className="req" aria-hidden="true">*</span></label>
          <Select id="fp-sede-ciudad" aria-required="true" nativoMovil value={ciudadId} onChange={e => onCiudad(e.target.value)}>
            <option value="">Seleccione la ciudad...</option>
            {ciudades.map(c => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </Select>
        </div>
      )}
      {fase !== 'ciudad' && (
        <div className="fp-field">
          <label htmlFor="fp-sede-sede">Sede <span className="req" aria-hidden="true">*</span></label>
          <Select id="fp-sede-sede" aria-required="true" nativoMovil value={sedeId} onChange={e => onSede(e.target.value)} disabled={!ciudadId}>
            <option value="">{ciudadId ? 'Seleccione la sede...' : 'Primero seleccione la ciudad'}</option>
            {sedes.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}
          </Select>
        </div>
      )}
    </div>
  );
}
