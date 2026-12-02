# Propuesta provisional de modelo de datos

Este contrato prepara el catálogo local para una futura migración, pero no define el esquema definitivo de una base de datos ni las reglas de importación. La auditoría de las páginas de Google Takeout sigue en curso; todas las colecciones permanecen vacías y no se deben completar con datos supuestos.

## Colecciones del catálogo

`assets/js/data.js` expone estas colecciones:

- `artists`: artistas y grupos, identificados por `id`; el tipo de entidad puede distinguirlos si los originales lo permiten.
- `songs`: identidad de la canción, por ejemplo `title`, `artistIds`, `categoryIds`, `genreIds` y referencias de procedencia propias.
- `songVersions`: versiones musicales relacionadas con una canción mediante `songId`. Cada canción tendrá una o más versiones cuando las fuentes permitan identificarlas.
- `categories` y `genres`: conceptos separados hasta que la auditoría determine cómo se usan en los originales.
- `repertoires` y `sets`: repertorios y tandas como entidades independientes.
- `repertoireEntries` y `setEntries`: relaciones entre una colección y sus canciones, con `position` explícita para conservar el orden de interpretación. Las relaciones permiten que una canción aparezca en más de un repertorio o tanda.
- `sourceReferences`: referencias a los archivos originales y a la ubicación del contenido de origen.

## Campos propuestos para revisar durante la auditoría

Los siguientes nombres describen la información que se necesita poder representar; su correspondencia exacta con Takeout debe confirmarse antes de importar:

- Una canción identifica la obra y puede incluir `title`, `artistIds`, `categoryIds`, `genreIds` y `sourceReferenceIds`. Los datos musicales que pueden variar entre interpretaciones pertenecen a `songVersions`, no a la identidad compartida de la canción.
- Una versión puede incluir `songId`, `key`, `lyricsAndChords`, `notes`, `youtubeUrls`, `originalContent` y `sourceReferenceIds`. `originalContent` conserva el fragmento original exacto de la versión; los campos interpretados no lo reemplazan.
- `notes` conserva elementos musicales diferenciados —por ejemplo, introducciones, arreglos, progresiones, indicaciones para teclado, cortes, piques, fugas, solos y observaciones— como contenido asociado a un tipo y, si corresponde, a su orden original. El campo `content` debe preservar el texto original; no se debe resumir ni normalizar.
- `lyricsAndChords` debe preservar el contenido y los saltos de línea de origen. Si se requiere representación estructurada más adelante, deberá conservarse también el original verificable.
- Los enlaces de YouTube pueden asociarse a una versión cuando identifican esa interpretación, o a la canción cuando son generales; la auditoría debe determinar la relación sin duplicar ni descartar enlaces.
- Una referencia de procedencia puede identificar `archivePath`, `originalFilePath` y un `locator` (por ejemplo, una sección o fragmento). Un campo opcional `capturedContent` puede retener el fragmento original sin sustituir ni modificar el archivo fuente.
- Cada versión mantiene sus propios `sourceReferenceIds`; las referencias de canción quedan reservadas para el contenido que describe la identidad compartida. Cada entrada ordenada identifica la entidad correspondiente, la canción y su `position`. No se debe deducir el orden a partir del orden incidental de archivos o de objetos.

Las referencias entre entidades usan identificadores, no copias de nombres, para evitar duplicar información. Una versión diferente se conserva como registro independiente; no se deduplican ni fusionan contenidos por similitud o igualdad aparente. Solo se relaciona con una canción cuando la fuente lo respalda. No se asignarán identificadores musicales ni valores de campos hasta verificar los originales. Los nombres de campos y las relaciones son una propuesta de aplicación, no una decisión sobre el futuro esquema PostgreSQL.

## Límites de esta etapa

- No se copian, transforman ni importan páginas de Takeout.
- No se crean versiones suponiendo que representan una obra o interpretación concreta; la identificación y relación con una canción depende de la auditoría de las fuentes.
- No se establece un parser, una regla de deduplicación, una normalización de tonalidades ni un formato definitivo para las letras y acordes.
- Los archivos originales deben seguir siendo la fuente verificable; cualquier extracción futura tendrá que permitir cotejar el contenido y detenerse si no puede preservarlo.
