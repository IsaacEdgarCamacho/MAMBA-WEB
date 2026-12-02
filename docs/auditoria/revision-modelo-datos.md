# Revisión del modelo de datos frente a la auditoría

## Alcance y resultado de validación

Se comparó el modelo provisional de [data-model.md](../data-model.md) con los informes y archivos estructurados de esta carpeta. No se modificaron el modelo, los datos de la aplicación, la interfaz ni los insumos.

Validaciones ejecutadas:

- Se leyeron los 1.166 registros de entrada y salida. Los identificadores son únicos y coinciden; todos conservan archivo, posición, encabezado, texto y URLs originales sin diferencias campo a campo.
- Se cotejaron los 1.166 bloques del JSONL contra las columnas correspondientes de la hoja `Bloques originales` del XLSX: 1.166 coincidencias y 0 diferencias.
- Las 1.166 referencias `sourceReference` del JSONL coinciden con el identificador, archivo y posición de cada bloque.
- Se procesaron los cuatro CSV con un lector CSV y los dos JSONL de salida con un lector JSONL. Sus conteos son: clasificación 1.166, enlaces externos 21, imágenes 116, discrepancias YouTube 24 y grupos de coincidencias 379.
- Los 1.166 registros del CSV de clasificación apuntan a `clasificacion-bloques.jsonl` y tienen un `block_id` correspondiente. El CSV es una proyección; el texto completo está en el registro JSONL, no dentro de la columna `full_text_jsonl_record`.
- Se comprobaron los enlaces relativos de los informes Markdown: 10 enlaces a archivos, todos resuelven.
- Los conteos de las tablas de informes coinciden con sus registros: 78 etiquetas candidatas de página; 499 cadenas compuestas; 910 candidatos con señales musicales y 89 candidatos de mix/medley; 174 filas de páginas de tanda/secuencia y 109 páginas candidatas adicionales; 220 grupos de encabezado con 593 apariciones, 100 grupos con textos distintos y 29 con grafías distintas del primer acorde candidato; 159 grupos de texto exactamente coincidente con 353 apariciones; 137 bloques pendientes.
- Los estados del JSONL suman 1.166: 1.029 provisionales, 121 pendientes de clasificación y 16 pendientes por texto fuente vacío. Las señales musicales, URLs, archivos de origen y referencias también coinciden con los totales publicados.

La diferencia de YouTube está confirmada, no corregida: el XLSX registra 1.251 apariciones y 743 URLs únicas; el JSONL registra 1.275 apariciones y 760 URLs únicas. Hay 24 pares archivo/URL adicionales en el JSONL y ninguno exclusivo del XLSX. Los 24 pares están en [youtube-discrepancies.csv](./youtube-discrepancies.csv) y ya se describen en los informes; deben mantenerse como discrepancia pendiente de cotejo.

El XLSX y el JSONL locales no incluyen el ZIP, los HTML ni los archivos de imagen originales. Por ello, las coincidencias verificadas prueban consistencia entre los dos insumos disponibles, no fidelidad visual o binaria frente al Takeout original. Tampoco se pueden confirmar los componentes visuales de los mixes ni asignar las imágenes a entidades musicales.

## Elementos representados por el modelo actual

El modelo ofrece un punto de partida adecuado, pero todavía no representa por completo todo lo encontrado:

