# Modelo de datos local — MAMBA V1

La versión 1 almacena contenido musical manualmente en archivos ChordPro y metadatos mínimos en un índice JSON.

## Índice del catálogo

`assets/data/catalog.json` contiene los arreglos:

- `songs`: canciones disponibles.
- `artists`: artistas disponibles.
- `categories`: categorías disponibles.
- `genres`: géneros disponibles.
- `repertoires`: futuros repertorios.
- `repertoireEntries`: futuras relaciones de repertorio.
- `sets`: futuras tandas.
- `setEntries`: futuras relaciones de tanda.

## Canción

Cada entrada de `songs` contiene:

- `id`: identificador estable.
- `title`: título visible.
- `artist`: nombre visible del artista.
- `genre`: género.
- `category`: categoría.
- `key`: tonalidad original.
- `tuning`: afinación.
- `capo`: capo opcional.
- `file`: ruta relativa al archivo ChordPro.
- `demo`: indica si el contenido es una demostración.

## Archivo ChordPro

Cada `file` apunta a un archivo `.cho`. El archivo conserva la letra, los acordes, las secciones y los metadatos originales. El archivo es la fuente principal de la ficha.

El índice sirve para listados rápidos y búsqueda. No reemplaza ni normaliza el contenido del archivo.

## Importación manual desde el editor

El editor exporta una entrada JSON con el mismo contrato, con `demo: false`, y un archivo ChordPro cuya ruta debe ser `./assets/songs/<id>.cho`. El identificador debe ser único, estable y coincidir en el nombre del archivo, el campo `id` y el campo `file`.

La incorporación no es automática: el `.cho` y el objeto JSON deben copiarse manualmente al proyecto antes de recargar el catálogo.

## Integración futura

El contrato actual puede reemplazarse por repositorios remotos sin cambiar la interfaz:

- catálogo local o JSON;
- repositorio Supabase;
- autenticación;
- repertorios personales;
- automatización de carga.

Esas funciones no forman parte de la V1.
