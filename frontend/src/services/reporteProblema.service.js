import api from './api';

// Reportes de problemas desde el panel. El usuario solo envía { tipo, nota }: el servidor completa el resto.
const ReporteProblemaService = {
  crear:  (tipo, nota) => api.post('/reportes-problema', { tipo, nota }),
  mios:   ()           => api.get('/reportes-problema/mios'),
  // Bandeja del SUPERVISOR
  listar: (params)     => api.get('/reportes-problema', { params }),
  cambiarEstado: (id, estado) => api.patch(`/reportes-problema/${id}/estado`, { estado }),
};

export default ReporteProblemaService;
