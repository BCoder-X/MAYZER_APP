
import api from './api';

const AdminUsuarioService = {
  listar: () => api.get('/admin-usuarios'),

  crear: (datos) => api.post('/admin-usuarios', datos),

  toggleEstado: (id, accion) => api.patch(`/admin-usuarios/${id}/${accion}`),

  cambiarPassword: (id, contrasena) => api.patch(`/admin-usuarios/${id}/password`, { contrasena }),

  editarNombre: (id, nombre_completo) => api.patch(`/admin-usuarios/${id}/nombre`, { nombre_completo }),
};

export default AdminUsuarioService;
