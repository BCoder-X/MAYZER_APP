/**
 * HERRAMIENTA DE DESARROLLO (no forma parte de la instalación).
 * Genera database/seed.sql. La inicialización real usa solo schema.sql + seed.sql.
 *
 *   node database/tools/generar_seed.js
 *
 * · Los campos cifrados (documento, correo, teléfono, datos médicos) se escriben en el
 *   formato v2 (AES-256-GCM) con la clave de DEMOSTRACIÓN pública (crypto.utils.CLAVE_DEMO).
 *   Esa clave NO sirve para producción: por eso los datos de demostración son ficticios.
 * · Las contraseñas de los usuarios de prueba son bcrypt (mismo algoritmo que la app) de una
 *   clave ficticia documentada.
 * · Todas las sentencias son idempotentes: se insertan solo si no existe la clave natural.
 */
process.env.ENCRYPTION_KEY = require('../../backend/src/utils/crypto.utils').CLAVE_DEMO;
const fs = require('fs');
const path = require('path');
const bcrypt = require('../../backend/node_modules/bcryptjs');
const { cifrar, hashBusqueda } = require('../../backend/src/utils/crypto.utils');

const PASSWORD_DEMO = 'Mayzer2026*';
const HASH = bcrypt.hashSync(PASSWORD_DEMO, 12);

