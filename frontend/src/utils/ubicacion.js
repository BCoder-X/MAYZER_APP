// Validación de nombres de países, ciudades y departamentos (misma regla que el backend).
const RE_NOMBRE = /^\p{L}[\p{L}\p{M}\s.'’-]*$/u;

// Devuelve el mensaje de error o '' si el valor es válido. `etiqueta`: «El nombre del país»…
export function errorNombreUbicacion(valor, etiqueta) {
  const v = String(valor ?? '').replace(/\s+/g, ' ').trim();
  if (!v) return `${etiqueta} es obligatorio`;
  if (v.length < 2) return `${etiqueta} debe tener al menos 2 caracteres`;
  if (v.length > 100) return `${etiqueta} admite máximo 100 caracteres`;
  if (!RE_NOMBRE.test(v)) return `${etiqueta} solo admite letras, espacios, punto, apóstrofo y guion`;
  return '';
}
