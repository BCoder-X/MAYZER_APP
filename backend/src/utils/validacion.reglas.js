
// Tipos de solicitante: Empresa, Institución (antes «grupo SENA») e Independiente («persona»). Los tres se
// ofrecen en el formulario público. Los datos anteriores a 2.1 con «grupo SENA» los convierte la migración 2.1.0.
const TIPOS_ENTIDAD_VALIDOS  = ['empresa', 'institucion', 'persona'];
const TIPOS_ENTIDAD_PUBLICOS = ['empresa', 'institucion', 'persona'];
const MAX_ASPIRANTES        = 50;

const RE_SOLO_LETRAS  = /^[a-zA-ZÁÉÍÓÚÑÜáéíóúñü\s]+$/;
const RE_TELEFONO_10  = /^\d{10}$/;
const FECHA_MIN_NACIMIENTO = '1990-01-01';

function fechaMaxNacimiento() {
  const hoy = new Date();
  const max = new Date(hoy.getFullYear() - 18, hoy.getMonth(), hoy.getDate());
  return max.toISOString().slice(0, 10);
}

function validarFechaNacimiento(valor) {
  if (!valor) return 'La fecha de nacimiento es obligatoria';
  if (valor < FECHA_MIN_NACIMIENTO) return 'La fecha de nacimiento no puede ser anterior a 1990';
  if (valor > fechaMaxNacimiento())  return 'El aspirante debe ser mayor de edad (18 años)';
  return null;
}

function validarEmpresa(empresa, tipo_entidad, aspirantes) {
  if (!TIPOS_ENTIDAD_PUBLICOS.includes(tipo_entidad)) return 'Tipo de registro inválido';
  if (tipo_entidad === 'persona' && aspirantes?.length !== 1) return 'Registro persona: solo 1 aspirante';
  if (!empresa?.nombre?.trim())              return 'El nombre es obligatorio';
  if (!empresa?.nombre_contacto?.trim())     return 'El nombre del solicitante es obligatorio';
  if (!RE_SOLO_LETRAS.test(empresa.nombre_contacto.trim())) return 'El nombre del solicitante solo debe contener letras';
  if (!empresa?.nit?.trim()) {
    if (tipo_entidad === 'persona')   return 'El número de documento es obligatorio';
    return 'El NIT es obligatorio';
  }
  if (!empresa?.email?.includes('@'))        return 'El correo es inválido';
  if (!empresa?.telefono?.trim())            return 'El teléfono es obligatorio';
  if (!RE_TELEFONO_10.test(empresa.telefono.trim())) return 'El teléfono debe tener 10 dígitos numéricos';
  if (!empresa?.ciudad_id)                   return 'La ciudad es obligatoria';
  return null;
}