- **Canciones y versiones — representado parcialmente.** `songs` y `songVersions` permiten separar una identidad compartida de sus interpretaciones, y cada versión puede tener tonalidad, letra con acordes, notas, contenido original y referencias propias. Falta precisar cómo una aparición se conserva como evidencia independiente antes de decidir si corresponde a una canción o versión existente.
- **Artistas — representado parcialmente.** Existe `artists` y `songs` admite `artistIds`, pero no hay una relación que conserve el crédito literal, su ambigüedad y el estado de revisión. Una atribución dudosa no debería convertirse directamente en una relación confirmada.
- **Repertorios, tandas y orden — representado parcialmente.** `repertoires`, `sets`, `repertoireEntries` y `setEntries` incluyen un `position`. Sin embargo, las entradas están descritas como canciones; no especifican cómo referenciar un mix o mantener un bloque sin resolver. La posición del bloque en el archivo fuente tampoco equivale necesariamente al orden de interpretación.
- **Letras, acordes y anotaciones musicales — representado parcialmente.** `lyricsAndChords`, `notes` y `originalContent` cubren las clases de contenido detectadas. Para garantizar conservación y orden, conviene precisar que el contenido literal es inmutable y separar las secciones musicales ordenadas, vinculadas a la fuente.
- **Tonalidad — representado parcialmente.** `key` es un campo previsto, pero debe distinguirse el valor literal de origen de cualquier interpretación. `leadingChordCandidate` no es una tonalidad confirmada.
- **YouTube — representado parcialmente.** `youtubeUrls` está previsto, pero una URL debe conservar su etiqueta, aparición y fuente; la relación con una canción o versión no siempre está resuelta. No hay un modelo general para los demás enlaces externos.
- **Mixes y medleys — faltante.** No hay entidad para el mix ni relación ordenada para sus componentes.
- **Imágenes y otros medios — faltante.** No hay entidad o referencia de medios. El inventario contiene 116 rutas y 26 huellas MD5 distintas; 13 huellas se repiten, sin que eso pruebe por sí solo identidad musical ni la relación con una canción.
- **Procedencia por aparición — parcialmente prevista.** `sourceReferences` contempla archivo, locator y contenido capturado, pero el contrato no exige explícitamente un registro por bloque con `blockId`, archivo, posición original, texto íntegro y URLs. Tampoco separa con suficiente claridad una referencia de fuente de una ubicación exacta dentro del HTML.
- **Categorías y géneros — estructuralmente previstos, semánticamente pendientes.** Las colecciones están separadas, pero no se deben poblar ni canonizar hasta determinar qué etiquetas originales representan categorías, géneros, artistas, índices u otros tipos de página.

Las colecciones de [data.js](../../assets/js/data.js) continúan vacías. La revisión no propone cargarlas con candidatos de auditoría.

## Propuesta de modelo mejorado (sin implementar)

La propuesta mantiene los datos originales como evidencia, separa interpretación de transcripción y deja explícito qué decisiones siguen sin aprobarse.

1. **`sourceReferences` por aparición original.** Crear una referencia por bloque, con `sourceReferenceId`, `blockId`, `sourceFile`, `blockPosition`, `locator` cuando esté disponible, `capturedOriginalText` íntegro y URLs exactas. Conservar, cuando se recupere el archivo original, la ruta dentro del archivo y una huella verificable. No colapsar referencias aunque el texto o la URL coincidan.
2. **Capa de candidatos de auditoría.** Mantener para cada referencia su clase candidata, estado de revisión y valores extraídos como candidatos. Una clasificación pendiente debe seguir existiendo sin forzarla a ser una canción, artista o elemento de repertorio.
3. **`songs` y `songVersions`.** Una versión pertenece a una canción solo cuando la evidencia lo permita. Preservar por versión el texto original, tonalidad literal, letra con acordes y sus `sourceReferenceIds`; permitir varias referencias independientes a una misma versión únicamente después de revisión. Título o texto parecido no justifican una fusión.
4. **`artistAttributions`.** Registrar el crédito original sin alterarlo, un `artistId` opcional cuando se resuelva, el estado (`confirmed`, `inferred` o `unresolved`) y las referencias que lo sustentan. Mantener separada la decisión sobre artista individual, grupo y orden de atribución.
5. **Secciones musicales ordenadas.** Incorporar una colección tipo `musicalSections` asociada a `songVersion`, con tipo, posición original, texto literal y referencia fuente. Puede clasificar intro, progresión, indicación de teclado, arreglo, corte, pique, fuga, solo u observación; el texto original completo debe seguir disponible aunque se añada estructura.
6. **`mixes`, versiones de mix y componentes.** Representar el mix como unidad distinta de una canción. Considerar `mixVersions` si las apariciones muestran arreglos o contenidos diferentes, y `mixComponents` con posición, texto original, referencia y vínculo opcional a una canción/versión. Un componente desconocido debe permanecer como texto pendiente, no descartarse ni completarse por inferencia.
7. **Entradas de repertorio y tanda.** Mantener `position` explícita para el orden de interpretación una vez revisado y guardar aparte el `blockPosition` de la fuente. Las entradas deben poder apuntar a una versión de canción, un mix o una referencia aún no resuelta. El mecanismo de relación (tipo/ID frente a relaciones tipadas separadas) queda pendiente de decisión.
8. **Enlaces y recursos.** Usar una entidad de enlaces externos con URL exacta, texto de enlace, referencia y destino opcional. YouTube sería un tipo de enlace, no una URL copiada sin contexto. Agregar `mediaAssets` para rutas, huellas y metadatos de imágenes/recursos; asociarlos a entidades solo cuando la fuente lo pruebe.
9. **Valores literales y valores interpretados separados.** Conservar, por ejemplo, `tonalityOriginal` sin cambios y, si luego se aprueba una interpretación, guardarla en un campo diferente con estado y referencia. Aplicar el mismo principio a títulos, créditos y etiquetas.

