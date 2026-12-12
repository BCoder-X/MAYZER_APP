import api from './api';

// Formularios públicos (sin sesión): se guardan en el servidor y los atiende el Supervisor.
export const ContactoPublicoService = {
  planes:     ()      => api.get('/public/planes'),
  comercial:  (datos) => api.post('/public/contacto/comercial', datos),
  soporte:    (datos) => api.post('/public/contacto/soporte', datos),
};

// Bandeja del Supervisor.
const ContactoService = {
  listar:       (params) => api.get('/contactos', { params }),
  cambiarEstado: (id, estado) => api.patch(`/contactos/${id}/estado`, { estado }),
};

export default ContactoService;
