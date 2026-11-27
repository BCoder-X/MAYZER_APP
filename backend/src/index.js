require('dotenv').config({ quiet: true });
const { mayzerVersion: version } = require('../package.json');
const { validarConfiguracion } = require('./utils/crypto.utils');

const esProduccion = process.env.NODE_ENV === 'production';
const ENV_REQUERIDAS = ['JWT_SECRET'];
const faltantes = ENV_REQUERIDAS.filter(k => !process.env[k]);
if (faltantes.length) {
  console.error('\n❌ ERROR: Variables de entorno faltantes:', faltantes.join(', '));
  console.error('   Crea el archivo  backend/.env  basándote en  backend/.env.example\n');
  process.exit(1);
}

// En producción no se aceptan secretos de ejemplo ni cortos (se comprueba al arrancar, sin imprimir su valor).
const SECRETOS_EJEMPLO = new Set([
  'cambia_esto_por_un_secreto_largo_y_aleatorio', 'cambiar_en_produccion_32_chars!!',
]);
try {
  if (esProduccion) {
    if (process.env.JWT_SECRET.length < 32 || SECRETOS_EJEMPLO.has(process.env.JWT_SECRET)) {
      throw new Error('JWT_SECRET debe ser un secreto propio de al menos 32 caracteres en producción.');
    }
    if (!process.env.FRONTEND_URL) throw new Error('FRONTEND_URL es obligatoria en producción (origen permitido por CORS).');
  }
  validarConfiguracion();   // lanza si ENCRYPTION_KEY falta o es de ejemplo en producción
} catch (e) {
  console.error('\n❌ CONFIGURACIÓN INSEGURA:', e.message, '\n');
  process.exit(1);
}

const express      = require('express');
const cookieParser = require('cookie-parser');
const cors       = require('cors');
const helmet     = require('helmet');
const compression = require('compression');
const { testConnection, pool } = require('./config/db');

const routes = require('./routes');

const app = express();
const PORT = process.env.PORT || 3001;

// Detrás de Nginx: TRUST_PROXY=1 hace que req.ip sea la IP real del cliente
// (necesario para los limitadores de peticiones y la auditoría).
if (process.env.TRUST_PROXY) {
  const n = Number(process.env.TRUST_PROXY);
  app.set('trust proxy', Number.isNaN(n) ? process.env.TRUST_PROXY : n);
}

app.use(helmet({
  contentSecurityPolicy: false,
}));

app.use(compression({
  level: 6,
  threshold: 1024,
}));

app.use(cors({
  origin: process.env.FRONTEND_URL || 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());
// Express 5: req.body queda undefined si la petición no trae cuerpo; los controladores lo desestructuran.
app.use((req, _res, next) => { if (req.body === undefined) req.body = {}; next(); });

// Los parámetros de consulta repetidos (?estado=a&estado=b) llegan como arreglo y desbordan consultas
// pensadas para texto: se conserva el último valor, igual que haría un valor único.
app.use((req, _res, next) => {
  // En Express 5 `req.query` es un getter que se vuelve a analizar en cada acceso: hay que fijar el resultado.
  const consulta = { ...req.query };
  for (const k of Object.keys(consulta)) {
    if (Array.isArray(consulta[k])) consulta[k] = consulta[k][consulta[k].length - 1];
  }
  Object.defineProperty(req, 'query', { value: consulta, writable: true, configurable: true, enumerable: true });
  next();
});

// Las respuestas de la API contienen datos personales y de sesión: que ningún navegador ni proxy las guarde.
app.use('/api', (_req, res, next) => { res.setHeader('Cache-Control', 'no-store'); next(); });

routes.forEach(({ path, router }) => app.use(path, router));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', sistema: 'MAYZER · Gestión Integral de Cursos', version });
});

app.use((err, req, res, next) => {
  console.error('Error:', err.message);
  const status = err.status || 500;
  res.status(status).json({
    error: status === 500 ? 'Error interno del servidor' : err.message,
  });
});

app.use((req, res) => {
  res.status(404).json({ error: 'Ruta no encontrada' });
});

let server;

// Las cuentas de demostración (seed.sql, bloque 2) tienen una contraseña pública: no deben existir en producción.
async function verificarSinDatosDemo() {
  if (!esProduccion || process.env.MAYZER_PERMITIR_DEMO === 'true') return;
  const [[{ n }]] = await pool.query("SELECT COUNT(*) AS n FROM usuario WHERE email LIKE '%@mayzer.test'");
  if (n > 0) {
    console.error('\n❌ Se detectaron cuentas de demostración (@mayzer.test) con contraseña pública en una base de producción.');
    console.error('   Elimínalas, o para una demo controlada define MAYZER_PERMITIR_DEMO=true.\n');
    process.exit(1);
  }
}

async function start() {
  await testConnection();
  await verificarSinDatosDemo();
  server = app.listen(PORT, () => {
    console.log(`✅ Mayzer corriendo en http://localhost:${PORT}`);
    console.log(`   Entorno: ${process.env.NODE_ENV || 'development'}`);
  });
  // Node cierra por defecto las conexiones inactivas a los 5 s; el proxy de Vite/nginx puede reutilizar
  // una justo entonces y recibir «read ECONNRESET». Se alarga por encima del de esos clientes.
  server.keepAliveTimeout = 65_000;
  server.headersTimeout   = 66_000;
}

start();

function shutdown(signal) {
  console.log(`\n[${signal}] Cerrando servidor ordenadamente...`);
  if (!server) return process.exit(0);
  server.close(() => {
    console.log('✅ Servidor cerrado.');
    process.exit(0);
  });
  setTimeout(() => { console.error('⚠️  Forzando salida.'); process.exit(1); }, 10_000);
}

// Si el proceso muere por un error no capturado, que quede la traza completa en la consola
// (sin esto, el síntoma visible es solo «ECONNRESET» en el proxy). No cambia el comportamiento.
process.on('uncaughtExceptionMonitor', (err, origen) => console.error(`[FATAL ${origen}]`, err?.stack || err));

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT',  () => shutdown('SIGINT'));
