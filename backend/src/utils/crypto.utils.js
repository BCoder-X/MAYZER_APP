/**
 * Cifrado de datos sensibles (documento, correo, teléfono, datos médicos).
 *
 * Formatos reconocidos (se validan con expresiones estrictas ANTES de descifrar):
 *
 *   v2 (actual, AES-256-GCM, con autenticación e integridad):
 *       enc:v2:<iv 12 B en hex>:<tag 16 B en hex>:<texto cifrado en hex>
 *
 *   v1 (heredado, AES-256-CBC, sin autenticación; solo se LEE, nunca se escribe):
 *       <iv 16 B en hex>:<texto cifrado en hex>
 *
 *   Texto plano heredado: cualquier valor que no tenga forma de dato cifrado.
 *       Se devuelve tal cual (si CRYPTO_PERMITIR_TEXTO_PLANO != 'false') y se marca
 *       como `plano_heredado` para poder migrarlo con scripts/cifrar_legado.js.
 *
 *   Corrupto: tiene forma de dato cifrado pero no se puede descifrar (clave distinta,
 *       dato alterado o truncado) o los bytes no son UTF-8 válido. NUNCA se
 *       convierte en cadena vacía: el llamador recibe `estado: 'corrupto'`.
 *
 * Los registros NO incluyen nunca el valor (ni cifrado ni en claro): solo etiqueta,
 * estado y longitud.
 */
const crypto = require('crypto');

const ALG_V2 = 'aes-256-gcm';
const ALG_V1 = 'aes-256-cbc';
const PREFIJO_V2 = 'enc:v2:';

const RE_V2 = /^enc:v2:([0-9a-f]{24}):([0-9a-f]{32}):([0-9a-f]*)$/i;
const RE_V1 = /^([0-9a-f]{32}):([0-9a-f]{32,})$/i;       // texto cifrado: múltiplo de 16 B
const RE_PARECE_CIFRADO = /^(?:enc:v\d+:|[0-9a-f]{32}:)/i; // intentó ser cifrado: si no valida, es corrupto

const CLAVES_PLACEHOLDER = new Set([
  'cambia_esto_por_una_clave_de_al_menos_32_caracteres',
  'cambiar_clave_32_chars_produccion',
  'mayzer_dev_key_no_usar_produccion',
]);

/** Clave de DEMOSTRACIÓN usada por database/seed.sql. Pública a propósito: NO usar en producción. */
const CLAVE_DEMO = 'mayzer-demo-key-solo-pruebas-0001';

const esProduccion = () => process.env.NODE_ENV === 'production';

let _clave = null;
let _claveOrigen = null;

function validarConfiguracion() {
  const raw = process.env.ENCRYPTION_KEY;
  if (!raw) {
    if (esProduccion()) {
      throw new Error('[crypto] ENCRYPTION_KEY no definida. Es obligatoria en producción.');
    }
    return { ok: true, aviso: 'ENCRYPTION_KEY no definida: se usa la clave de DEMOSTRACIÓN (solo desarrollo/pruebas).' };
  }
  const bytes = Buffer.byteLength(raw, 'utf8');
  if (esProduccion()) {
    if (bytes < 32) throw new Error('[crypto] ENCRYPTION_KEY debe tener al menos 32 caracteres en producción.');
    if (CLAVES_PLACEHOLDER.has(raw) || raw === CLAVE_DEMO) {
      throw new Error('[crypto] ENCRYPTION_KEY es una clave de ejemplo/demostración. Define una clave propia en producción.');
    }
  }
  return { ok: true, aviso: bytes < 32 ? 'ENCRYPTION_KEY tiene menos de 32 bytes: se rellena con ceros (clave débil).' : null };
}

function obtenerClave() {
  const raw = process.env.ENCRYPTION_KEY || null;
  if (_clave && _claveOrigen === (raw || CLAVE_DEMO)) return _clave;
  const estado = validarConfiguracion();           // lanza en producción si es inválida
  if (estado.aviso) console.warn('[crypto] ADVERTENCIA:', estado.aviso);
  // Derivación heredada (se conserva para poder leer los datos ya cifrados):
  // los primeros 32 bytes UTF-8 de la clave, rellenados con ceros.
  const k = Buffer.alloc(32);
  Buffer.from(raw || CLAVE_DEMO, 'utf8').copy(k);
  _clave = k;
  _claveOrigen = raw || CLAVE_DEMO;
  return _clave;
}

// ── Registro sin datos sensibles ─────────────────────────────────────────
const contadores = new Map();   // "tipo|etiqueta" → { n, ultimoLog }
function registrarProblema(tipo, etiqueta, longitud) {
  const k = `${tipo}|${etiqueta || '?'}`;
  const c = contadores.get(k) || { n: 0, ultimoLog: 0 };
  c.n += 1;
  const ahora = Date.now();
  if (ahora - c.ultimoLog > 60_000) {
    c.ultimoLog = ahora;
    console.warn(`[crypto] ${tipo} en campo "${etiqueta || '?'}" (longitud ${longitud}; ${c.n} ocurrencia(s) desde el último aviso)`);
    c.n = 0;
  }
  contadores.set(k, c);
}

// ── Utilidades ───────────────────────────────────────────────────────────
function aTexto(valor) {
  if (Buffer.isBuffer(valor)) {
    try { return new TextDecoder('utf-8', { fatal: true }).decode(valor); }   // UTF-8, nunca 'binary'/latin1
    catch { return null; }
  }
  return String(valor);
}

