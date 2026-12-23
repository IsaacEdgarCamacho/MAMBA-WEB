# MAMBA WEB

Aplicación web pública para consultar letras y acordes, repertorios, categorías y artistas.

Versión 1.0 utiliza HTML, CSS y JavaScript nativo. El catálogo se carga desde archivos locales y no usa Supabase, autenticación ni servicios externos.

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

## Agregar una canción manualmente

También se puede crear la canción desde **Agregar canción**:

1. Completar los metadatos, la letra y los acordes.
2. Revisar la vista previa y elegir **Guardar canción**.
3. Copiar el `<id>.cho` descargado a `assets/songs/<id>.cho`.
4. Agregar el `<id>.json` descargado al arreglo `songs` de `assets/data/catalog.json`.
5. Servir el proyecto y verificar búsqueda, apertura, acorde y transposición.

El procedimiento completo y las reglas de validación están en [docs/chordpro-format.md](./docs/chordpro-format.md).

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