Esta estructura es una propuesta para revisión, no un esquema definitivo de PostgreSQL ni una instrucción para comenzar la migración.

## Decisiones pendientes antes de modificar el modelo

- Qué evidencia mínima permite crear una `song`, relacionar una versión y confirmar que dos apariciones pertenecen a la misma obra.
- Cómo representar nombres de artistas/grupos, alias y atribuciones múltiples o invertidas sin perder el crédito literal ni afirmar atribuciones dudosas.
- Si los mixes pueden tener versiones propias, cómo reconocer sus componentes y cómo registrar segmentos o componentes sin título.
- Cómo garantizar el orden de interpretación sin deducirlo de `blockPosition` o del orden incidental de los archivos.
- Si `position` debe ser entero, permitir posiciones repetidas o admitir entradas parcialmente ordenadas.
- Cómo distinguir tonalidad declarada de acorde inicial, conservar grafías originales y registrar cualquier interpretación posterior.
- Qué formato estructurado, si alguno, se necesita para letras y acordes; en todos los casos debe conservarse el bloque literal y sus saltos de línea.
- Si los enlaces se relacionan a una canción, versión, mix o solamente a la aparición original cuando no hay evidencia suficiente.
- Cómo se incorporarán y revisarán los HTML y medios originales ausentes, y qué locator será estable para cotejar cada bloque con el documento.
- Qué etiquetas justifican categorías o géneros, y qué metadatos son necesarios para una imagen antes de asociarla a una entidad.

## Matriz de necesidad y evidencia

