# Formato ChordPro y carga manual

MAMBA V1 utiliza ChordPro como formato principal de letras y acordes.

Cada canción se conserva como un archivo `.cho` independiente. El índice `assets/data/catalog.json` contiene únicamente los metadatos necesarios para listar y buscar canciones.

## Archivo de una canción

Nombre recomendado:

```text
assets/songs/<identificador-unico>.cho
```

El identificador debe ser estable y contener solo letras minúsculas, números y guiones.

Ejemplo:

```text
{title: Nombre de la canción}
{artist: Nombre del artista}
{genre: Género}
{category: Categoría}
{key: C}
{tuning: E A D G B E}
{capo: 2}

{start_of_verse}
[C]Texto con [G]acordes alineados.
{end_of_verse}

{start_of_chorus}
[Am]Otra sección [F]musical.
{end_of_chorus}
```

## Metadatos

Directivas admitidas por la aplicación:

- `title`: título mostrado.
- `artist`: artista o intérprete.
- `genre`: género.
- `category`: categoría.
- `key`: tonalidad original.
- `tuning`: afinación del instrumento.
- `capo`: posición de capo o `Sin capo`.
- `start_of_verse`, `start_of_chorus`, `start_of_bridge`, `start_of_intro`, `start_of_outro`, `start_of_tab`: apertura de sección.
- `end_of_*`: cierre de sección.
- `section`: nombre personalizado de una sección.

## Acordes

Los acordes se escriben entre corchetes antes de la sílaba o palabra correspondiente:

```text
[C]Este [G]texto conserva la posición del [Am]acorde.
```

La aplicación conserva el archivo original y deriva una vista alineada. No debe reemplazarse el texto ChordPro original con su salida renderizada.

## Índice JSON

Agregar al arreglo `songs` de `assets/data/catalog.json`:

```json
{
  "id": "nombre-unico",
  "title": "Título",
  "artist": "Artista",
  "genre": "Género",
  "category": "Categoría",
  "key": "C",
  "tuning": "E A D G B E",
  "capo": null,
  "file": "./assets/songs/nombre-unico.cho",
  "demo": false
}
```

`demo` debe ser `true` únicamente para contenido de demostración claramente identificado.

## Incorporación de archivos exportados por el editor

El editor descarga dos archivos compatibles con el catálogo:

- `<id>.cho`: archivo ChordPro con título, artista, tonalidad, letra y posiciones exactas de los acordes.
- `<id>.json`: objeto individual listo para incorporar al arreglo `songs`.

El identificador se deriva del título y solo usa letras minúsculas, números y guiones. Antes de descargar, el editor valida el título, el artista, la tonalidad, los acordes, la referencia `.cho` y que el identificador no exista en `assets/data/catalog.json`.

Para incorporar una canción exportada:

1. Crear la canción en **Agregar canción** y revisar la vista previa.
2. Elegir **Guardar canción**.
3. Conservar el archivo `<id>.cho` descargado y copiarlo a `assets/songs/<id>.cho`.
4. Incorporar el objeto completo del `<id>.json` descargado al arreglo `songs` de `assets/data/catalog.json`.
5. Servir nuevamente el proyecto y buscar la canción por título o artista.
6. Abrirla y verificar letra, acordes y transposición.

No normalizar ni regenerar automáticamente la letra. Si el título o el identificador cambia después de exportar, renombrar ambos archivos y actualizar el campo `file` de forma coherente.

## Validación manual

Antes de guardar una canción:

- el `id` no está repetido;
- el archivo existe en la ruta indicada por `file`;
- el título y el artista están escritos en el índice;
- el archivo contiene `title` y `artist`;
- `key` representa una tonalidad válida;
- cada sección abierta tiene su cierre correspondiente;
- los corchetes contienen acordes válidos;
- no hay texto original perdido ni líneas combinadas al corregir acordes;
- se verifica la alineación en escritorio y móvil;
- se verifica la transposición sin modificar el archivo `.cho`.

El contenido debe incorporarse manualmente mediante copiar y pegar. No se deben usar scripts de importación masiva para esta etapa.
