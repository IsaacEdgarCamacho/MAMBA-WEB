# MAMBA WEB

Aplicación web pública para consultar letras y acordes, repertorios, categorías y artistas.

Versión 1.1 utiliza HTML, CSS y JavaScript nativo. La biblioteca consulta Supabase y mantiene el catálogo JSON y los archivos `.cho` locales como respaldo de transición.

## Ejecutar localmente

```sh
python3 -m http.server 8000
```

Abrir `http://localhost:8000`.

## Estructura

- `index.html`: aplicación, navegación y vistas.
- `assets/css/styles.css`: identidad visual y diseño responsive.
- `assets/data/catalog.json`: índice local del catálogo.
- `assets/songs/*.cho`: contenido original de cada canción en ChordPro.
- `assets/js/main.js`: navegación y coordinación de vistas.
- `assets/js/catalog/`: carga y consulta del catálogo.
- `assets/js/chordpro/`: análisis ChordPro, transposición y diagramas.
- `assets/js/ui.js`: presentación de listas y estados.
- `docs/chordpro-format.md`: formato y procedimiento de carga manual.

## Administración y persistencia

Los administradores pueden iniciar sesión desde el control **Administrar**:

1. Completar metadatos, letra y acordes.
2. Elegir borrador, publicado o archivado.
3. Elegir **Guardar canción** o **Guardar cambios**.
4. Para editar una canción abierta, usar **Editar**.
5. Publicar, archivar o eliminar desde la ficha cuando exista la sesión administrativa.

El almacenamiento permanente utiliza Supabase. El flujo completo está documentado en [docs/supabase-setup.md](./docs/supabase-setup.md).

## Formato mínimo

```text
{title: Título}
{artist: Nombre del artista}
{genre: Género}
{category: Categoría}
{key: C}
{tuning: E A D G B E}
{capo: Sin capo}

{start_of_verse}
[C]Letra alineada con el [G]acorde.
{end_of_verse}
```

## GitHub Pages

Los recursos usan rutas relativas para funcionar en un dominio o en una ruta de proyecto. Esta versión puede servirse directamente desde la raíz del repositorio.

La canción demostrativa está marcada como tal en el índice y en la interfaz.
