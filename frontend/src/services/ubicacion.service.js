import api from './api';

// Listados de países y ciudades. Lectura: ADMIN y SUPERVISOR. Escritura: solo ADMIN.
const UbicacionService = {
  listarPaises: () => api.get('/ubicaciones/paises'),
  crearPais:    (nombre) => api.post('/ubicaciones/paises', { nombre }),
  editarPais:   (id, nombre) => api.put(`/ubicaciones/paises/${id}`, { nombre }),
  eliminarPais: (id) => api.delete(`/ubicaciones/paises/${id}`),

  // paisId opcional: solo las ciudades de ese país.
  listarCiudades: (paisId) => api.get('/ubicaciones/ciudades', { params: paisId ? { pais_id: paisId } : {} }),
  crearCiudad:    ({ pais_id, nombre, departamento }) => api.post('/ubicaciones/ciudades', { pais_id, nombre, departamento }),
  editarCiudad:   (id, { pais_id, nombre, departamento }) => api.put(`/ubicaciones/ciudades/${id}`, { pais_id, nombre, departamento }),
  eliminarCiudad: (id) => api.delete(`/ubicaciones/ciudades/${id}`),
};

export default UbicacionService;
