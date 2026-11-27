const path = require('path');

// Identidad corporativa de la plataforma (única fuente para correos y reportes).
// El logo es el mismo ICON_MAYZER del frontend (copia optimizada de 128 px para
// poder incrustarlo en correos y PDF sin depender de ninguna URL pública).
module.exports = {
  NOMBRE:   'MAYZER',
  ESLOGAN:  'Gestión Integral de Cursos',
  COLOR:    '#FF6719',
  LOGO_PATH: path.join(__dirname, '../assets/mayzer-logo.png'),
};
