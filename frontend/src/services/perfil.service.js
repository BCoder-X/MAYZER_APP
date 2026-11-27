import api from './api';

// Perfil del usuario autenticado. El backend toma la identidad de la sesión:
// nunca se envía un id de usuario.
const PerfilService = {
  obtener:         ()      => api.get('/perfil'),
  actualizar:      (datos) => api.patch('/perfil', datos),
  cambiarPassword: (datos) => api.post('/perfil/password', datos),
};

export default PerfilService;
