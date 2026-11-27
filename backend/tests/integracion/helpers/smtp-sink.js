/**
 * Servidor SMTP SIMULADO para pruebas (no entrega nada a nadie).
 * Acepta AUTH, registra cada mensaje y permite simular fallos por destinatario:
 *   sink.permanente.add('a@x.test')            → 550 (rechazo definitivo)
 *   sink.transitorio.set('b@x.test', 2)        → 451 las 2 primeras veces, luego acepta
 *   sink.caido = true                          → corta la conexión (servidor no disponible)
 */
const net = require('net');

function decodificar(cuerpo, cte) {
  cte = (cte || '').toLowerCase();
  if (cte === 'base64') return Buffer.from(cuerpo.replace(/\s+/g, ''), 'base64');
  if (cte === 'quoted-printable') {
    const sinSaltos = cuerpo.replace(/=\r?\n/g, '');
    const bytes = [];
    for (let i = 0; i < sinSaltos.length; i++) {
      if (sinSaltos[i] === '=' && /^[0-9A-F]{2}$/i.test(sinSaltos.substr(i + 1, 2))) { bytes.push(parseInt(sinSaltos.substr(i + 1, 2), 16)); i += 2; }
      else bytes.push(...Buffer.from(sinSaltos[i], 'utf8'));
    }
    return Buffer.from(bytes);
  }
  return Buffer.from(cuerpo, 'utf8');
}

function decodificarPalabras(v) {
  return String(v).replace(/=\?UTF-8\?([QB])\?([^?]*)\?=\s*/gi, (_, tipo, txt) =>
    tipo.toUpperCase() === 'B' ? Buffer.from(txt, 'base64').toString('utf8')
      : decodificar(txt.replace(/_/g, ' '), 'quoted-printable').toString('utf8'));
}

function parsearCabeceras(txt) {
  const h = {};
  txt.replace(/\r?\n[ \t]+/g, ' ').split(/\r?\n/).forEach(l => {
    const i = l.indexOf(':'); if (i > 0) h[l.slice(0, i).toLowerCase()] = decodificarPalabras(l.slice(i + 1).trim());
  });
  return h;
}

// Aplana el árbol MIME en partes { tipo, cid, nombre, cuerpo:Buffer }
function parsearMime(raw, partes = []) {
  const corte = raw.search(/\r?\n\r?\n/);
  const cab = parsearCabeceras(raw.slice(0, corte));
  const cuerpo = raw.slice(corte).replace(/^\r?\n\r?\n/, '');
  const ct = cab['content-type'] || 'text/plain';
  const b = /boundary="?([^";]+)"?/i.exec(ct);
  if (/^multipart\//i.test(ct) && b) {
    cuerpo.split('--' + b[1]).slice(1).forEach(p => { if (!p.startsWith('--')) parsearMime(p.replace(/^\r?\n/, ''), partes); });
  } else {
    partes.push({
      tipo: ct.split(';')[0].trim().toLowerCase(),
      cid: (cab['content-id'] || '').replace(/[<>]/g, ''),
      disposicion: cab['content-disposition'] || '',
      cuerpo: decodificar(cuerpo, cab['content-transfer-encoding']),
    });
  }
  return { cab, partes };
}

function crearSink(puerto = 2525) {
  const sink = {
    mensajes: [], permanente: new Set(), transitorio: new Map(), caido: false, conexiones: 0,
    limpiar() { this.mensajes = []; this.transitorio.clear(); this.permanente.clear(); this.caido = false; this.conexiones = 0; },
    para(dest) { return this.mensajes.filter(m => m.para.includes(dest.toLowerCase())); },
  };
  const server = net.createServer((s) => {
    sink.conexiones++;
    if (sink.caido) { s.destroy(); return; }
    let buf = '', enData = false, de = '', para = [];
    s.write('220 sink ESMTP\r\n');
    s.on('error', () => {});
    s.on('data', (d) => {
      buf += d.toString('utf8');
      if (enData) {
        if (buf.includes('\r\n.\r\n')) {
          const raw = buf.slice(0, buf.indexOf('\r\n.\r\n')).replace(/\r\n\.\./g, '\r\n.');
          const { cab, partes } = parsearMime(raw);
          sink.mensajes.push({ de, para: para.slice(), raw, cab, partes });
          enData = false; buf = ''; s.write('250 2.0.0 aceptado\r\n');
        }
        return;
      }
      let i;
      while ((i = buf.indexOf('\r\n')) >= 0) {
        const l = buf.slice(0, i); buf = buf.slice(i + 2);
        if (/^EHLO|^HELO/i.test(l)) s.write('250-sink\r\n250 AUTH PLAIN LOGIN\r\n');
        else if (/^AUTH/i.test(l)) s.write('235 2.7.0 ok\r\n');
        else if (/^MAIL FROM/i.test(l)) { de = (/<([^>]*)>/.exec(l) || [])[1] || ''; para = []; s.write('250 ok\r\n'); }
        else if (/^RCPT TO/i.test(l)) {
          const d = ((/<([^>]*)>/.exec(l) || [])[1] || '').toLowerCase();
          if (sink.permanente.has(d)) { s.write(`550 5.1.1 <${d}>: buzón inexistente\r\n`); }
          else if ((sink.transitorio.get(d) || 0) > 0) { sink.transitorio.set(d, sink.transitorio.get(d) - 1); s.write('451 4.3.0 intente más tarde\r\n'); }
          else { para.push(d); s.write('250 ok\r\n'); }
        }
        else if (/^DATA/i.test(l)) { if (!para.length) s.write('554 sin destinatarios\r\n'); else { s.write('354 envíe\r\n'); enData = true; break; } }
        else if (/^RSET/i.test(l)) { para = []; s.write('250 ok\r\n'); }
        else if (/^QUIT/i.test(l)) { s.write('221 adiós\r\n'); s.end(); }
        else s.write('250 ok\r\n');
      }
    });
  });
  sink.iniciar = () => new Promise(r => server.listen(puerto, '127.0.0.1', r));
  sink.detener = () => new Promise(r => server.close(r));
  return sink;
}

module.exports = { crearSink };