| Necesidad | Estado en el modelo | Evidencia auditada | Extensión o cautela |
| --- | --- | --- | --- |
| Canciones y versiones distintas | Parcial: `songs` + `songVersions` | 220 grupos de encabezado / 593 apariciones; 100 grupos con textos diferentes. Por ejemplo, `ANGORA.html::004` y `RUSKAYA_.html::003` son candidatos con el encabezado “05 - RUSSKAYA - Prueba de amor” y textos distintos. Ver [duplicados-y-versiones.md](./duplicados-y-versiones.md) y [coincidencias-candidatas.jsonl](./coincidencias-candidatas.jsonl). | Mantener cada aparición y su contenido. Solo relacionar como versiones tras revisión; no deduplicar automáticamente. |
| Artistas y atribuciones dudosas | Parcial: existe `artists`, falta crédito con estado de resolución | 499 cadenas compuestas sin resolver; por ejemplo, `AMADEUS.html::005` conserva “AMADEUS - Llore por ti”. Ver [atribuciones-dudosas.md](./atribuciones-dudosas.md). | Agregar atribución con texto original, vínculo opcional a artista, estado y referencias. |
| Tandas y secuencias | Parcial: existen `sets` y entradas con `position` | El informe lista 174 bloques en siete páginas candidatas; `TANDA 1.html::004` es una aparición en una página de tanda. Ver [inventario-tandas-y-repertorios.md](./inventario-tandas-y-repertorios.md). | Separar posición de fuente de orden interpretativo; permitir entradas aún no resueltas. |
| Mixes/medleys y componentes ordenados | Faltante | 89 bloques son candidatos por marcador. `nueva tanda.html::004` (“Eclipse - Mix Villeras 1”) es una aparición candidata, no una lista de componentes ya validada. Ver [inventario-canciones.md](./inventario-canciones.md). | Modelar mix y componentes por separado; conservar orden, texto y fuente sin separar automáticamente el bloque. |
| Letras, acordes e indicaciones musicales | Parcial: `lyricsAndChords`, `notes`, `originalContent` | 930 bloques contienen 27.994 líneas con forma de acorde. `ADA.html::002` conserva señales de teclado y fuga. Ver [datos-musicales-pendientes.md](./datos-musicales-pendientes.md). | Mantener el original completo y saltos de línea; opcionalmente modelar secciones tipadas, ordenadas y con fuente propia. |
| Tonalidades originales | Parcial: campo `key` sin semántica de literal explícita | Hay 29 grupos con grafías distintas del primer acorde candidato; el informe advierte que no equivale a tonalidad confirmada. | Guardar valor literal por versión; no reemplazarlo por un acorde inicial ni normalizarlo. |
| Videos y enlaces externos | Parcial: `youtubeUrls`; falta enlace general con contexto | XLSX: 1.251 apariciones YouTube; JSONL: 1.275. Los 24 pares adicionales están individualizados en [youtube-discrepancies.csv](./youtube-discrepancies.csv). Además, [enlaces-externos.csv](./enlaces-externos.csv) contiene 21 enlaces no YouTube, entre ellos el de `7 LUNAS_.html::003`. | Preservar URL, texto de enlace, fuente y destino opcional; resolver la discrepancia sin descartar apariciones. |
| Imágenes y otros recursos | Faltante | [inventario-imagenes.csv](./inventario-imagenes.csv) contiene 116 rutas, 26 MD5 distintos y 13 grupos de huella repetida. Los binarios JPG no están disponibles para cotejo. | Añadir entidad de recurso y mantener ruta/huella; no asignar ni fusionar por ruta o hash solamente. |
| Referencia exacta a cada aparición | Parcial: `sourceReferences` previsto, pero los campos exactos no son obligatorios | Los 1.166 bloques del JSONL conservan `block_id`, archivo, posición, texto y URLs y coinciden campo a campo con los valores disponibles en el XLSX. Ver [clasificacion-bloques.jsonl](./clasificacion-bloques.jsonl). | Exigir referencia por bloque y locator verificable; conservar texto completo y URLs independientemente de cualquier entidad musical. |
| Pendientes sin clasificación forzada | Faltante como entidad explícita del modelo | 137 bloques quedan pendientes: 121 por clasificación y 16 por texto fuente vacío. Ver [datos-musicales-pendientes.md](./datos-musicales-pendientes.md). | Mantener una capa de candidatos/revisión que permita posponer la asignación sin eliminar evidencia. |
| Categorías y géneros | Colecciones previstas; semántica pendiente | Los informes presentan etiquetas y páginas candidatas, no una taxonomía musical confirmada. Ver [inventario-artistas.md](./inventario-artistas.md) y [inventario-tandas-y-repertorios.md](./inventario-tandas-y-repertorios.md). | Conservar etiquetas originales como candidatas y decidir su significado antes de crear relaciones canónicas. |

## Archivos revisados

Se revisaron `.github/copilot-instructions.md`, `docs/data-model.md`, `assets/js/data.js`, los ocho informes previos, los CSV y JSONL de `docs/auditoria/`, el XLSX de control y el JSONL original disponible. También se verificaron los enlaces relativos entre informes. No se alteró ninguno de esos archivos.
