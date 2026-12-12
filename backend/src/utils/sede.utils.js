const { CAT } = require('../config/db');

// ── Contexto de sede ─────────────────────────────────────────────────────────
// La sede de un usuario normal SIEMPRE sale de su identidad autenticada
// (req.usuario.sede_id, firmada en el JWT). Nunca de body/query/params.
// El SUPERVISOR tiene alcance global: puede, opcionalmente, acotar una
// consulta con ?sede_id=N (solo lecturas de listados).

const esSupervisor = (req) => req.usuario?.rol_id === CAT.rol.SUPERVISOR;

function enteroPositivo(valor) {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 ? n : null;
}

// { global, sedeId }  — sedeId null + global=true significa "todas las sedes"
function alcanceSede(req) {
  if (esSupervisor(req)) return { global: true, sedeId: enteroPositivo(req.query?.sede_id) };
  // Defensa en profundidad: quien no es SUPERVISOR y no tiene sede (p. ej. el GERENTE, cuyo ámbito es la
  // compañía) recibe un ámbito que no coincide con ninguna fila (id 0), nunca «sin filtro».
  return { global: false, sedeId: req.usuario.sede_id || 0 };
}

// Fragmento SQL " AND <columna> = ?" (y su parámetro). Vacío para el supervisor
// sin filtro. Pensado para concatenarse a un WHERE ya existente.
function filtroSede(req, columna, params) {
  const { sedeId } = alcanceSede(req);
  if (sedeId == null) return '';
  params.push(sedeId);
  return ` AND ${columna} = ?`;
}

// Sede sobre la que se ESCRIBE un recurso nuevo.
//  · ADMIN: la de su sesión (el body se ignora por completo).
//  · SUPERVISOR: debe indicarla explícitamente en el body.
function sedeParaEscritura(req, sedeBody) {
  if (esSupervisor(req)) return enteroPositivo(sedeBody);
  return req.usuario.sede_id || null;
}

// La sede opera solo si su administrador está activo. Se llama dentro de la misma
// transacción que cambia el estado de un administrador. Devuelve el estado resultante
// (true = activa). Si la sede pasa a inactiva se revocan las sesiones de sus usuarios.
async function sincronizarEstadoSede(conn, sedeId) {
  const [[{ n }]] = await conn.execute(
    'SELECT COUNT(*) AS n FROM usuario WHERE sede_id = ? AND rol_id = ? AND activo = 1',
    [sedeId, CAT.rol.ADMIN]
  );
  const activa = n > 0;
  await conn.execute('UPDATE sede SET activo = ? WHERE id = ?', [activa ? 1 : 0, sedeId]);
  if (!activa) {
    await conn.execute(
      `UPDATE refresh_tokens rt JOIN usuario u ON u.id = rt.usuario_id
       SET rt.revocado = 1 WHERE u.sede_id = ?`, [sedeId]);
  }
  return activa;
}

module.exports = { esSupervisor, alcanceSede, filtroSede, sedeParaEscritura, enteroPositivo, sincronizarEstadoSede };
