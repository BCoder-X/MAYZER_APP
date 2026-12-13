// Tipo de solicitante/entidad: «empresa», «institucion» o «persona» (independiente).
// Antes de 2.1 existía «grupo SENA»; hoy se llama «Institución» (la migración 2.1.0 convierte los datos).
const ETIQUETAS_TIPO_ENTIDAD = { empresa: 'Empresa', institucion: 'Institución', persona: 'Independiente' };

/** Acepta el valor antiguo «grupo SENA» (clientes desactualizados) y lo traduce a «institucion». */
function normalizarTipoEntidad(t) { return t === 'grupo SENA' ? 'institucion' : t; }

/** Texto para reportes/Excel/PDF (si el valor es desconocido se devuelve tal cual). */
function etiquetaTipoEntidad(t) { return ETIQUETAS_TIPO_ENTIDAD[normalizarTipoEntidad(t)] ?? (t ?? '—'); }

module.exports = { ETIQUETAS_TIPO_ENTIDAD, normalizarTipoEntidad, etiquetaTipoEntidad };
