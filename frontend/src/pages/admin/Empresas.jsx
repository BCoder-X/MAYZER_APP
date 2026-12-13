import DirectorioEntidades from '../../components/empresas/DirectorioEntidades.jsx';

// Empresas e independientes que han solicitado formación. Las instituciones tienen su propio módulo.
export default function Empresas() {
  return (
    <DirectorioEntidades
      tipos="empresa,persona"
      entidad="Empresa"
      descripcion="Empresas e independientes registrados mediante el formulario público"
      tituloTarjeta="Directorio de empresas"
      textoVacio="Sin empresas registradas"
      icono="building"
    />
  );
}
