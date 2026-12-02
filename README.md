# MAMBA WEB

Web pública para consultar repertorios musicales, categorías, tandas y artistas. La primera etapa está construida con HTML, CSS y JavaScript nativo, sin conexión a servicios externos ni autenticación.

## Ejecutar localmente

Desde la carpeta del proyecto, iniciá un servidor estático:

```sh
python3 -m http.server 8000
```

Después abrí <http://localhost:8000>.

## Estructura

- `index.html`: estructura de la aplicación y navegación.
- `assets/css/styles.css`: estilos, tema oscuro y diseño responsive.
- `assets/js/main.js`: navegación, búsqueda y coordinación de vistas.
- `assets/js/ui.js`: presentación de tarjetas, resultados y estados vacíos.
- `assets/js/data.js`: acceso provisional al catálogo público vacío.
- `docs/data-model.md`: propuesta provisional para organizar el catálogo y su procedencia.

## Estructura de datos

El catálogo local conserva colecciones vacías hasta que termine la auditoría de Google Takeout. La estructura propuesta separa canciones, artistas, categorías y géneros de las relaciones ordenadas de repertorios y tandas, y permite asociar referencias a los archivos originales. El modelo todavía no es definitivo y no implica que la importación haya comenzado.

Consultá la [propuesta de modelo de datos](./docs/data-model.md) antes de incorporar contenido.

## GitHub Pages

La página y sus recursos usan rutas relativas (`./assets/...`) para funcionar tanto en un dominio raíz como en una ruta de proyecto de GitHub Pages. Para publicar más adelante, se puede configurar Pages desde **Settings → Pages** para servir la rama y carpeta raíz del sitio. Esta versión no está publicada ni incluye una automatización de despliegue.

El catálogo está vacío intencionalmente. La conexión a Supabase, el modelo definitivo de datos y la administración privada se implementarán en etapas posteriores.
