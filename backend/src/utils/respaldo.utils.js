const fs   = require('fs');
const path = require('path');

// Utilidades del módulo de respaldos (solo SUPERVISOR).
//
// Arquitectura: los respaldos NO los hace el backend. Los hace el contenedor «backup»
// (ver /backup/backup.sh), que comparte con el backend el volumen BACKUP_DIR:
//   · mayzer_<id>.json          metadatos de cada respaldo (los escribe «backup»)
//   · mayzer_<id>.tar.gz[.enc]  el respaldo (base de datos + documentos subidos)
//   · estado.json               latido y configuración del servicio «backup»
//   · solicitudes/*.solicitud   cola de respaldos manuales (los escribe el backend)
// El backend solo lee ese volumen, deja solicitudes y entrega archivos: nunca recibe la
// clave root de MySQL ni ejecuta mysqldump.

const RE_ID      = /^\d{8}_\d{6}$/;
const RE_META    = /^mayzer_(\d{8}_\d{6})\.json$/;
const RE_ARCHIVO = /^mayzer_\d{8}_\d{6}\.tar\.gz(\.enc)?$/;

const LATIDO_MAX_MS  = 90_000;   // el servicio escribe su latido cada ~10 s
const HORAS_ALERTA   = 26;       // se espera 1 respaldo diario + margen
const HORAS_CRITICO  = 48;
const MAX_LISTADO    = 60;
const ORDEN_NIVEL    = { ok: 0, alerta: 1, critico: 2 };

const dirRespaldos = () => process.env.BACKUP_DIR || '/app/backups';

const esIdValido = (id) => typeof id === 'string' && RE_ID.test(id);

function leerJson(ruta) {
  try { return JSON.parse(fs.readFileSync(ruta, 'utf8')); } catch { return null; }
}

// Metadatos de UN respaldo; null si no existe, está dañado o no corresponde a su id.
function leerMeta(dir, id) {
  if (!esIdValido(id)) return null;
  const meta = leerJson(path.join(dir, `mayzer_${id}.json`));
  return meta && meta.id === id ? meta : null;
}

function listarRespaldos(dir) {
  let nombres;
  try { nombres = fs.readdirSync(dir); } catch { return []; }
  return nombres
    .map((n) => RE_META.exec(n)?.[1])
    .filter(Boolean)
    .sort()
    .reverse()
    .slice(0, MAX_LISTADO)
    .map((id) => leerMeta(dir, id))
    .filter(Boolean);
}

const leerEstado = (dir) => leerJson(path.join(dir, 'estado.json'));

function servicioActivo(estado, ahora = Date.now()) {
  const t = Date.parse(estado?.latido);
  return Number.isFinite(t) && ahora - t <= LATIDO_MAX_MS;
}

// Ruta del archivo de un respaldo SOLO si los metadatos son válidos y el archivo existe.
// El nombre sale de una lista blanca (RE_ARCHIVO) y se exige que cuelgue directamente de `dir`.
function rutaDescargable(dir, meta) {
  if (!meta || meta.estado !== 'ok' || !RE_ARCHIVO.test(String(meta.archivo))) return null;
  const base = path.resolve(dir);
  const ruta = path.join(base, meta.archivo);
  if (path.dirname(ruta) !== base) return null;
  try { return fs.statSync(ruta).isFile() ? ruta : null; } catch { return null; }
}

function hayCola(dir) {
  try { return fs.readdirSync(path.join(dir, 'solicitudes')).some((n) => n.endsWith('.solicitud')); }
  catch { return false; }
}

// Deja una solicitud de respaldo manual para el servicio «backup». Escritura atómica
// (archivo temporal + rename) para que el servicio nunca lea un archivo a medias.
function crearSolicitud(dir, usuarioId) {
  const carpeta = path.join(dir, 'solicitudes');
  fs.mkdirSync(carpeta, { recursive: true });
  const base = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const tmp  = path.join(carpeta, `${base}.tmp`);
  fs.writeFileSync(tmp, `solicitado_por=${Number(usuarioId) || 0}\nsolicitado_en=${new Date().toISOString()}\n`);
  fs.renameSync(tmp, path.join(carpeta, `${base}.solicitud`));
}