function cifrar(texto) {
  if (texto === null || texto === undefined) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv(ALG_V2, obtenerClave(), iv, { authTagLength: 16 });
  const ct = Buffer.concat([cipher.update(String(texto), 'utf8'), cipher.final()]);
  return `${PREFIJO_V2}${iv.toString('hex')}:${cipher.getAuthTag().toString('hex')}:${ct.toString('hex')}`;
}

/** Clasifica un valor almacenado sin descifrarlo. */
function formatoDe(valor) {
  if (valor === null || valor === undefined) return 'nulo';
  const t = aTexto(valor);
  if (t === null) return 'corrupto';
  if (t === '') return 'vacio';
  if (RE_V2.test(t)) return 'v2';
  if (RE_V1.test(t)) return 'v1';
  if (RE_PARECE_CIFRADO.test(t)) return 'corrupto';
  return 'plano';
}

/**
 * Descifra un valor y dice qué era.
 * @returns {{estado: 'nulo'|'vacio'|'ok_v2'|'ok_v1'|'plano_heredado'|'corrupto', valor: string|null}}
 */
function descifrarDetallado(valor, etiqueta = '') {
  const formato = formatoDe(valor);
  const largo = valor === null || valor === undefined ? 0 : Buffer.byteLength(Buffer.isBuffer(valor) ? valor : String(valor));
  switch (formato) {
    case 'nulo':   return { estado: 'nulo',  valor: null };
    case 'vacio':  return { estado: 'vacio', valor: '' };
    case 'plano': {
      if (process.env.CRYPTO_PERMITIR_TEXTO_PLANO === 'false') {
        registrarProblema('texto plano no permitido', etiqueta, largo);
        return { estado: 'corrupto', valor: null };
      }
      registrarProblema('valor heredado en texto plano', etiqueta, largo);
      return { estado: 'plano_heredado', valor: aTexto(valor) };
    }
    case 'corrupto':
      registrarProblema('formato cifrado inválido', etiqueta, largo);
      return { estado: 'corrupto', valor: null };
    default: break;
  }

  const t = aTexto(valor);
  try {
    let plano;
    if (formato === 'v2') {
      const [, ivHex, tagHex, ctHex] = RE_V2.exec(t);
      const d = crypto.createDecipheriv(ALG_V2, obtenerClave(), Buffer.from(ivHex, 'hex'), { authTagLength: 16 });
      d.setAuthTag(Buffer.from(tagHex, 'hex'));
      plano = Buffer.concat([d.update(Buffer.from(ctHex, 'hex')), d.final()]);
    } else {
      const [, ivHex, ctHex] = RE_V1.exec(t);
      if (ctHex.length % 32 !== 0) throw new Error('longitud de bloque inválida');
      const d = crypto.createDecipheriv(ALG_V1, obtenerClave(), Buffer.from(ivHex, 'hex'));
      plano = Buffer.concat([d.update(Buffer.from(ctHex, 'hex')), d.final()]);
    }
    // CBC no autentica: un resultado que no sea UTF-8 válido indica clave errónea/dato dañado.
    const texto = new TextDecoder('utf-8', { fatal: true }).decode(plano);
    return { estado: formato === 'v2' ? 'ok_v2' : 'ok_v1', valor: texto };
  } catch {
    registrarProblema(formato === 'v2' ? 'fallo de autenticación GCM (clave distinta o dato alterado)' : 'fallo al descifrar CBC', etiqueta, largo);
    return { estado: 'corrupto', valor: null };
  }
}

/** Compatibilidad: devuelve el texto en claro o null (nulo, vacío o corrupto). Preferir descifrarDetallado/descifrarCampos. */
function descifrar(valor, etiqueta = '') {
  const r = descifrarDetallado(valor, etiqueta);
  return r.estado === 'vacio' ? null : r.valor;
}

/**
 * Descifra varios campos de una fila.
 * Un campo corrupto queda en `null` (no en '') y se lista en `campos_ilegibles`.
 * @param {object} fila
 * @param {Object<string,string>} mapa  { nombreSalida: nombreColumnaEnFila }
 */
function descifrarCampos(fila, mapa) {
  const salida = {};
  const ilegibles = [];
  for (const [salidaKey, col] of Object.entries(mapa)) {
    const r = descifrarDetallado(fila[col], col);
    if (r.estado === 'corrupto') { salida[salidaKey] = null; ilegibles.push(salidaKey); }
    else salida[salidaKey] = r.valor ?? null;
  }
  return { ...salida, campos_ilegibles: ilegibles };
}

/** HMAC-SHA256 determinístico para búsqueda exacta (no reversible). Mismo cálculo que en versiones anteriores. */
function hashBusqueda(texto) {
  if (texto === null || texto === undefined) return null;
  const normalizado = String(texto).trim().toUpperCase();
  if (!normalizado) return null;
  return crypto.createHmac('sha256', obtenerClave()).update(normalizado).digest('hex');
}

/** Columnas sensibles de una fila que une aspirante + aspirante_medico (listados por grupo e informes). */
const CAMPOS_ASPIRANTE_COMPLETO = {
  numero_documento: 'numero_documento', email: 'email', telefono: 'telefono',
  medico_eps: 'medico_eps', medico_arl: 'medico_arl',
  medico_antecedentes: 'medico_antecedentes', medico_medicamentos: 'medico_medicamentos',
};

module.exports = {
  CAMPOS_ASPIRANTE_COMPLETO,
  cifrar, descifrar, descifrarDetallado, descifrarCampos, formatoDe, hashBusqueda,
  validarConfiguracion, CLAVE_DEMO, PREFIJO_V2,
};
