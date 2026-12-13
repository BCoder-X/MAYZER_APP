import DirectorioEntidades from '../../components/empresas/DirectorioEntidades.jsx';

// Instituciones (antes «Grupo SENA») que han solicitado formación desde el formulario público.
export default function Instituciones() {
  return (
    <DirectorioEntidades
      tipos="institucion"
      entidad="Institución"
      descripcion="Instituciones registradas mediante el formulario público"
      tituloTarjeta="Directorio de instituciones"
      textoVacio="Sin instituciones registradas"
      icono="award"
    />
  );
}
