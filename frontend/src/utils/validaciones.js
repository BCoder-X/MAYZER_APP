
export function soloDigitos(valor) {
  return valor.replace(/\D/g, '');
}

/**
 * Convierte texto a mayúsculas. Se usa para unificar el formato de los
 * campos de los formularios públicos (excepto el correo electrónico).
 */
export function soloMayusculas(valor) {
  return typeof valor === 'string' ? valor.toUpperCase() : valor;
}

/**
 * Elimina cualquier carácter que no sea letra o espacio (permite tildes y ñ).
 * Se usa en campos de nombres y apellidos para evitar números o símbolos.
 */
export function soloLetras(valor) {
  return typeof valor === 'string' ? valor.replace(/[^a-zA-ZÁÉÍÓÚÑÜáéíóúñü\s]/g, '') : valor;
}

/**
 * Indica si un campo (o subcampo con notación "seccion.campo") corresponde
 * a un nombre o apellido, para restringir su entrada solo a letras.
 */
export function esCampoSoloLetras(field) {
  const CAMPOS = ['nombre1', 'nombre2', 'apellido1', 'apellido2', 'contacto.nombre'];
  return CAMPOS.includes(field);
}

/**
 * Indica si un campo (o subcampo con notación "seccion.campo") corresponde
 * a un <select> con opciones predefinidas (género, nivel educativo, sector,
 * estado civil). Estos valores deben guardarse tal como los define la lista
 * de opciones: forzarlos a mayúsculas hace que ya no coincidan con ningún
 * <option>, por lo que el <select> se ve como si no se pudiera seleccionar.
 */
export function esCampoSelect(field) {
  const CAMPOS = ['genero', 'estado_civil', 'laboral.nivel_academico', 'laboral.sector', 'pais_nacimiento'];
  return CAMPOS.includes(field);
}

const FECHA_MIN_NACIMIENTO = '1990-01-01';

function fechaMaxNacimiento() {
  const hoy = new Date();
  const max = new Date(hoy.getFullYear() - 18, hoy.getMonth(), hoy.getDate());
  return max.toISOString().slice(0, 10);
}

export const FECHA_NACIMIENTO_LIMITES = {
  min: FECHA_MIN_NACIMIENTO,
  get max() { return fechaMaxNacimiento(); },
};

export function validarFechaNacimiento(valor) {
  if (!valor) return { valido: false, mensaje: 'La fecha de nacimiento es obligatoria' };
  const max = fechaMaxNacimiento();
  if (valor < FECHA_MIN_NACIMIENTO) {
    return { valido: false, mensaje: 'La fecha de nacimiento no puede ser anterior a 1990' };
  }
  if (valor > max) {
    return { valido: false, mensaje: 'El aspirante debe ser mayor de edad (18 años)' };
  }
  return { valido: true, mensaje: '' };
}

/**
 * Indica si un campo (o subcampo con notación "seccion.campo") corresponde
 * a un correo electrónico, para excluirlo de la restricción de mayúsculas.
 */
export function esCampoEmail(field) {
  return field === 'email' || field.endsWith('.email');
}

export function soloDigitosNit(valor) {
  return valor.replace(/[^\d-]/g, '').replace(/(-.*)-/, '$1');
}

export function onChangeTelefono(e) {
  return soloDigitos(e.target.value);
}

export function onChangeNit(e) {
  return soloDigitosNit(e.target.value);
}

