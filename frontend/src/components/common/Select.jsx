import { useState, useRef, useEffect, useId, Children, Fragment, isValidElement } from 'react';
import { createPortal } from 'react-dom';

// Menú desplegable propio de MAYZER. Sustituye al <select> nativo con la misma API:
//   <Select name value onChange={e => e.target.value} disabled className aria-label>
//     <option value="1">Uno</option> <optgroup label="Grupo">…</optgroup>
//   </Select>
// - Escritorio: lista flotante anclada al campo; se abre hacia arriba si abajo no cabe y
//   nunca se sale de la pantalla (ancho y alto limitados al viewport).
// - Móvil (≤ 640 px): hoja inferior a todo el ancho, con área táctil amplia. Con la prop
//   `nativoMovil`, en móvil se usa el selector del sistema (un <select> nativo transparente sobre
//   el campo, que conserva el mismo aspecto): es el control más fiable en teléfonos y se reserva
//   para los menús críticos del formulario público.
// - Teclado: flechas ↑/↓ (abren y recorren), Inicio/Fin, Enter/Espacio (abren y confirman), Escape (cierra
//   y devuelve el foco al campo), Tab/Shift+Tab (confirman la opción resaltada y siguen) y búsqueda por
//   letras. ←/→ no hacen nada a propósito: en una lista vertical no significan nada y cambiarían el
//   valor sin que el usuario lo note.
// Los estilos viven en styles/ui-select.css.

const MOVIL = '(max-width: 640px)';
const PAUSA_BUSQUEDA_MS = 700;

const esMovil = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(MOVIL).matches;

function textoDe(nodo) {
  if (nodo == null || typeof nodo === 'boolean') return '';
  if (typeof nodo === 'string' || typeof nodo === 'number') return String(nodo);
  if (Array.isArray(nodo)) return nodo.map(textoDe).join('');
  return isValidElement(nodo) ? textoDe(nodo.props.children) : '';
}

// <option>/<optgroup> (también dentro de fragmentos o arrays) → lista plana de elementos.
function leerOpciones(children) {
  const items = [];
  let n = 0;
  const recorrer = (nodos) => {
    Children.toArray(nodos).forEach((el) => {
      if (!isValidElement(el)) return;
      if (el.type === 'optgroup') {
        items.push({ tipo: 'grupo', clave: `g${n++}`, label: el.props.label });
        recorrer(el.props.children);
      } else if (el.type === 'option') {
        const texto = textoDe(el.props.children);
        items.push({
          tipo: 'opcion', clave: `o${n++}`, label: el.props.children, texto,
          value: el.props.value !== undefined ? String(el.props.value) : texto,
          disabled: !!el.props.disabled,
        });
      } else if (el.type === Fragment || el.props?.children) {
        recorrer(el.props.children);
      }
    });
  };
  recorrer(children);
  return items;
}

