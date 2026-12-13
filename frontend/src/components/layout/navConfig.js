
export const NAV_ADMIN = [
  { group: 'PRINCIPAL', items: [
    { to: '/inicio',       icon: 'home',      label: 'Inicio' },
  ]},
  { group: 'GESTIÓN', items: [
    { to: '/solicitudes',  icon: 'clipboard', label: 'Solicitudes' },
    { to: '/empresas',     icon: 'building',  label: 'Empresas' },
    { to: '/instituciones', icon: 'award',    label: 'Instituciones' },
    { to: '/aspirantes',   icon: 'user',      label: 'Aspirantes' },
    { to: '/grupos',       icon: 'users',     label: 'Grupos' },
  ]},
  { group: 'ACADÉMICO', items: [
    { to: '/cursos',       icon: 'book',      label: 'Cursos' },
    { to: '/instructores', icon: 'teacher',   label: 'Instructores' },
    { to: '/calendario',   icon: 'calendar',  label: 'Calendario' },
  ]},
  { group: 'HERRAMIENTAS', items: [
    { to: '/reportes',     icon: 'chart',     label: 'Reportes' },
  ]},
  { group: 'AYUDA', items: [
    { to: '/reportar-problema', icon: 'alert-circle', label: 'Reportar problema' },
    { to: '/acerca-de',    icon: 'info',      label: 'Acerca de' },
  ]},
];

export const NAV_INSTRUCTOR = [
  { group: 'MI PANEL', items: [
    { to: '/inicio',     icon: 'home',     label: 'Inicio' },
    { to: '/calendario', icon: 'calendar', label: 'Calendario' },
    { to: '/grupos',     icon: 'users',    label: 'Mis grupos' },
  ]},
  { group: 'AYUDA', items: [
    { to: '/reportar-problema', icon: 'alert-circle', label: 'Reportar problema' },
  ]},
];

export const NAV_GERENTE = [
  { group: 'SUPERVISIÓN', items: [
    { to: '/inicio', icon: 'building', label: 'Mi compañía' },
  ]},
];

export const NAV_SUPERVISOR = [
  { group: 'PANEL', items: [
    { to: '/inicio',          icon: 'home',   label: 'Inicio' },
    { to: '/companias',       icon: 'building', label: 'Compañías' },
    { to: '/gestion-planes',  icon: 'award',  label: 'Planes y paquetes' },
    { to: '/administradores', icon: 'shield', label: 'Administradores' },
    { to: '/contactos',       icon: 'send',   label: 'Contactos' },
    { to: '/ubicaciones',     icon: 'globe',  label: 'Países y ciudades' },
    { to: '/respaldos',       icon: 'database', label: 'Respaldos' },
  ]},
];

export const PAGE_TITLES = {
  '/inicio':          { title: 'Inicio',          sub: 'Panel principal' },
  '/solicitudes':     { title: 'Solicitudes',      sub: 'Gestión de solicitudes de formación' },
  '/aspirantes':      { title: 'Aspirantes',       sub: 'Revisión y asignación de aspirantes' },
  '/grupos':          { title: 'Grupos',           sub: 'Grupos de formación activos' },
  '/cursos':          { title: 'Cursos',           sub: 'Catálogo de cursos' },
  '/instructores':    { title: 'Instructores',     sub: 'Equipo de instructores' },
  '/calendario':      { title: 'Calendario',       sub: 'Programación de clases' },
  '/reportes':        { title: 'Reportes',         sub: 'Estadísticas y exportaciones' },
  '/empresas':        { title: 'Empresas',         sub: 'Directorio de empresas e independientes' },
  '/instituciones':   { title: 'Instituciones',    sub: 'Directorio de instituciones registradas' },
  '/ubicaciones':     { title: 'Países y ciudades', sub: 'Listados de países y ciudades' },
  '/companias':       { title: 'Compañías',        sub: 'Clientes, planes y cuentas institucionales' },
  '/gestion-planes':  { title: 'Planes y paquetes', sub: 'Precios, características y paquetes personalizados' },
  '/reportar-problema': { title: 'Reportar un problema', sub: 'Cuéntanos qué ocurrió y lo revisaremos' },
  '/contactos':       { title: 'Contactos',        sub: 'Solicitudes comerciales y reportes de problemas' },
  '/administradores': { title: 'Administradores',  sub: 'Gestión de cuentas de administrador' },
  '/respaldos':       { title: 'Respaldos',        sub: 'Copias de seguridad de la base de datos' },
  '/acerca-de':       { title: 'Acerca de',        sub: 'Información general y legal' },
};
