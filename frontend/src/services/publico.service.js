
import api from './api';

const PublicoService = {
  // Los cursos son propios de cada sede.
  listarCursos: (sedeId) => api.get('/public/cursos', { params: { sede_id: sedeId } }),

  listarCiudades: () => api.get('/public/ciudades'),

  // Ciudades que tienen sedes activas, y sedes de una ciudad (login y formulario).
  listarCiudadesConSedes: () => api.get('/public/ciudades', { params: { con_sedes: 1 } }),
  listarSedes: (ciudadId) => api.get('/public/sedes', { params: { ciudad_id: ciudadId } }),

  enviarSolicitud: (formData) =>
    api.post('/public/solicitud', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
};

export default PublicoService;
