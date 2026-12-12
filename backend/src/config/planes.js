/**
 * Planes comerciales de MAYZER (modelo 2.x · B2C + B2B).
 *
 * FUENTE ÚNICA: de aquí salen los límites que aplica el backend, los planes que valida el SUPERVISOR al
 * crear/editar una compañía y la tabla de precios que muestra la web pública (GET /api/public/planes).
 *
 * Los precios son VALORES DE REFERENCIA COMERCIAL en COP por mes (propuesta de lanzamiento). No existe cobro
 * automático ni pasarela de pagos: el plan registra lo contratado y gobierna los límites de uso.
 * `null` en un límite = sin tope numérico, sujeto a política de uso razonable.
 */
const PLANES = {
  PROFESIONAL: {
    codigo: 'PROFESIONAL', nombre: 'Profesional', segmento: 'B2C', tipoCompania: 'PROFESIONAL',
    precioMensual: 79900, cuentas: 1, maxInstructores: 2, maxCursos: 3,
  },
  INSTITUCIONAL: {
    codigo: 'INSTITUCIONAL', nombre: 'Institucional', segmento: 'B2B', tipoCompania: 'EMPRESARIAL',
    precioMensual: 179900, cuentas: 1, maxInstructores: null, maxCursos: null,
  },
  EMPRESARIAL: {
    codigo: 'EMPRESARIAL', nombre: 'Empresarial', segmento: 'B2B', tipoCompania: 'EMPRESARIAL',
    precioMensual: 799500, cuentas: 5, maxInstructores: null, maxCursos: null,
  },
  EMPRESARIAL_PLUS: {
    codigo: 'EMPRESARIAL_PLUS', nombre: 'Empresarial Plus', segmento: 'B2B', tipoCompania: 'EMPRESARIAL',
    precioMensual: 1499000, cuentas: 10, maxInstructores: null, maxCursos: null,
  },
  CORPORATIVO: {
    codigo: 'CORPORATIVO', nombre: 'Corporativo', segmento: 'B2B', tipoCompania: 'EMPRESARIAL',
    precioMensual: 2798000, cuentas: 20, maxInstructores: null, maxCursos: null,
  },
};

const CODIGOS_PLAN = Object.keys(PLANES);

/** Versión pública (con precio por cuenta calculado) para la web. */
function planesPublicos() {
  return CODIGOS_PLAN.map((c) => {
    const p = PLANES[c];
    return { ...p, precioPorCuenta: Math.round(p.precioMensual / p.cuentas) };
  });
}

module.exports = { PLANES, CODIGOS_PLAN, planesPublicos };
