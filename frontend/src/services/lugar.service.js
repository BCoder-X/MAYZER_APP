import api from './api';

// Catálogo de lugares de la sede del usuario (ADMIN). La sede la impone el backend.
const LugarService = {
  // todos: true => incluye los desactivados
  listar: ({ todos = false, q } = {}) =>
    api.get('/lugares', { params: { ...(todos ? { todos: 1 } : {}), ...(q ? { q } : {}) } }),

  recientes: (limit = 5) => api.get('/lugares/recientes', { params: { limit } }),

  crear: ({ nombre, direccion, capacidad }) => api.post('/lugares', { nombre, direccion, capacidad }),

  activar: (id) => api.patch(`/lugares/${id}/activar`),

  desactivar: (id) => api.patch(`/lugares/${id}/desactivar`),

  eliminar: (id) => api.delete(`/lugares/${id}`),
};

export default LugarService;
