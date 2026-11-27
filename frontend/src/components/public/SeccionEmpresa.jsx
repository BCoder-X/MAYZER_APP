import { onChangeTelefono, onChangeNit, soloLetras, soloDigitos } from '../../utils/validaciones.js';

import Select from '../common/Select.jsx';
export default function SeccionEmpresa({ tipoEntidad, empresa, ciudades, onChange }) {
  const esPersona   = tipoEntidad === 'persona';
  const esGrupoSENA = tipoEntidad === 'grupo SENA';

  const labelNombre = esGrupoSENA ? 'Nombre del grupo' : 'Nombre de la empresa';
  const labelNit    = esGrupoSENA ? 'Número de ficha' : 'NIT';
  const phNombre    = esGrupoSENA ? 'Ej. Grupo Mantenimiento Industrial' : 'Ej. Maizer S.A.S.';
  const phNit       = esGrupoSENA ? 'Ej. 2887654' : 'Ej. 9001234567';

  // Para "persona" el solicitante ES el aspirante: nombre, documento, correo
  // y teléfono se capturan una sola vez en el formulario del aspirante
  // (paso siguiente), evitando pedir los mismos datos dos veces.
  return (
    <div className="fp-card">
      <div className="fp-card-title">
        Información de {esPersona ? 'contacto' : esGrupoSENA ? 'el grupo SENA' : 'la Empresa'}
      </div>
      {esPersona && (
        <p className="fp-field-hint" style={{ marginTop: '-4px', marginBottom: '12px' }}>
          Sus datos personales (nombre, documento, correo y teléfono) se
          diligencian en el siguiente paso, como aspirante.
        </p>
      )}
      <div className="fp-grid">
        {!esPersona && (
          <>
            <div className="fp-field">
              <label htmlFor="fp-emp-nombre">{labelNombre} <span className="req" aria-hidden="true">*</span></label>
              <input id="fp-emp-nombre" aria-required="true"
                value={empresa.nombre}
                onChange={e => onChange('nombre', e.target.value)}
                placeholder={phNombre}
              />
            </div>
            <div className="fp-field">
              <label htmlFor="fp-emp-nombre_contacto">Nombre del solicitante <span className="req" aria-hidden="true">*</span></label>
              <input id="fp-emp-nombre_contacto" aria-required="true"
                value={empresa.nombre_contacto}
                onChange={e => onChange('nombre_contacto', soloLetras(e.target.value))}
                placeholder="Ej. Laura Gómez"
              />
            </div>
            <div className="fp-field">
              <label htmlFor="fp-emp-nit">{labelNit} <span className="req" aria-hidden="true">*</span></label>
              <input id="fp-emp-nit" aria-required="true"
                value={empresa.nit}
                onChange={e => onChange('nit', onChangeNit(e))}
                placeholder={phNit}
                inputMode="numeric"
                maxLength={16}
              />
            </div>
            <div className="fp-field">
              <label htmlFor="fp-emp-cupos">Cupos requeridos</label>
              <input id="fp-emp-cupos"
                type="text"
                inputMode="numeric"
                value={empresa.cupos || ''}
                onChange={e => {
                  let digitos = soloDigitos(e.target.value);
                  if (digitos && parseInt(digitos, 10) > 10) digitos = '10';
                  onChange('cupos', digitos);
                }}
                placeholder="Ej. 10"
                maxLength={2}
              />
              <span className="fp-field-hint">
                Ingrese solo números (mínimo 10 para iniciar el curso) · máximo 10 cupos por solicitud.
              </span>
            </div>
            <div className="fp-field">
              <label htmlFor="fp-emp-email">Correo electrónico del solicitante <span className="req" aria-hidden="true">*</span></label>
              <input id="fp-emp-email" aria-required="true"
                type="email"
                value={empresa.email}
                onChange={e => onChange('email', e.target.value)}
                placeholder="correo@empresa.com.co"
              />
            </div>
            <div className="fp-field">
              <label htmlFor="fp-emp-telefono">Número de celular o número telefónico <span className="req" aria-hidden="true">*</span></label>
              <input id="fp-emp-telefono" aria-required="true"
                value={empresa.telefono}
                onChange={e => onChange('telefono', onChangeTelefono(e))}
                placeholder="Ej. 3001234567"
                inputMode="numeric"
                maxLength={10}
              />
            </div>
          </>
        )}
        {!esPersona && (
          <div className="fp-field fp-grid-full">
            <label htmlFor="fp-emp-direccion">Dirección de la empresa</label>
            <input id="fp-emp-direccion"
              value={empresa.direccion}
              onChange={e => onChange('direccion', e.target.value)}
              placeholder="Ej. Calle 100 # 15-20, Bogotá"
            />
          </div>
        )}
        <div className="fp-field">
          <label htmlFor="fp-emp-ciudad_id">Ciudad <span className="req" aria-hidden="true">*</span></label>
          <Select id="fp-emp-ciudad_id" aria-required="true" value={empresa.ciudad_id} onChange={e => onChange('ciudad_id', e.target.value)}>
            <option value="">— Seleccione ciudad —</option>
            {ciudades.map(c => (
              <option key={c.id} value={c.id}>{c.nombre} ({c.departamento})</option>
            ))}
          </Select>
        </div>
        {!esPersona && (
          <div className="fp-field">
            <label htmlFor="fp-emp-cargo_contacto">Cargo del solicitante</label>
            <input id="fp-emp-cargo_contacto"
              value={empresa.cargo_contacto}
              onChange={e => onChange('cargo_contacto', e.target.value)}
              placeholder="Ej. Coordinador HSEQ"
            />
          </div>
        )}
      </div>
    </div>
  );
}
