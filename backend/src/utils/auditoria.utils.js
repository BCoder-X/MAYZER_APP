// Filtro preventivo para auditoria_log: ningún secreto ni dato sensible de aspirantes debe quedar
// en los JSON dato_antes/dato_despues, aunque un controlador futuro los pase por descuido.
// Hoy los controladores ya guardan solo ids, estados y nombres de campos; esto lo vuelve una garantía.
const REDACTADO = '[REDACTADO]';
const CLAVE_SENSIBLE = /contrasena|password|passwd|secret|token|hash|numero_documento|antecedentes|medicamentos|^eps$|^arl$/i;
const MAX_NIVEL = 8;

const esObjetoPlano = (v) => v !== null && typeof v === 'object' && (Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype);

function redactarSensibles(valor, nivel = 0) {
  if (!esObjetoPlano(valor)) return valor;                 // primitivos, Date, Buffer… se dejan tal cual
  if (nivel >= MAX_NIVEL) return '[...]';                  // corta ciclos y estructuras absurdamente profundas
  if (Array.isArray(valor)) return valor.map((v) => redactarSensibles(v, nivel + 1));
  const salida = {};
  for (const [clave, v] of Object.entries(valor)) {
    salida[clave] = CLAVE_SENSIBLE.test(clave) ? REDACTADO : redactarSensibles(v, nivel + 1);
  }
  return salida;
}

module.exports = { redactarSensibles, REDACTADO };
