
module.exports = [
  { path: '/api/public',          router: require('./public.routes')         },

  { path: '/api/auth',            router: require('./auth.routes')            },
  { path: '/api/perfil',          router: require('./perfil.routes')          },

  { path: '/api/solicitudes',     router: require('./solicitud.routes')       },
  { path: '/api/aspirantes',      router: require('./aspirante.routes')       },
  { path: '/api/cursos',          router: require('./curso.routes')           },
  { path: '/api/instructores',    router: require('./instructor.routes')      },
  { path: '/api/grupos',          router: require('./grupo.routes')           },
  { path: '/api/eventos',         router: require('./evento.routes')          },
  { path: '/api/reportes',        router: require('./reporte.routes')         },
  { path: '/api/sedes',            router: require('./sede.routes')             },
  { path: '/api/auditoria',        router: require('./auditoria.routes')        },
  { path: '/api/respaldos',        router: require('./respaldo.routes')         },
  { path: '/api/documentos',        router: require('./documento.routes')        },
  { path: '/api/empresas',        router: require('./empresa.routes')         },
  { path: '/api/lugares',         router: require('./lugar.routes')           },
  { path: '/api/admin-usuarios',  router: require('./usuario-admin.routes')  },
  { path: '/api/ubicaciones',    router: require('./ubicacion.routes')     },
  { path: '/api/companias',      router: require('./compania.routes')       },
  { path: '/api/planes',         router: require('./plan.routes')           },
  { path: '/api/reportes-problema', router: require('./reporteProblema.routes') },
  { path: '/api/mi-compania',    router: require('./empresarial.routes')    },
  { path: '/api/contactos',      router: require('./contacto.routes')       },
];
