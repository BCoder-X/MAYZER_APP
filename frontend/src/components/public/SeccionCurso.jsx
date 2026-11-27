import s from './SeccionCurso.module.css';
import Select from '../common/Select.jsx';
export default function SeccionCurso({ cursoId, cursos, onChange, sinSede = false }) {
  const seleccionado = cursos.find(x => String(x.id) === String(cursoId));

  return (
    <div className="fp-card">
      <div className="fp-card-title">Curso solicitado para los aspirantes</div>
      <div className="fp-field">
        <label htmlFor="fp-curso">Seleccione el curso de formación <span className="req" aria-hidden="true">*</span></label>
        <Select id="fp-curso" aria-required="true" value={cursoId} onChange={e => onChange(e.target.value)} disabled={sinSede}>
          <option value="">{sinSede ? 'Primero seleccione la sede' : 'Seleccione el curso de formación...'}</option>
          {cursos.map(c => (
            <option key={c.id} value={c.id}>
              {c.nombre} ({c.intensidad_horaria}h)
            </option>
          ))}
        </Select>
      </div>
      {seleccionado?.descripcion && (
        <div className={s['curso-info-box']}>
          <strong>Descripción:</strong> {seleccionado.descripcion}
          {seleccionado.requerimientos_inscripcion && (
            <><br /><strong>Requisitos:</strong> {seleccionado.requerimientos_inscripcion}</>
          )}
        </div>
      )}
    </div>
  );
}