function validarAspirante(aspirante, indice, pdfMap) {
  const n = indice + 1;
  if (!aspirante.nombre1?.trim())            return `Aspirante ${n}: primer nombre obligatorio`;
  if (!RE_SOLO_LETRAS.test(aspirante.nombre1.trim())) return `Aspirante ${n}: el primer nombre solo debe contener letras`;
  if (aspirante.nombre2?.trim() && !RE_SOLO_LETRAS.test(aspirante.nombre2.trim())) return `Aspirante ${n}: el segundo nombre solo debe contener letras`;
  if (!aspirante.apellido1?.trim())          return `Aspirante ${n}: primer apellido obligatorio`;
  if (!RE_SOLO_LETRAS.test(aspirante.apellido1.trim())) return `Aspirante ${n}: el primer apellido solo debe contener letras`;
  if (aspirante.apellido2?.trim() && !RE_SOLO_LETRAS.test(aspirante.apellido2.trim())) return `Aspirante ${n}: el segundo apellido solo debe contener letras`;
  if (!aspirante.numero_documento?.trim())   return `Aspirante ${n}: documento obligatorio`;
  if (!aspirante.email?.includes('@'))       return `Aspirante ${n}: correo inválido`;
  if (!aspirante.telefono?.trim())           return `Aspirante ${n}: teléfono obligatorio`;
  if (!RE_TELEFONO_10.test(aspirante.telefono.trim())) return `Aspirante ${n}: el teléfono debe tener 10 dígitos numéricos`;
  if (!aspirante.fecha_nacimiento)           return `Aspirante ${n}: fecha de nacimiento obligatoria`;
  { const errFecha = validarFechaNacimiento(aspirante.fecha_nacimiento);
    if (errFecha) return `Aspirante ${n}: ${errFecha}`; }
  if (!pdfMap[String(indice)])               return `Aspirante ${n}: el documento PDF es obligatorio`;
  if (!aspirante.contacto?.nombre?.trim())   return `Aspirante ${n}: contacto de emergencia obligatorio`;
  if (!RE_SOLO_LETRAS.test(aspirante.contacto.nombre.trim())) return `Aspirante ${n}: el nombre del contacto de emergencia solo debe contener letras`;
  if (!aspirante.contacto?.telefono?.trim()) return `Aspirante ${n}: teléfono de emergencia obligatorio`;
  if (!RE_TELEFONO_10.test(aspirante.contacto.telefono.trim())) return `Aspirante ${n}: el teléfono de emergencia debe tener 10 dígitos numéricos`;
  if (!aspirante.laboral?.nivel_academico)   return `Aspirante ${n}: nivel académico obligatorio`;
  return null;
}

// ── Forma y tamaño de la solicitud pública ───────────────────────────────────
// Se comprueba ANTES de las reglas de negocio: un tipo inesperado (número, arreglo, objeto) o un
// texto desmesurado debe responder 400, no provocar un error interno ni llenar la base de datos.
// Los topes de bytes de los campos cifrados salen del tamaño de su columna VARBINARY
// (el valor cifrado ocupa ≈ 2 bytes por byte de texto + 65).
const esObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const bytes = (v) => Buffer.byteLength(v, 'utf8');

function validarCampoTexto(obj, campo, etiqueta, { max, maxBytes } = {}) {
  const v = obj[campo];
  if (v === undefined || v === null) return null;
  if (typeof v !== 'string') return `${etiqueta}: debe ser texto`;
  if (max && v.length > max) return `${etiqueta}: máximo ${max} caracteres`;
  if (maxBytes && bytes(v) > maxBytes) return `${etiqueta}: es demasiado largo`;
  return null;
}

