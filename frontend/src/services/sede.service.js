import api from './api';

const SedeService = {
  // ADMIN/INSTRUCTOR: solo su sede. SUPERVISOR: todas.
  listar: () => api.get('/sedes'),
};

export default SedeService;
