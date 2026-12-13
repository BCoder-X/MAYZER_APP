import api from './api';

// Formulario público de contacto COMERCIAL (sin sesión): se guarda en el servidor y lo atiende el Supervisor.
// (El reporte de problemas ya no es público: ver reporteProblema.service.js.)
export const ContactoPublicoService = {
  planes:     ()      => api.get('/public/planes'),
  comercial:  (datos) => api.post('/public/contacto/comercial', datos),
};

// Bandeja del Supervisor.
const ContactoService = {
  listar:       (params) => api.get('/contactos', { params }),
  cambiarEstado: (id, estado) => api.patch(`/contactos/${id}/estado`, { estado }),
};

export default ContactoService;
