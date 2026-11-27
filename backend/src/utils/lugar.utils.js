// Reglas de validación y normalización de lugares (aulas, laboratorios, espacios).

const NOMBRE_MIN = 2;
const NOMBRE_MAX = 200;
const DIRECCION_MAX = 200;
const CAPACIDAD_MAX = 10000;

// Forma canónica para comparar nombres: sin tildes, minúsculas y espacios colapsados.
// «Aula  1», «aula 1» y «ÁULA 1» son el mismo lugar; «Aula 1» y «Aula 10» no.
function normalizarNombreLugar(nombre) {
  return String(nombre ?? '')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

// Devuelve { datos } o { error }. El nombre se guarda con espacios colapsados (se respeta
// la capitalización que escribió el usuario).
function validarLugar(body) {
  const nombre = String(body?.nombre ?? '').replace(/\s+/g, ' ').trim();
  if (!nombre) return { error: 'El nombre del lugar es obligatorio' };
  if (nombre.length < NOMBRE_MIN) return { error: `El nombre del lugar debe tener al menos ${NOMBRE_MIN} caracteres` };
  if (nombre.length > NOMBRE_MAX) return { error: `El nombre del lugar admite máximo ${NOMBRE_MAX} caracteres` };
  if (!/[\p{L}\p{N}]/u.test(nombre) || /[\u0000-\u001f\u007f<>]/.test(nombre)) {
    return { error: 'El nombre del lugar contiene caracteres no válidos' };
  }

  const direccion = String(body?.direccion ?? '').replace(/\s+/g, ' ').trim();
  if (direccion.length > DIRECCION_MAX) return { error: `La dirección admite máximo ${DIRECCION_MAX} caracteres` };

  let capacidad = null;
  const bruta = body?.capacidad;
  if (bruta !== undefined && bruta !== null && String(bruta).trim() !== '') {
    const n = Number(bruta);
    if (!Number.isInteger(n) || n < 1 || n > CAPACIDAD_MAX) {
      return { error: `La capacidad debe ser un número entero entre 1 y ${CAPACIDAD_MAX}` };
    }
    capacidad = n;
  }

  return { datos: { nombre, direccion: direccion || null, capacidad } };
}

module.exports = { normalizarNombreLugar, validarLugar, NOMBRE_MAX, DIRECCION_MAX, CAPACIDAD_MAX };
