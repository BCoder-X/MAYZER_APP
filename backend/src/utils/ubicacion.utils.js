// Validación de países y ciudades (catálogo gestionado por el SUPERVISOR).

const NOMBRE_MIN = 2;
const NOMBRE_MAX = 100;

// Letras (con tildes), espacios, punto, apóstrofo y guion: «Bogotá D.C.», «Cúcuta», «Saint-Denis».
const RE_NOMBRE = /^\p{L}[\p{L}\p{M}\s.'’-]*$/u;

// Devuelve { valor } con espacios colapsados, o { error }. `etiqueta` es el texto del mensaje
// («El nombre del país», «El departamento»…).
function validarNombreUbicacion(entrada, etiqueta) {
  if (typeof entrada !== 'string') return { error: `${etiqueta} es obligatorio` };
  const valor = entrada.replace(/\s+/g, ' ').trim();
  if (!valor) return { error: `${etiqueta} es obligatorio` };
  if (valor.length < NOMBRE_MIN) return { error: `${etiqueta} debe tener al menos ${NOMBRE_MIN} caracteres` };
  if (valor.length > NOMBRE_MAX) return { error: `${etiqueta} admite máximo ${NOMBRE_MAX} caracteres` };
  if (!RE_NOMBRE.test(valor)) return { error: `${etiqueta} solo admite letras, espacios, punto, apóstrofo y guion` };
  return { valor };
}

// Identificador numérico recibido en el cuerpo: solo número o texto con dígitos (no true, [5], etc.).
function idDeCuerpo(valor) {
  if (typeof valor !== 'number' && typeof valor !== 'string') return null;
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 ? n : null;
}

module.exports = { validarNombreUbicacion, idDeCuerpo, NOMBRE_MIN, NOMBRE_MAX };
