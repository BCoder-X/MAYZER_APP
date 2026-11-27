/**
 * utils/foco.js
 * Responsabilidad : Utilidades de manejo del foco del teclado para el formulario público.
 */

/** Enfoca (y deja visible) el elemento con ese id al terminar de pintar. Devuelve true si existe. */
export function enfocarId(id, { scroll = true } = {}) {
  const el = typeof document !== 'undefined' ? document.getElementById(id) : null;
  if (!el) return false;
  el.focus({ preventScroll: !scroll });
  if (scroll && typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'center', behavior: 'auto' });
  return true;
}

/**
 * Enfoca un campo con error y lo relaciona con el mensaje (aria-invalid + aria-describedby) hasta que
 * el usuario lo edite o salga de él. Se hace por DOM para no tener que cablear estado en cada campo.
 */
export function enfocarCampoInvalido(id, errorId) {
  const el = typeof document !== 'undefined' ? document.getElementById(id) : null;
  if (!el) return false;
  el.setAttribute('aria-invalid', 'true');
  if (errorId) el.setAttribute('aria-describedby', errorId);
  const limpiar = () => {
    el.removeAttribute('aria-invalid');
    if (errorId && el.getAttribute('aria-describedby') === errorId) el.removeAttribute('aria-describedby');
    el.removeEventListener('input', limpiar);
    el.removeEventListener('change', limpiar);
    el.removeEventListener('blur', limpiar);
  };
  el.addEventListener('input', limpiar);
  el.addEventListener('change', limpiar);
  el.addEventListener('blur', limpiar);
  enfocarId(id);
  return true;
}

/**
 * Espera (por fotogramas, hasta `maxFotogramas`) a que exista el elemento y entonces lo enfoca.
 * Sirve cuando el campo acaba de desplegarse y React aún no lo ha pintado. Devuelve la función de cancelación.
 */
export function enfocarCuandoExista(id, { errorId, invalido = true, maxFotogramas = 45 } = {}) {
  let n = 0;
  let raf = 0;
  const intentar = () => {
    const hecho = invalido ? enfocarCampoInvalido(id, errorId) : enfocarId(id);
    if (!hecho && ++n < maxFotogramas) raf = requestAnimationFrame(intentar);
  };
  intentar();   // primer intento inmediato; si el campo aún no existe, reintenta por fotogramas
  return () => cancelAnimationFrame(raf);
}