class Raw { constructor(s) { this.s = s; } }
const raw = (s) => new Raw(s);
const q = (v) => {
  if (v === null || v === undefined) return 'NULL';
  if (v instanceof Raw) return v.s;
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? '1' : '0';
  return "'" + String(v).replace(/\\/g, '\\\\').replace(/'/g, "''").replace(/\r?\n/g, '\\n') + "'";
};
const out = [];
const w = (s = '') => out.push(s);

function ins(tabla, fila, claveNatural) {
  const cols = Object.keys(fila);
  w(`INSERT INTO ${tabla} (${cols.join(', ')})`);
  w(`SELECT ${cols.map(c => q(fila[c])).join(', ')} FROM DUAL`);
  w(`WHERE NOT EXISTS (SELECT 1 FROM ${tabla} WHERE ${claveNatural});`);
}
const set = (variable, subconsulta) => w(`SET @${variable} := (${subconsulta});`);

// ══════════════════════════════════════════════════════════════════════════
w(`-- ════════════════════════════════════════════════════════════════════════════
-- MAYZER · seed.sql — datos iniciales (ejecutar DESPUÉS de schema.sql)
-- GENERADO por database/tools/generar_seed.js — no editar a mano los valores cifrados.
--
-- BLOQUE 1 · Catálogos obligatorios (roles, estados, tipos de correo, países, ciudades).
--            Los IDs y nombres deben coincidir con CAT en backend/src/config/db.js.
-- BLOQUE 2 · Datos de DEMOSTRACIÓN (sedes, usuarios de prueba, cursos, grupos, aspirantes...).
--            En producción cargar solo el bloque 1:  npm run db:init -- --sin-demo
--
-- · Re-ejecutable: cada fila se inserta solo si no existe (clave natural); no duplica ni
--   sobrescribe datos operativos. Los catálogos solo normalizan su nombre.
-- · Todos los datos de demostración son FICTICIOS. Los campos cifrados usan la clave pública de
--   demostración (ENCRYPTION_KEY=mayzer-demo-key-solo-pruebas-0001, que es la que usa el backend
--   en desarrollo si no se define ENCRYPTION_KEY). NO usar esa clave en producción.
-- · Contraseña de TODOS los usuarios de prueba: ${PASSWORD_DEMO}   (hash bcrypt, coste 12)
-- ════════════════════════════════════════════════════════════════════════════

SET NAMES utf8mb4;
USE mayzer_db;

-- ── BLOQUE 1 · Catálogos ─────────────────────────────────────────────────────`);

const catalogos = {
  rol: ['ADMIN', 'INSTRUCTOR', 'SUPERVISOR', 'GERENTE'],
  solicitud_estado: ['PENDIENTE', 'EN_REVISION', 'APROBADA', 'RECHAZADA'],
  aspirante_estado: ['PENDIENTE', 'PRE_APROBADO', 'ASIGNADO', 'RECHAZADO'],
  grupo_estado: ['PROGRAMADO', 'EN_CURSO', 'FINALIZADO', 'CANCELADO'],
  inscripcion_estado: ['INSCRITO', 'APROBADO', 'REPROBADO', 'RETIRADO'],
  correo_tipo: ['APROBACION', 'RECHAZO', 'ASIGNACION', 'INFORMACION_CURSO', 'GENERAL',
                'APROBACION_SOLICITANTE', 'RECHAZO_SOLICITANTE', 'FINALIZACION_CURSO'],
};
for (const [tabla, nombres] of Object.entries(catalogos)) {
  w(`INSERT INTO ${tabla} (id, nombre) VALUES`);
  w(nombres.map((n, i) => `  (${i + 1}, ${q(n)})`).join(',\n'));
  w(`ON DUPLICATE KEY UPDATE nombre = VALUES(nombre);`);
  w();
}

// Planes comerciales predeterminados (catálogo editable desde el panel del SUPERVISOR). Se insertan solo si no
// existen: un re-seed NO pisa los precios, nombres o características que el SUPERVISOR haya cambiado.
const { PLANES_PREDETERMINADOS } = require('../../backend/src/config/planes');
w('-- Planes comerciales predeterminados (precios de referencia; editables en el panel)');
for (const p of PLANES_PREDETERMINADOS) {
  ins('plan', {
    codigo: p.codigo, nombre: p.nombre, segmento: p.segmento, precio_mensual: p.precioMensual, cuentas: p.cuentas,
    max_instructores: p.maxInstructores, max_cursos: p.maxCursos, descripcion: p.descripcion,
    caracteristicas: JSON.stringify(p.caracteristicas), destacado: p.destacado, activo: true, predeterminado: true,
  }, `codigo = ${q(p.codigo)}`);
}
w();

w(`INSERT INTO pais (nombre) VALUES ('Colombia')\nON DUPLICATE KEY UPDATE nombre = VALUES(nombre);\n`);
const CIUDADES = ['Palmira', 'Cali', 'Buga', 'Tuluá', 'Yumbo', 'Cartago', 'Jamundí', 'Candelaria'];
for (const c of CIUDADES) ins('ciudad', { nombre: c, departamento: 'Valle del Cauca', pais: 'Colombia' },
  `nombre = ${q(c)} AND departamento = 'Valle del Cauca' AND pais = 'Colombia'`);

// ══════════════════════════════════════════════════════════════════════════
w(`
-- @@DEMO_INICIO@@
-- ── BLOQUE 2 · Datos de demostración (FICTICIOS) ─────────────────────────────
`);
set('ciudad_palmira', "SELECT id FROM ciudad WHERE nombre = 'Palmira' AND departamento = 'Valle del Cauca' AND pais = 'Colombia'");
set('ciudad_cali',    "SELECT id FROM ciudad WHERE nombre = 'Cali' AND departamento = 'Valle del Cauca' AND pais = 'Colombia'");

const SEDES = [
  { clave: 'centro', nombre: 'Sede Centro', ciudad: 'palmira', dir: 'Calle 40 # 27-267', compania: 'valle' },
  { clave: 'norte',  nombre: 'Sede Norte',  ciudad: 'palmira', dir: 'Carrera 28 # 18-55', compania: 'valle' },
  { clave: 'cali',   nombre: 'Sede Cali',   ciudad: 'cali',    dir: 'Avenida 3N # 45-10', compania: 'cali' },
];
// Compañías de DEMOSTRACIÓN (modelo 2.x): «valle» agrupa dos cuentas institucionales (con gerente) y
// «cali» es una compañía distinta con una sola cuenta, útil para probar el aislamiento entre compañías.
const COMPANIAS = [
  { clave: 'valle', nombre: 'Compañía Demo Valle', plan: 'EMPRESARIAL',  cuentas: 5 },
  { clave: 'cali',  nombre: 'Compañía Demo Cali',  plan: 'INSTITUCIONAL', cuentas: 1 },
];
w('-- Compañías de demostración (cada sede = cuenta institucional pertenece a una compañía)');
for (const c of COMPANIAS) {
  ins('compania', { nombre: c.nombre, tipo: 'EMPRESARIAL', plan: c.plan, cuentas_contratadas: c.cuentas, activo: true },
    `nombre = ${q(c.nombre)}`);
  set(`comp_${c.clave}`, `SELECT id FROM compania WHERE nombre = ${q(c.nombre)}`);
}
w('-- Gerente empresarial de demostración (solo consulta la compañía «valle»)');
ins('usuario', { nombre_completo: 'Gerente Demo Valle', nombre_usuario: 'gerente_valle', email: 'gerente_valle@mayzer.test',
  contrasena_hash: HASH, rol_id: 4, sede_id: null, compania_id: raw('@comp_valle') },
  `nombre_usuario = 'gerente_valle' OR email = 'gerente_valle@mayzer.test'`);
w();
const PERSONAS = {
  centro: { admin: 'Marta Lucía Ortiz',     ins: ['Julián Esteban Mora', 'Paola Andrea Vélez'] },
  norte:  { admin: 'Sandra Milena Cruz',    ins: ['Diego Armando Páez', 'Lorena Patricia Sanz'] },
  cali:   { admin: 'Natalia Carolina Ríos', ins: ['Andrés Mauricio León', 'Viviana Alejandra Cano'] },
};
const EMPRESAS = [
  { nombre: 'Constructora Andina SAS',            nit: '900100001', ciudad: 'palmira', tipo: 'empresa' },
  { nombre: 'Ingenio del Valle SA',               nit: '900100002', ciudad: 'cali',    tipo: 'empresa' },
  { nombre: 'Servicios Eléctricos del Pacífico',  nit: '900100003', ciudad: 'palmira', tipo: 'empresa' },
];
const CURSOS = [
  ['Trabajo Seguro en Alturas – Avanzado', 40, 'Formación para identificar peligros y aplicar medidas de prevención y protección en trabajo en alturas.'],
  ['Coordinador de Trabajo en Alturas',    80, 'Formación para coordinadores encargados del sistema de prevención y protección contra caídas.'],
  ['Reentrenamiento en Alturas',            8, 'Actualización periódica para trabajadores autorizados en alturas.'],
  ['Rescate Industrial en Alturas',        40, 'Técnicas de rescate y atención de emergencias en trabajos en alturas.'],
];
const NOMBRES = [
  ['Juan', 'David', 'Martínez', 'López'], ['Valentina', 'María', 'Gómez', 'Ruiz'], ['Andrés', '', 'Ramírez', 'Cruz'],
  ['Camila', 'Alejandra', 'Pérez', 'Moreno'], ['Sebastián', '', 'Torres', 'Vargas'], ['Natalia', 'Sofía', 'Castro', 'Díaz'],
  ['Óscar', '', 'Muñoz', 'Peña'], ['Daniela', 'Isabel', 'Hincapié', 'Ñañez'],
];
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

w('-- Empresas / entidades solicitantes (globales)');
for (const e of EMPRESAS) {
  ins('empresa', {
    nombre: e.nombre, nit: e.nit, direccion: 'Calle 10 # 20-30', telefono: '3001112233', tipo_entidad: e.tipo,
    email: `contacto@${e.nit}.test`, nombre_contacto: 'Responsable SST', cargo_contacto: 'Coordinador',
    ciudad_id: raw(`@ciudad_${e.ciudad}`),
  }, `nit = ${q(e.nit)}`);
  set(`emp_${e.nit}`, `SELECT id FROM empresa WHERE nit = ${q(e.nit)}`);
}
w();

w('-- Supervisor global (sin sede)');
ins('usuario', { nombre_completo: 'Supervisor Global', nombre_usuario: 'superadmin', email: 'superadmin@mayzer.test',
  contrasena_hash: HASH, rol_id: 3, sede_id: null }, `nombre_usuario = 'superadmin' OR email = 'superadmin@mayzer.test'`);
w();

let docN = 0, telN = 0;
const R = (n) => `@${n}`;
for (const [si, s] of SEDES.entries()) {
  const k = s.clave;
  w(`-- ═══ ${s.nombre} ═══`);
  ins('sede', { ciudad_id: raw(`@ciudad_${s.ciudad}`), nombre: s.nombre, direccion: s.dir, telefono: '6020000000',
    email: `${k}@mayzer.test`, activo: true, compania_id: raw(`@comp_${s.compania}`) }, `ciudad_id = @ciudad_${s.ciudad} AND nombre = ${q(s.nombre)}`);
  set(`sede_${k}`, `SELECT id FROM sede WHERE ciudad_id = @ciudad_${s.ciudad} AND nombre = ${q(s.nombre)}`);

  const p = PERSONAS[k];
  ins('usuario', { nombre_completo: p.admin, nombre_usuario: `admin_${k}1`, email: `admin_${k}1@mayzer.test`,
    contrasena_hash: HASH, rol_id: 1, sede_id: raw(R(`sede_${k}`)) },
    `nombre_usuario = 'admin_${k}1' OR email = 'admin_${k}1@mayzer.test'`);
  set(`adm_${k}`, `SELECT id FROM usuario WHERE nombre_usuario = 'admin_${k}1'`);

  for (let i = 0; i < 2; i++) {
    const u = `ins_${k}${i + 1}`;
    ins('usuario', { nombre_completo: p.ins[i], nombre_usuario: u, email: `${u}@mayzer.test`, contrasena_hash: HASH,
      rol_id: 2, sede_id: raw(R(`sede_${k}`)) }, `nombre_usuario = '${u}' OR email = '${u}@mayzer.test'`);
    set(`usr_${u}`, `SELECT id FROM usuario WHERE nombre_usuario = '${u}'`);
    ins('instructor', { usuario_id: raw(R(`usr_${u}`)), especialidad: 'Trabajo seguro en alturas', experiencia_anios: 5 + i,
      horas_maximas: 40, telefono: `300000${1000 + si * 10 + i}`, color: i === 0 ? '#FF6719' : '#2563EB' },
      `usuario_id = @usr_${u}`);
    set(`ins_${k}${i}`, `SELECT id FROM instructor WHERE usuario_id = @usr_${u}`);
  }

  for (const [li, nombre] of [`Aula 1 ${s.nombre}`, `Taller de alturas ${s.nombre}`].entries()) {
    ins('lugar', { nombre, direccion: s.dir, capacidad: li === 0 ? 30 : 20, activo: true, sede_id: raw(R(`sede_${k}`)) },
      `sede_id = @sede_${k} AND nombre = ${q(nombre)}`);
    set(`lug_${k}${li}`, `SELECT id FROM lugar WHERE sede_id = @sede_${k} AND nombre = ${q(nombre)}`);
  }

  for (const [ci, [nombre, horas, desc]] of CURSOS.entries()) {
    ins('curso', { nombre, descripcion: desc, requerimientos_inscripcion: 'Documento de identidad vigente y examen médico ocupacional apto para alturas.',
      intensidad_horaria: horas, certificable: true, activo: true, sede_id: raw(R(`sede_${k}`)), created_by: raw(R(`adm_${k}`)) },
      `sede_id = @sede_${k} AND nombre = ${q(nombre)}`);
    set(`cur_${k}${ci}`, `SELECT id FROM curso WHERE sede_id = @sede_${k} AND nombre = ${q(nombre)}`);
  }

  // Grupos: programado, en curso y finalizado (cada uno con el curso de una solicitud de la sede)
  const GRUPOS = [
    { cod: 1, estado: 1, curso: 0, ins: 0, lugar: 0, ini: 'CURDATE() + INTERVAL 7 DAY',  fin: 'CURDATE() + INTERVAL 11 DAY', cupo: 20, obs: 'Grupo programado de demostración.' },
    { cod: 2, estado: 2, curso: 1, ins: 1, lugar: 1, ini: 'CURDATE() - INTERVAL 2 DAY',  fin: 'CURDATE() + INTERVAL 3 DAY',  cupo: 15, obs: 'Grupo en curso de demostración.' },
    { cod: 3, estado: 3, curso: 2, ins: 0, lugar: 0, ini: 'CURDATE() - INTERVAL 25 DAY', fin: 'CURDATE() - INTERVAL 21 DAY', cupo: 25, obs: 'Grupo finalizado de demostración.' },
  ];
  for (const g of GRUPOS) {
    const nombre = `Grupo ${g.cod} ${s.nombre}`;
    ins('grupo', { codigo: g.cod, nombre, sede_id: raw(R(`sede_${k}`)), curso_id: raw(R(`cur_${k}${g.curso}`)),
      instructor_id: raw(R(`ins_${k}${g.ins}`)), lugar_id: raw(R(`lug_${k}${g.lugar}`)), cupo_maximo: g.cupo, estado_id: g.estado,
      fecha_inicio: raw(g.ini), fecha_fin: raw(g.fin), observaciones: g.obs, created_by: raw(R(`adm_${k}`)) },
      `sede_id = @sede_${k} AND codigo = ${g.cod}`);
    set(`grp_${k}${g.cod}`, `SELECT id FROM grupo WHERE sede_id = @sede_${k} AND codigo = ${g.cod}`);
    ins('instructor_grupo_historial', { instructor_id: raw(R(`ins_${k}${g.ins}`)), grupo_id: raw(R(`grp_${k}${g.cod}`)),
      fecha_asignacion: raw('NOW()'), asignado_por: raw(R(`adm_${k}`)), nota: 'Asignación inicial.' },
      `instructor_id = @ins_${k}${g.ins} AND grupo_id = @grp_${k}${g.cod}`);
    ins('evento', { grupo_id: raw(R(`grp_${k}${g.cod}`)), titulo: 'Clase inaugural', fecha_inicio: raw(g.ini), fecha_fin: raw(g.ini),
      hora_inicio: '08:00:00', hora_fin: '12:00:00', lugar_id: raw(R(`lug_${k}${g.lugar}`)), observaciones: 'Sesión inicial del grupo.',
      created_by: raw(R(`adm_${k}`)) }, `grupo_id = @grp_${k}${g.cod} AND titulo = 'Clase inaugural'`);
    ins('evento', { grupo_id: raw(R(`grp_${k}${g.cod}`)), titulo: 'Práctica de campo', fecha_inicio: raw(g.fin), fecha_fin: raw(g.fin),
      hora_inicio: '13:00:00', hora_fin: '17:00:00', lugar_id: raw(R(`lug_${k}${g.lugar}`)), observaciones: 'Práctica y evaluación.',
      created_by: raw(R(`adm_${k}`)) }, `grupo_id = @grp_${k}${g.cod} AND titulo = 'Práctica de campo'`);
  }

  // Solicitudes (estado_id fijo en PENDIENTE: el estado visible se deriva de sus aspirantes) y aspirantes
  const SOLS = [
    { emp: EMPRESAS[si % 3], curso: 0, obs: 'Solicitud para personal operativo.', asp: [
        { n: 0, est: 1 }, { n: 1, est: 2, dec: true } ] },
    { emp: EMPRESAS[(si + 1) % 3], curso: 1, obs: 'Capacitación para trabajadores de campo.', asp: [
        { n: 2, est: 3, grupo: 2, ins: 1 }, { n: 3, est: 3, grupo: 2, ins: 1 } ] },
    { emp: EMPRESAS[(si + 2) % 3], curso: 2, obs: 'Reentrenamiento del personal de mantenimiento.', asp: [
        { n: 4, est: 3, grupo: 3, ins: 2 }, { n: 5, est: 3, grupo: 3, ins: 3 }, { n: 6, est: 4, motivo: 'No presenta el examen médico ocupacional exigido.' }, { n: 7, est: 1 } ] },
  ];
  for (const [soi, so] of SOLS.entries()) {
    const marca = `${s.nombre} · ${so.obs}`;
    ins('solicitud', { empresa_id: raw(R(`emp_${so.emp.nit}`)), curso_id: raw(R(`cur_${k}${so.curso}`)), sede_id: raw(R(`sede_${k}`)),
      num_aspirantes: so.asp.length, observaciones: marca, estado_id: 1 },
      `sede_id = @sede_${k} AND observaciones = ${q(marca)}`);
    set(`sol_${k}${soi}`, `SELECT id FROM solicitud WHERE sede_id = @sede_${k} AND observaciones = ${q(marca)}`);
    for (const a of so.asp) {
      docN++; telN++;
      const [n1, n2, a1, a2] = NOMBRES[a.n];
      const doc = String(1000000000 + docN * 7919);
      const mail = `${slug(n1)}.${slug(a1)}${docN}@mayzer.test`;
      const hash = hashBusqueda(doc);
      const nombreCompleto = [n1, n2, a1, a2].filter(Boolean).join(' ');
      ins('aspirante', {
        solicitud_id: raw(R(`sol_${k}${soi}`)), nombre1: n1, nombre2: n2, apellido1: a1, apellido2: a2, nombre_completo: nombreCompleto,
        tipo_documento: 'CC', numero_documento: raw(q(cifrar(doc))), numero_documento_hash: hash,
        email: raw(q(cifrar(mail))), telefono: raw(q(cifrar(`3${String(100000000 + telN * 1237).slice(0, 9)}`))),
        fecha_nacimiento: `${1980 + (docN % 25)}-0${1 + (docN % 9)}-1${docN % 9}`, estado_id: a.est,
        documento_pdf: `doc_0_demo${String(docN).padStart(4, '0')}.pdf`,
        motivo_rechazo: a.motivo || null,
        decision_por: a.est > 1 ? raw(R(`adm_${k}`)) : null, decision_en: a.est > 1 ? raw('NOW()') : null,
      }, `numero_documento_hash = ${q(hash)}`);
      set('asp', `SELECT id FROM aspirante WHERE numero_documento_hash = ${q(hash)} LIMIT 1`);
      ins('aspirante_medico', { aspirante_id: raw('@asp'), tipo_sangre: ['O+', 'A+', 'B+', 'O-', 'AB+'][docN % 5],
        eps: raw(q(cifrar('EPS Sanitas'))), arl: raw(q(cifrar('ARL Sura'))),
        antecedentes: raw(q(cifrar('Ninguno'))), medicamentos: raw(q(cifrar(docN % 4 === 0 ? 'Losartán 50 mg' : 'Ninguno'))) },
        'aspirante_id = @asp');
      ins('aspirante_contacto_emergencia', { aspirante_id: raw('@asp'), nombre: 'Contacto de emergencia', telefono: '3007654321',
        telefono_emergencia2: null, telefono_emergencia3: null }, 'aspirante_id = @asp');
      ins('aspirante_laboral', { aspirante_id: raw('@asp'), empresa_id: raw(R(`emp_${so.emp.nit}`)),
        nivel_academico: ['Técnico', 'Tecnólogo', 'Bachillerato'][docN % 3], cargo: 'Operario', area_trabajo: 'Operaciones',
        sector: ['Construcción', 'Agroindustrial', 'Energía'][docN % 3], vinculacion: 'Contrato laboral' }, 'aspirante_id = @asp');
      if (a.grupo) {
        ins('inscripcion', { aspirante_id: raw('@asp'), grupo_id: raw(R(`grp_${k}${a.grupo}`)), estado_id: a.ins },
          `aspirante_id = @asp AND grupo_id = @grp_${k}${a.grupo}`);
      }
    }
  }
  ins('correo_log', { aspirante_id: null, empresa_id: raw(R(`emp_${EMPRESAS[si % 3].nit}`)), enviado_por: raw(R(`adm_${k}`)), tipo_id: 5,
    destinatario: `c***@${EMPRESAS[si % 3].nit}.test`, asunto: 'Información de solicitud (demostración)',   // correo_log guarda el correo enmascarado
    cuerpo: 'Su solicitud se encuentra en revisión.', estado: 'ENVIADO', error_msg: null },
    `destinatario = 'c***@${EMPRESAS[si % 3].nit}.test' AND asunto = 'Información de solicitud (demostración)'`);
  ins('auditoria_log', { tabla: 'solicitud', operacion: 'CREATE', registro_id: raw(R(`sol_${k}0`)), usuario_id: raw(R(`adm_${k}`)),
    sede_id: raw(R(`sede_${k}`)), dato_antes: null, dato_despues: raw(`JSON_OBJECT('sede', ${q(s.nombre)}, 'origen', 'seed')`),
    ip_origen: '127.0.0.1', user_agent: 'Seed/MAYZER' }, `sede_id = @sede_${k} AND user_agent = 'Seed/MAYZER'`);
  w();
}

fs.writeFileSync(path.join(__dirname, '../seed.sql'), out.join('\n') + '\n', 'utf8');
console.log('seed.sql generado:', out.length, 'líneas');