function validarFormaSolicitud(d) {
  if (!esObjeto(d)) return 'Datos de solicitud inválidos';
  if (!esObjeto(d.empresa)) return 'Datos de la empresa inválidos';
  if (d.tipo_entidad !== undefined && typeof d.tipo_entidad !== 'string') return 'Tipo de registro inválido';
  for (const campo of ['curso_id', 'sede_id', 'ciudad_sede_id']) {
    const v = d[campo];
    if (v !== undefined && v !== null && !(Number.isInteger(Number(v)) && Number(v) > 0 && ['string', 'number'].includes(typeof v))) return `${campo} inválido`;
  }
  if (d.empresa.ciudad_id !== undefined && !(Number.isInteger(Number(d.empresa.ciudad_id)) && Number(d.empresa.ciudad_id) > 0 && ['string', 'number'].includes(typeof d.empresa.ciudad_id))) return 'La ciudad es obligatoria';
  const topesEmpresa = { nombre: 150, nit: 50, email: 150, telefono: 50, nombre_contacto: 100, cargo_contacto: 100, direccion: 200 };
  for (const [c, max] of Object.entries(topesEmpresa)) {
    const e = validarCampoTexto(d.empresa, c, `Empresa (${c})`, { max });
    if (e) return e;
  }
  if (!Array.isArray(d.aspirantes) || d.aspirantes.length === 0) return 'Debe incluir al menos un aspirante';
  if (d.aspirantes.length > MAX_ASPIRANTES) return `Máximo ${MAX_ASPIRANTES} aspirantes`;
  for (let i = 0; i < d.aspirantes.length; i++) {
    const a = d.aspirantes[i]; const n = i + 1;
    if (!esObjeto(a)) return `Aspirante ${n}: datos inválidos`;
    for (const c of ['nombre1', 'nombre2', 'apellido1', 'apellido2']) { const e = validarCampoTexto(a, c, `Aspirante ${n} (${c})`, { max: 100 }); if (e) return e; }
    for (const [c, o] of Object.entries({ tipo_documento: { max: 10 }, numero_documento: { max: 30 }, email: { max: 150, maxBytes: 200 }, telefono: { max: 50 }, fecha_nacimiento: { max: 10 } })) {
      const e = validarCampoTexto(a, c, `Aspirante ${n} (${c})`, o); if (e) return e;
    }
    if (a.fecha_nacimiento !== undefined && a.fecha_nacimiento !== null && (!/^\d{4}-\d{2}-\d{2}$/.test(a.fecha_nacimiento) || Number.isNaN(Date.parse(a.fecha_nacimiento)) || new Date(a.fecha_nacimiento).toISOString().slice(0, 10) !== a.fecha_nacimiento)) return `Aspirante ${n}: fecha de nacimiento inválida`;
    for (const sub of ['medico', 'contacto', 'laboral']) {
      if (a[sub] !== undefined && a[sub] !== null && !esObjeto(a[sub])) return `Aspirante ${n}: datos de ${sub} inválidos`;
    }
    const m = a.medico || {};
    for (const [c, o] of Object.entries({ tipo_sangre: { max: 5 }, eps: { maxBytes: 200 }, arl: { maxBytes: 200 }, antecedentes: { maxBytes: 900 }, medicamentos: { maxBytes: 900 } })) {
      const e = validarCampoTexto(m, c, `Aspirante ${n} (médico: ${c})`, o); if (e) return e;
    }
    const ct = a.contacto || {};
    for (const c of ['nombre', 'telefono', 'telefono_emergencia2', 'telefono_emergencia3']) { const e = validarCampoTexto(ct, c, `Aspirante ${n} (contacto: ${c})`, { max: 150 }); if (e) return e; }
    const lb = a.laboral || {};
    for (const [c, max] of Object.entries({ nivel_academico: 50, cargo: 150, area_trabajo: 100, sector: 100, vinculacion: 50 })) {
      const e = validarCampoTexto(lb, c, `Aspirante ${n} (laboral: ${c})`, { max }); if (e) return e;
    }
  }
  return null;
}

// ── Política de contraseñas para cuentas creadas/restablecidas por un administrador ──────────────
// Misma política que el cambio de contraseña del perfil: 8–72 bytes (bcrypt solo usa 72), una letra y un número.
function errorPasswordNueva(p) {
  if (typeof p !== 'string') return 'La contraseña debe ser texto';
  if (p.length < 8) return 'La contraseña debe tener al menos 8 caracteres';
  if (Buffer.byteLength(p, 'utf8') > 72) return 'La contraseña es demasiado larga (máximo 72 caracteres)';
  if (!/[A-Za-zÁÉÍÓÚÑÜáéíóúñü]/.test(p) || !/\d/.test(p)) return 'La contraseña debe incluir al menos una letra y un número';
  return null;
}
const RE_USUARIO_CUENTA = /^[a-zA-Z0-9._-]{3,50}$/;
const RE_EMAIL_CUENTA   = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

module.exports = {
  errorPasswordNueva, RE_USUARIO_CUENTA, RE_EMAIL_CUENTA,
  validarFormaSolicitud,
  TIPOS_ENTIDAD_VALIDOS,
  TIPOS_ENTIDAD_PUBLICOS,
  MAX_ASPIRANTES,
  validarEmpresa,
  validarAspirante,
};