export default function Select({
  value, onChange, children, name, id, className = '', style, disabled = false, required,
  placeholder = 'Seleccionar…', title, nativoMovil = false,
  'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledBy, 'aria-required': ariaRequired,
}) {
  const uid = useId();
  const listaId = `${uid}-lista`;
  const triggerRef = useRef(null);
  const listaRef = useRef(null);
  const ulRef = useRef(null);
  const busqueda = useRef({ texto: '', timer: null });

  const [abierto, setAbierto] = useState(false);
  const [hoja, setHoja] = useState(false);
  const [pos, setPos] = useState(null);
  const [activo, setActivo] = useState(-1);          // índice dentro de `opciones`
  const [etiquetaAuto, setEtiquetaAuto] = useState('');
  const [movilNativo, setMovilNativo] = useState(() => nativoMovil && esMovil());

  // Solo con `nativoMovil`: sigue el ancho de pantalla (rotación, cambio de tamaño).
  useEffect(() => {
    if (!nativoMovil || typeof window.matchMedia !== 'function') { setMovilNativo(false); return undefined; }
    const mq = window.matchMedia(MOVIL);
    const act = () => setMovilNativo(mq.matches);
    act();
    mq.addEventListener?.('change', act);
    return () => mq.removeEventListener?.('change', act);
  }, [nativoMovil]);

  const items = leerOpciones(children);
  const opciones = items.filter(i => i.tipo === 'opcion');
  const actual = opciones.find(o => o.value === String(value ?? ''));
  const esVacio = !actual || actual.value === '';

  // `filter-input` identifica los filtros compactos de las barras de filtros.
  const compacto = /\bfilter-input\b/.test(className);
  const clases = className.replace(/\bfilter-input\b/g, '').trim();

  // Etiqueta accesible: la del <label> del grupo de formulario si no se indicó una.
  useEffect(() => {
    if (ariaLabel || ariaLabelledBy) return;
    const grupo = triggerRef.current?.closest('.form-group, .filter-group, .fp-field');
    const t = grupo?.querySelector('label')?.textContent?.replace('*', '').trim();
    if (t) setEtiquetaAuto(t);
  });
  const etiqueta = ariaLabel || etiquetaAuto;

  function calcularPosicion() {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const m = 8;
    const ancho = Math.min(Math.max(r.width, 180), vw - 2 * m);
    const izq = Math.min(Math.max(r.left, m), vw - ancho - m);
    const abajo = vh - r.bottom - m;
    const arriba = r.top - m;
    const haciaArriba = abajo < 200 && arriba > abajo;
    const alto = Math.max(120, Math.min(320, (haciaArriba ? arriba : abajo) - 4));
    setPos(haciaArriba
      ? { left: izq, width: ancho, bottom: vh - r.top + 4, maxHeight: alto }
      : { left: izq, width: ancho, top: r.bottom + 4, maxHeight: alto });
  }

  function abrir() {
    if (disabled) return;
    const movil = esMovil();
    setHoja(movil);
    if (!movil) calcularPosicion();
    const idx = opciones.findIndex(o => o === actual && !o.disabled);
    setActivo(idx >= 0 ? idx : opciones.findIndex(o => !o.disabled));
    setAbierto(true);
  }

  function cerrar(devolverFoco = true) {
    setAbierto(false);
    if (devolverFoco) triggerRef.current?.focus();
  }

  function elegir(op) {
    if (!op || op.disabled) return;
    cerrar();
    if (op.value !== String(value ?? '')) {
      const destino = { name, id, value: op.value };
      onChange?.({ target: destino, currentTarget: destino });
    }
  }

  // Cierre al pulsar fuera y reposicionado al hacer scroll / cambiar el tamaño.
  useEffect(() => {
    if (!abierto) return undefined;
    const fuera = (e) => {
      if (triggerRef.current?.contains(e.target) || listaRef.current?.contains(e.target)) return;
      setAbierto(false);
    };
    const reubicar = (e) => {
      // `resize` se dispara sobre `window`, que no es un Node: contains() lanzaría TypeError.
      const origen = e?.target;
      if (origen instanceof Node && listaRef.current?.contains(origen)) return;   // el scroll interno de la lista no cuenta
      if (!hoja) calcularPosicion();
    };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('touchstart', fuera, { passive: true });
    window.addEventListener('resize', reubicar);
    window.addEventListener('scroll', reubicar, true);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('touchstart', fuera);
      window.removeEventListener('resize', reubicar);
      window.removeEventListener('scroll', reubicar, true);
    };
  }, [abierto, hoja]);   // eslint-disable-line react-hooks/exhaustive-deps

  // Mantiene visible la opción activa desplazando SOLO la lista. No se usa scrollIntoView: en móvil
  // también desplaza el documento y los contenedores con overflow:hidden (la hoja inferior),
  // lo que hacía "saltar" la página hacia arriba y dejaba la hoja sin opciones visibles.
  useEffect(() => {
    if (!abierto || activo < 0) return;
    const ul = ulRef.current;
    const li = document.getElementById(`${uid}-op-${activo}`);
    if (!ul || !li) return;
    const arriba = li.offsetTop;
    const abajo = arriba + li.offsetHeight;
    if (arriba < ul.scrollTop) ul.scrollTop = arriba;
    else if (abajo > ul.scrollTop + ul.clientHeight) ul.scrollTop = abajo - ul.clientHeight;
  }, [abierto, activo, uid]);

  useEffect(() => () => clearTimeout(busqueda.current.timer), []);

  const siguiente = (desde, paso) => {
    for (let i = desde + paso; i >= 0 && i < opciones.length; i += paso) if (!opciones[i].disabled) return i;
    return desde;
  };

  function buscarPorLetras(tecla) {
    const b = busqueda.current;
    clearTimeout(b.timer);
    b.texto += tecla.toLowerCase();
    b.timer = setTimeout(() => { b.texto = ''; }, PAUSA_BUSQUEDA_MS);
    const idx = opciones.findIndex(o => !o.disabled && o.texto.toLowerCase().startsWith(b.texto));
    if (idx < 0) return;
    if (abierto) setActivo(idx); else elegir(opciones[idx]);
  }

  function alTeclear(e) {
    if (disabled) return;
    const { key } = e;
    if (!abierto) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key)) { e.preventDefault(); abrir(); }
      else if (key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) buscarPorLetras(key);
      return;
    }
    switch (key) {
      case 'ArrowDown': e.preventDefault(); setActivo(a => siguiente(a, 1)); break;
      case 'ArrowUp':   e.preventDefault(); setActivo(a => siguiente(a, -1)); break;
      case 'Home':      e.preventDefault(); setActivo(siguiente(-1, 1)); break;
      case 'End':       e.preventDefault(); setActivo(siguiente(opciones.length, -1)); break;
      case 'Enter':
      case ' ':         e.preventDefault(); elegir(opciones[activo]); break;
      case 'Escape':    e.preventDefault(); e.stopPropagation(); cerrar(); break;
      case 'Tab': {
        // Confirma la opción resaltada y deja que Tab continúe su camino natural (el foco ya
        // está en el campo, así que Tab / Shift+Tab pasan al vecino lógico sin perderse).
        const op = opciones[activo];
        if (op && !op.disabled) elegir(op); else setAbierto(false);
        break;
      }
      default:
        if (key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) buscarPorLetras(key);
    }
  }

  let indiceOpcion = -1;
  const lista = abierto && createPortal(
    <>
      {hoja && <div className="ui-select-fondo" onClick={() => cerrar(false)} />}
      <div
        ref={listaRef}
        className={`ui-select-panel${hoja ? ' ui-select-hoja' : ''}`}
        style={hoja ? undefined : pos || undefined}
      >
        {hoja && (
          <div className="ui-select-hoja-cabecera">
            <span>{etiqueta || 'Seleccionar'}</span>
            <button type="button" className="ui-select-cerrar" onClick={() => cerrar(false)} aria-label="Cerrar">×</button>
          </div>
        )}
        <ul ref={ulRef} id={listaId} role="listbox" className="ui-select-lista" aria-label={etiqueta || undefined}>
          {opciones.length === 0 && <li className="ui-select-vacio" role="presentation">Sin opciones</li>}
          {items.map((it) => {
            if (it.tipo === 'grupo') return <li key={it.clave} role="presentation" className="ui-select-grupo">{it.label}</li>;
            indiceOpcion += 1;
            const i = indiceOpcion;
            const seleccionada = it === actual;
            return (
              <li
                key={it.clave} id={`${uid}-op-${i}`} role="option"
                aria-selected={seleccionada} aria-disabled={it.disabled || undefined}
                className={[
                  'ui-select-opcion',
                  seleccionada && 'is-selected', i === activo && 'is-active', it.disabled && 'is-disabled',
                  it.value === '' && 'is-vacia',
                ].filter(Boolean).join(' ')}
                onMouseEnter={() => !it.disabled && setActivo(i)}
                onClick={() => elegir(it)}
              >
                <span className="ui-select-opcion-texto">{it.label}</span>
                {seleccionada && (
                  <svg className="ui-select-check" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </>,
    document.body
  );

  if (movilNativo) {
    return (
      <div className={`ui-select ui-select-nativo${compacto ? ' ui-select-sm' : ''}${clases ? ` ${clases}` : ''}`} style={style}>
        <div
          ref={triggerRef} title={title} aria-hidden="true"
          className={`ui-select-trigger${esVacio ? ' is-placeholder' : ''}${disabled ? ' is-disabled' : ''}`}
        >
          <span className="ui-select-valor">{actual ? actual.label : placeholder}</span>
          <svg className="ui-select-flecha" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
        </div>
        <select
          className="ui-select-nativo-campo" id={id} name={name} value={String(value ?? '')}
          disabled={disabled} required={required} aria-required={ariaRequired || undefined}
          aria-label={ariaLabelledBy ? undefined : (etiqueta || undefined)} aria-labelledby={ariaLabelledBy}
          onChange={(e) => {
            const destino = { name, id, value: e.target.value };
            onChange?.({ target: destino, currentTarget: destino });
          }}
        >
          {children}
        </select>
      </div>
    );
  }

  return (
    <div className={`ui-select${compacto ? ' ui-select-sm' : ''}${clases ? ` ${clases}` : ''}`} style={style}>
      <button
        ref={triggerRef} type="button" id={id} role="combobox" title={title}
        className={`ui-select-trigger${abierto ? ' is-open' : ''}${esVacio ? ' is-placeholder' : ''}`}
        aria-haspopup="listbox" aria-expanded={abierto} aria-controls={abierto ? listaId : undefined}
        aria-activedescendant={abierto && activo >= 0 ? `${uid}-op-${activo}` : undefined}
        aria-label={ariaLabelledBy ? undefined : (etiqueta || undefined)} aria-labelledby={ariaLabelledBy}
        aria-required={required || ariaRequired || undefined} disabled={disabled}
        onClick={() => (abierto ? cerrar(false) : abrir())} onKeyDown={alTeclear}
        onKeyUp={(e) => { if (e.key === ' ') e.preventDefault(); }}
      >
        <span className="ui-select-valor">{actual ? actual.label : placeholder}</span>
        <svg className="ui-select-flecha" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {lista}
    </div>
  );
}
