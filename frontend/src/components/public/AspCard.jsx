import { useState, useRef, useEffect } from 'react';
import Icon from '../common/Icon.jsx';
import {
  TIPOS_DOC, TIPOS_SANGRE, NIVELES_ACADEMICOS,
  SECTORES, PAISES, PAIS_DEFAULT,
} from '../../constants/index.js';
import { onChangeTelefono, FECHA_NACIMIENTO_LIMITES } from '../../utils/validaciones.js';
import { enfocarCuandoExista } from '../../utils/foco.js';
import s from './AspCard.module.css';

import Select from '../common/Select.jsx';
const GENEROS   = ['Masculino', 'Femenino', 'No binario', 'Prefiero no decir'];
const ESTADOS_C = ['Soltero/a', 'Casado/a', 'Unión libre', 'Divorciado/a', 'Viudo/a'];

// `foco` = { id, n }: petición del formulario de llevar el foco a un campo de ESTA tarjeta (por ejemplo, el
// primero con error al enviar). Si la tarjeta está plegada se despliega antes de enfocar.
export default function AspCard({ asp, idx, onChange, onRemove, canRemove, pdfFile, onPdf, foco, errorId }) {
  const [open, setOpen] = useState(idx === 0);
  const fileRef = useRef();
  const subirRef = useRef();
  const cuerpoId = `fp-asp-body-${idx}`;

  useEffect(() => {
    if (!foco) return undefined;
    setOpen(true);
    // El cuerpo desplegado puede tardar unos fotogramas en estar en el DOM: se reintenta hasta que exista.
    return enfocarCuandoExista(foco.id, { errorId });
  }, [foco]);   // eslint-disable-line react-hooks/exhaustive-deps

  const ch = (sec, field, val) => {
    if (sec === 'base') onChange(idx, field, val);
    else onChange(idx, `${sec}.${field}`, val);
  };

  const v  = f => asp[f]            ?? '';
  const vm = f => asp.medico?.[f]   ?? '';
  const vc = f => asp.contacto?.[f] ?? '';
  const vl = f => asp.laboral?.[f]  ?? '';

  const nombreCompleto = [asp.nombre1, asp.nombre2, asp.apellido1, asp.apellido2]
    .filter(Boolean).join(' ') || `Aspirante ${idx + 1}`;

  return (
    <div className="fp-asp-card">
      <div
        className={`fp-asp-header${open ? ' open' : ''}`}
        onClick={() => setOpen(o => !o)}
      >
        {/* El botón recibe foco y responde a Enter/Espacio; su clic burbujea al encabezado, que alterna una sola vez. */}
        <button
          type="button"
          id={`fp-asp-toggle-${idx}`}
          className="fp-asp-toggle"
          aria-expanded={open}
          aria-controls={cuerpoId}
        >
          <span className="fp-asp-num" aria-hidden="true">{idx + 1}</span>
          <span className="fp-asp-info">
            <span className="fp-asp-name">{nombreCompleto}</span>
            {asp.tipo_documento && asp.numero_documento && (
              <span className="fp-asp-doc">{asp.tipo_documento}: {asp.numero_documento}</span>
            )}
          </span>
        </button>
        {canRemove && (
          <button
            type="button"
            className={s['btn-eliminar']}
            onClick={e => { e.stopPropagation(); onRemove(idx); }}
            title="Quitar aspirante"
            aria-label={`Quitar aspirante ${idx + 1}`}
          ><Icon name="trash" size={15} /></button>
        )}
        <span className="fp-asp-chevron" aria-hidden="true">▼</span>
      </div>

      {open && (
        <div className="fp-asp-body" id={cuerpoId} role="group" aria-label={`Datos del aspirante ${idx + 1}`}>

          <div className="fp-grid">
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-tipo_documento`}>Tipo de documento</label>
              <Select id={`fp-asp-${idx}-tipo_documento`} value={v('tipo_documento')} onChange={e => ch('base', 'tipo_documento', e.target.value)}>
                {TIPOS_DOC.map(t => <option key={t} value={t}>{t}</option>)}
              </Select>
            </div>
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-numero_documento`}>Número de documento <span className="req" aria-hidden="true">*</span></label>
              <input id={`fp-asp-${idx}-numero_documento`} aria-required="true" value={v('numero_documento')} onChange={e => ch('base', 'numero_documento', e.target.value)}
                placeholder="Ingrese el Número de documento del aspirante" />
            </div>
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-nombre1`}>Primer nombre <span className="req" aria-hidden="true">*</span></label>
              <input id={`fp-asp-${idx}-nombre1`} aria-required="true" value={v('nombre1')} onChange={e => ch('base', 'nombre1', e.target.value)}
                placeholder="Primer nombre del aspirante" />
            </div>
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-nombre2`}>Segundo nombre</label>
              <input id={`fp-asp-${idx}-nombre2`} value={v('nombre2')} onChange={e => ch('base', 'nombre2', e.target.value)}
                placeholder="Segundo nombre del aspirante" />
            </div>
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-apellido1`}>Primer apellido <span className="req" aria-hidden="true">*</span></label>
              <input id={`fp-asp-${idx}-apellido1`} aria-required="true" value={v('apellido1')} onChange={e => ch('base', 'apellido1', e.target.value)}
                placeholder="Primer apellido del aspirante" />
            </div>
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-apellido2`}>Segundo apellido</label>
              <input id={`fp-asp-${idx}-apellido2`} value={v('apellido2')} onChange={e => ch('base', 'apellido2', e.target.value)}
                placeholder="Segundo apellido del aspirante" />
            </div>
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-genero`}>Género</label>
              <Select id={`fp-asp-${idx}-genero`} value={v('genero') || ''} onChange={e => ch('base', 'genero', e.target.value)}>
                <option value="">Genero</option>
                {GENEROS.map(g => <option key={g} value={g}>{g}</option>)}
              </Select>
            </div>
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-laboral-nivel_academico`}>Nivel educativo <span className="req" aria-hidden="true">*</span></label>
              <Select id={`fp-asp-${idx}-laboral-nivel_academico`} aria-required="true" value={vl('nivel_academico')} onChange={e => ch('laboral', 'nivel_academico', e.target.value)}>
                <option value="">Elija el nivel educativo del aspirante</option>
                {NIVELES_ACADEMICOS.map(n => <option key={n} value={n}>{n}</option>)}
              </Select>
            </div>
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-pais_nacimiento`}>País de nacimiento</label>
              <Select id={`fp-asp-${idx}-pais_nacimiento`} value={v('pais_nacimiento') || PAIS_DEFAULT} onChange={e => ch('base', 'pais_nacimiento', e.target.value)}>
                {PAISES.map(p => <option key={p} value={p}>{p}</option>)}
              </Select>
            </div>
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-fecha_nacimiento`}>Fecha de nacimiento <span className="req" aria-hidden="true">*</span></label>
              <input id={`fp-asp-${idx}-fecha_nacimiento`} aria-required="true" type="date" value={v('fecha_nacimiento')}
                min={FECHA_NACIMIENTO_LIMITES.min} max={FECHA_NACIMIENTO_LIMITES.max}
                onChange={e => ch('base', 'fecha_nacimiento', e.target.value)} />
              <div className="fp-field-hint">Debe ser mayor de edad y nacido a partir de 1990</div>
            </div>
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-laboral-sector`}>Sector</label>
              <Select id={`fp-asp-${idx}-laboral-sector`} value={vl('sector')} onChange={e => ch('laboral', 'sector', e.target.value)}>
                <option value="">Sector</option>
                {SECTORES.map(s => <option key={s} value={s}>{s}</option>)}
              </Select>
            </div>
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-laboral-area_trabajo`}>Área de trabajo</label>
              <input id={`fp-asp-${idx}-laboral-area_trabajo`} value={vl('area_trabajo')} onChange={e => ch('laboral', 'area_trabajo', e.target.value)}
                placeholder="Area de trabajo del aspirante" />
            </div>
            <div className="fp-field fp-grid-full">
              <label htmlFor={`fp-asp-${idx}-laboral-cargo`}>Cargo del aspirante</label>
              <input id={`fp-asp-${idx}-laboral-cargo`} value={vl('cargo')} onChange={e => ch('laboral', 'cargo', e.target.value)}
                placeholder="Cargo del aspirante" />
              <div className="fp-field-hint">
                Ejemplos: SISOMA, Salud Ocupacional, administrativo, operativo, mantenimiento etc.
              </div>
            </div>
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-telefono`}>Número de teléfono <span className="req" aria-hidden="true">*</span></label>
              <input id={`fp-asp-${idx}-telefono`} aria-required="true" value={v('telefono')} onChange={e => ch('base', 'telefono', onChangeTelefono(e))}
                placeholder="Número de teléfono del aspirante" inputMode="numeric" maxLength={10} />
            </div>
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-email`}>Correo electrónico <span className="req" aria-hidden="true">*</span></label>
              <input id={`fp-asp-${idx}-email`} aria-required="true" type="email" value={v('email')} onChange={e => ch('base', 'email', e.target.value)}
                placeholder="Correo electrónico del aspirante" />
            </div>
          </div>

          <div className="fp-section-label">Información de salud</div>
          <div className="fp-grid">
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-estado_civil`}>Estado civil</label>
              <Select id={`fp-asp-${idx}-estado_civil`} value={v('estado_civil') || ''} onChange={e => ch('base', 'estado_civil', e.target.value)}>
                <option value="">Estado civil</option>
                {ESTADOS_C.map(s => <option key={s} value={s}>{s}</option>)}
              </Select>
            </div>
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-medico-tipo_sangre`}>Tipo de sangre y RH</label>
              <Select id={`fp-asp-${idx}-medico-tipo_sangre`} value={vm('tipo_sangre')} onChange={e => ch('medico', 'tipo_sangre', e.target.value)}>
                <option value="">Tipo de sangre y RH</option>
                {TIPOS_SANGRE.map(t => <option key={t} value={t}>{t}</option>)}
              </Select>
            </div>
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-medico-antecedentes`}>Alergias</label>
              <input id={`fp-asp-${idx}-medico-antecedentes`} value={vm('antecedentes')} onChange={e => ch('medico', 'antecedentes', e.target.value)}
                placeholder="Alergias" />
            </div>
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-medico-medicamentos`}>Consumo medicamentos</label>
              <input id={`fp-asp-${idx}-medico-medicamentos`} value={vm('medicamentos')} onChange={e => ch('medico', 'medicamentos', e.target.value)}
                placeholder="Consumo medicamentos" />
            </div>
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-lesiones`}>Lesiones recientes</label>
              <input id={`fp-asp-${idx}-lesiones`} value={v('lesiones') || ''} onChange={e => ch('base', 'lesiones', e.target.value)}
                placeholder="Lesiones recientes" />
            </div>
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-enfermedad`}>Enfermedad actual</label>
              <input id={`fp-asp-${idx}-enfermedad`} value={v('enfermedad') || ''} onChange={e => ch('base', 'enfermedad', e.target.value)}
                placeholder="Enfermedad actual" />
            </div>
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-medico-eps`}>EPS</label>
              <input id={`fp-asp-${idx}-medico-eps`} value={vm('eps')} onChange={e => ch('medico', 'eps', e.target.value)} placeholder="EPS" />
            </div>
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-medico-arl`}>ARL</label>
              <input id={`fp-asp-${idx}-medico-arl`} value={vm('arl')} onChange={e => ch('medico', 'arl', e.target.value)} placeholder="ARL" />
            </div>
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-pension`}>Pensión</label>
              <input id={`fp-asp-${idx}-pension`} value={v('pension') || ''} onChange={e => ch('base', 'pension', e.target.value)} placeholder="Pensión" />
            </div>
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-regimen`}>Régimen especial</label>
              <input id={`fp-asp-${idx}-regimen`} value={v('regimen') || ''} onChange={e => ch('base', 'regimen', e.target.value)} placeholder="Régimen especial" />
            </div>
          </div>

          <div className="fp-section-label">En caso de emergencia avisar a:</div>
          <div className="fp-grid">
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-contacto-nombre`}>Nombre y apellidos del contacto <span className="req" aria-hidden="true">*</span></label>
              <input id={`fp-asp-${idx}-contacto-nombre`} aria-required="true" value={vc('nombre')} onChange={e => ch('contacto', 'nombre', e.target.value)}
                placeholder="Nombre y apellidos del contacto" />
            </div>
            <div className="fp-field">
              <label htmlFor={`fp-asp-${idx}-contacto-telefono`}>Teléfono del contacto <span className="req" aria-hidden="true">*</span></label>
              <input id={`fp-asp-${idx}-contacto-telefono`} aria-required="true" value={vc('telefono')} onChange={e => ch('contacto', 'telefono', onChangeTelefono(e))}
                placeholder="Teléfono del contacto" inputMode="numeric" maxLength={10} />
            </div>
          </div>

          <div className="fp-section-label">Documento de identidad</div>
          <div className={`fp-pdf-zone${pdfFile ? ' active' : ''}`}>
            <div className="fp-pdf-icon"><Icon name={pdfFile ? 'check-circle' : 'file-text'} size={22} /></div>
            <div className="fp-pdf-info">
              <div className="fp-pdf-label">
                Documento de identidad PDF <span className={s['required-mark']} aria-hidden="true">*</span>
              </div>
              <div className="fp-pdf-sub" aria-live="polite">
                {pdfFile
                  ? `${pdfFile.name} (${(pdfFile.size / 1024).toFixed(1)} KB)`
                  : 'Cédula, pasaporte u otro documento de identidad (máx. 10 MB)'}
              </div>
            </div>
            <div className={s['file-actions']}>
              <input ref={fileRef} type="file" accept="application/pdf" className={s['hidden']} tabIndex={-1} aria-hidden="true"
                onChange={e => onPdf(idx, e.target.files[0] || null)} />
              <button type="button"
                id={`fp-asp-${idx}-pdf`}
                ref={subirRef}
                className={s['btn-upload']}
                aria-label={`${pdfFile ? 'Cambiar' : 'Subir'} documento de identidad en PDF del aspirante ${idx + 1} (obligatorio)`}
                onClick={() => fileRef.current.click()}>
                {pdfFile ? 'Cambiar' : 'Subir PDF'}
              </button>
              {pdfFile && (
                <button type="button"
                  className={s['btn-remove']}
                  aria-label={`Quitar el PDF del aspirante ${idx + 1}`}
                  title="Quitar PDF"
                  onClick={() => { onPdf(idx, null); fileRef.current.value = ''; subirRef.current?.focus(); }}>X</button>
              )}
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
