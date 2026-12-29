const administratorRoutes = new Set([
  "administracion",
  "admin-cancion",
  "agregar-cancion",
]);

export function canAccessRoute(route, isAdministrator) {
  return !administratorRoutes.has(route) || isAdministrator === true;
}
