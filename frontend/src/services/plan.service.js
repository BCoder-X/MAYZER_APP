import api from './api';

// Planes y paquetes personalizados — solo SUPERVISOR. Los cambios se reflejan al instante en la web pública.
const PlanService = {
  listar:     ()               => api.get('/planes'),
  crear:      (datos)          => api.post('/planes', datos),
  actualizar: (codigo, datos)  => api.patch(`/planes/${encodeURIComponent(codigo)}`, datos),
  eliminar:   (codigo)         => api.delete(`/planes/${encodeURIComponent(codigo)}`),
};

export default PlanService;