function espacioDisco(dir) {
  try {
    const s = fs.statfsSync(dir);
    return { libre_bytes: Number(s.bavail) * Number(s.bsize), total_bytes: Number(s.blocks) * Number(s.bsize) };
  } catch { return null; }
}

// Semáforo de salud de los respaldos. Función pura (se prueba sin disco ni red).
//   ok       → servicio vivo y último respaldo verificado reciente
//   alerta   → hay que mirar (respaldo viejo, fallo reciente, poco disco)
//   critico  → no hay copia confiable o el servicio no responde
function evaluarSalud({ respaldos = [], estado = null, disco = null, ahora = Date.now() } = {}) {
  let nivel = 'ok';
  const mensajes = [];
  const subir = (n, m) => { if (ORDEN_NIVEL[n] > ORDEN_NIVEL[nivel]) nivel = n; mensajes.push(m); };

  if (!servicioActivo(estado, ahora)) {
    subir('critico', 'El servicio de respaldos no responde: no se están haciendo copias. Revisa el contenedor «backup» (docker compose ps).');
  }

  const ultimoOk = respaldos.find((r) => r.estado === 'ok' && r.verificado === true) || null;
  if (!ultimoOk) {
    subir('critico', 'Todavía no existe ningún respaldo verificado.');
  } else {
    const horas = (ahora - Date.parse(ultimoOk.creado)) / 3_600_000;
    if (horas > HORAS_CRITICO)      subir('critico', `El último respaldo verificado tiene más de ${HORAS_CRITICO} horas.`);
    else if (horas > HORAS_ALERTA)  subir('alerta',  `El último respaldo verificado tiene más de ${HORAS_ALERTA} horas; se espera uno cada día.`);
  }

  const reciente = respaldos[0];
  if (reciente && reciente !== ultimoOk) {
    if (reciente.estado !== 'ok')        subir('alerta', `El último intento de respaldo falló${reciente.error ? `: ${reciente.error}` : '.'}`);
    else if (!reciente.verificado)       subir('alerta', 'El respaldo más reciente no pasó la verificación; no confíes en él.');
  }

  if (disco && disco.total_bytes > 0) {
    const libreGB = disco.libre_bytes / 1024 ** 3;
    if (libreGB < 1 || disco.libre_bytes / disco.total_bytes < 0.1) {
      subir('alerta', 'Queda poco espacio en el disco de respaldos.');
    }
  }

  return {
    nivel,
    mensajes,
    ultimo_verificado: ultimoOk ? { id: ultimoOk.id, creado: ultimoOk.creado } : null,
  };
}

// Solo los campos que el navegador necesita (nunca rutas internas ni nombres de archivo).
function publicar(dir, meta) {
  return {
    id: meta.id,
    creado: meta.creado ?? null,
    origen: meta.origen ?? null,
    estado: meta.estado ?? 'error',
    verificado: meta.verificado === true,
    verificacion: meta.verificacion ?? null,
    tam_bytes: Number(meta.tam_bytes) || 0,
    sha256: meta.sha256 ?? null,
    tablas: Number(meta.tablas) || 0,
    filas: Number(meta.filas) || 0,
    documentos: Number(meta.documentos) || 0,
    cifrado: meta.cifrado === true,
    duracion_seg: Number(meta.duracion_seg) || 0,
    error: meta.error ?? null,
    descargable: rutaDescargable(dir, meta) !== null,
  };
}

module.exports = {
  dirRespaldos, esIdValido, leerMeta, listarRespaldos, leerEstado, servicioActivo,
  rutaDescargable, hayCola, crearSolicitud, espacioDisco, evaluarSalud, publicar,
  LATIDO_MAX_MS, HORAS_ALERTA, HORAS_CRITICO,
};
