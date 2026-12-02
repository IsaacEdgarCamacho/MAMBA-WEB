# Propuesta consolidada del modelo de datos de MAMBA

## Alcance y criterio

Esta propuesta consolida el modelo provisional y la evidencia disponible para orientar una futura implementación en PostgreSQL/Supabase. No es un esquema ejecutable ni una decisión sobre la implementación: no crea tablas, no cambia `docs/data-model.md` y no inicia la migración.

La auditoría local comprende 1.166 bloques de 116 páginas. El JSONL y el XLSX coinciden en los campos auditados, pero no están disponibles el ZIP ni los HTML/JPG originales. Por eso, el texto conservado actualmente es el texto extraído por la auditoría, no una copia byte a byte del HTML. Las colecciones de la aplicación siguen vacías; ningún candidato de auditoría se considera una entidad musical confirmada.

## Principios de separación

1. **Evidencia fuente:** conservar cada archivo y aparición por separado, con su texto extraído literal, ubicación, enlaces y metadata de extracción.
2. **Interpretación:** guardar clasificación y extracción como candidatos revisables. Una inferencia no sustituye al valor original.
3. **Decisión humana:** registrar cada aprobación, rechazo o resolución como evento trazable; no borrar candidatos rechazados.
4. **Catálogo confirmado:** promover únicamente relaciones aprobadas. Los datos canónicos no reemplazan ni modifican las apariciones fuente.
5. **No deduplicar por semejanza:** título, texto, tonalidad, acorde inicial, URL o huella de archivo no son claves de identidad musical.
6. **Orden con significado explícito:** la posición de extracción, el orden escrito en la fuente y el orden de interpretación son datos distintos.

## Diagrama de entidades

`CATALOG_ENTITY` es un supertipo técnico para dar una clave común a los registros confirmados y permitir referencias, créditos y recursos con claves foráneas. No fusiona los conceptos: `SONG`, `SONG_VERSION`, `MIX`, `MIX_VERSION`, `ARTIST`, `REPERTOIRE` y `SET` conservan tablas y tipos separados. Cada subtipo debe tener exactamente un registro padre del tipo correspondiente.

```mermaid
erDiagram
    EXTRACTION_RUN ||--o{ SOURCE_FILE : processes
    SOURCE_FILE ||--o{ SOURCE_OCCURRENCE : contains
    SOURCE_OCCURRENCE ||--o{ SOURCE_OCCURRENCE_LINK : exposes
    SOURCE_OCCURRENCE ||--o{ CANDIDATE_RECORD : yields
    CANDIDATE_RECORD ||--o{ REVIEW_DECISION : receives

    CATALOG_ENTITY ||--o| SONG : subtype
    CATALOG_ENTITY ||--o| SONG_VERSION : subtype
    CATALOG_ENTITY ||--o| ARTIST : subtype
    CATALOG_ENTITY ||--o| MIX : subtype
    CATALOG_ENTITY ||--o| MIX_VERSION : subtype
    CATALOG_ENTITY ||--o| REPERTOIRE : subtype
    CATALOG_ENTITY ||--o| SET : subtype
    CATALOG_ENTITY ||--o| CATEGORY : subtype
    CATALOG_ENTITY ||--o| GENRE : subtype

    SONG ||--|{ SONG_VERSION : has
    MIX ||--o{ MIX_VERSION : has
    MIX_VERSION ||--o{ MIX_COMPONENT : contains
    SONG_VERSION o|--o{ MIX_COMPONENT : component
    MIX_VERSION o|--o{ MIX_COMPONENT : nested_component
    SOURCE_OCCURRENCE ||--o{ MIX_COMPONENT : evidence

    REPERTOIRE ||--o{ REPERTOIRE_ENTRY : lists
    SET ||--o{ SET_ENTRY : sequences
    REPERTOIRE o|--o{ SET : may_group
    SONG_VERSION o|--o{ REPERTOIRE_ENTRY : selected_item
    MIX_VERSION o|--o{ REPERTOIRE_ENTRY : selected_item
    SONG_VERSION o|--o{ SET_ENTRY : selected_item
    MIX_VERSION o|--o{ SET_ENTRY : selected_item
    SOURCE_OCCURRENCE ||--o{ REPERTOIRE_ENTRY : evidence
    SOURCE_OCCURRENCE ||--o{ SET_ENTRY : evidence

    SONG_VERSION ||--o{ MUSICAL_SECTION : has
    SONG_VERSION ||--o{ VERSION_TONALITY : has
    SOURCE_OCCURRENCE ||--o{ MUSICAL_SECTION : evidence
    SOURCE_OCCURRENCE ||--o{ VERSION_TONALITY : evidence

    ARTIST ||--o{ ARTIST_ALIAS : has
    CANDIDATE_RECORD ||--o| ARTIST_CREDIT_CANDIDATE : may_describe
    CATALOG_ENTITY ||--o{ ENTITY_ARTIST_CREDIT : credited
    ARTIST ||--o{ ENTITY_ARTIST_CREDIT : receives
    SOURCE_OCCURRENCE ||--o{ ENTITY_ARTIST_CREDIT : evidence

    SONG ||--o{ SONG_CATEGORY : classified_as
    CATEGORY ||--o{ SONG_CATEGORY : classifies
    SONG ||--o{ SONG_GENRE : classified_as
    GENRE ||--o{ SONG_GENRE : classifies

    CATALOG_ENTITY ||--o{ SOURCE_REFERENCE : evidenced_by
    SOURCE_OCCURRENCE ||--o{ SOURCE_REFERENCE : cited_by
    SOURCE_OCCURRENCE_LINK ||--o{ ENTITY_LINK : supports
    CATALOG_ENTITY ||--o{ ENTITY_LINK : linked_to
    SOURCE_FILE o|--o{ MEDIA_ASSET : contains
    CATALOG_ENTITY ||--o{ ENTITY_MEDIA : uses
    MEDIA_ASSET ||--o{ ENTITY_MEDIA : associated_with
```

En `MIX_COMPONENT`, `REPERTOIRE_ENTRY` y `SET_ENTRY`, los enlaces a `SONG_VERSION` y `MIX_VERSION` son alternativas: cada fila confirmada apunta a exactamente uno. Una fila aún no resuelta conserva su etiqueta literal y su `SOURCE_OCCURRENCE`, sin inventar un destino. Las relaciones de origen permanecen aunque una aparición se asocie a varias entidades.

## Capas de datos y entidades

### A. Archivos fuente y extracción

| Entidad | Campos principales | Claves y propósito |
| --- | --- | --- |
| `extraction_runs` | `run_id`, versión del extractor, versión del formato de salida, fecha, huella del archivo de entrada si existe | Identifica cómo se generó una extracción. Permite distinguir una nueva ejecución de una edición del contenido fuente. |
| `source_files` | `source_file_id`, `run_id`, nombre/ruta original, ruta dentro del archivo de Takeout, tipo MIME, huella criptográfica, disponibilidad | Un registro por archivo de origen. El nombre no es una clave musical ni basta para identificar el archivo si puede repetirse. |
| `source_occurrences` | `source_occurrence_id`, `source_file_id`, `block_id`, `block_position`, locator, encabezado literal, texto extraído íntegro, estado de extracción | Una fila por bloque/aparición. `block_id` puede ser único si el esquema de extracción garantiza su estabilidad; también conviene una restricción por archivo y posición. El texto vacío es válido y no se reemplaza por un valor supuesto. |
| `source_occurrence_links` | `source_link_id`, `source_occurrence_id`, ordinal, etiqueta literal, URL literal, tipo observado | Una fila por aparición de enlace, incluso si una URL se repite en otro bloque. Conservar su orden y texto de enlace. El tipo (YouTube u otro) es clasificable, no sustituto de la URL. |

`source_occurrences.extracted_text` representa exactamente el texto capturado por el extractor y sus saltos de línea, no necesariamente el marcado HTML original. Cuando se recuperen los HTML/ZIP, sus bytes deben preservarse por separado y cotejarse; no se debe reconstruir un supuesto original a partir del texto plano.

### B. Candidatos y revisión

| Entidad | Campos principales | Claves y propósito |
| --- | --- | --- |
| `candidate_records` | `candidate_id`, `source_occurrence_id`, tipo candidato, valor literal, valor interpretado candidato, método/versión de extracción, estado de revisión | Uno o más candidatos por aparición: posible canción, versión, mix, artista, tanda, etiqueta u otro. Separar `value_origin` (extraído, inferido, ingresado por revisor) de `review_status` (pendiente, aceptado, rechazado). |
| `artist_credit_candidates` | `candidate_id`, crédito literal, posible entidad objetivo, análisis opcional de partes | Subtipo de candidato para créditos ambiguos o colaboraciones. Las partes no se convierten en artistas ni se asignan por defecto. |
| `review_decisions` | `decision_id`, `candidate_id`, decisión, motivo, revisor, fecha | Registro append-only de cada decisión. Una decisión nueva no borra el valor ni las decisiones anteriores; el estado vigente se deriva de la última decisión válida. |

El clasificador automático puede proponer, pero no aprobar. Los estados de auditoría actuales (1.029 provisionales, 121 pendientes de clasificación y 16 pendientes por texto vacío) corresponden a esta capa, no a registros canónicos.

### C. Catálogo confirmado y relaciones musicales

| Entidad | Campos principales | Claves y propósito |
| --- | --- | --- |
| `catalog_entities` | `entity_id`, `entity_type`, fecha de incorporación | Registro padre solo para entidades promovidas al catálogo. Sus subtipos conservan conceptos distintos. `entity_type` debe corresponder a exactamente un subtipo; validarlo con claves/constraints y, si hace falta, un trigger diferido. |
| `songs` | `entity_id`, título de presentación aprobado, estado editorial | Identidad de una obra musical según evidencia revisada. No guardar aquí tonalidades, letra o arreglos que varían entre versiones. La forma original de cada título sigue en `source_occurrences` y referencias. |
| `song_versions` | `entity_id`, `song_id`, etiqueta de versión solo si está documentada, letra con acordes literal, contenido original de versión cuando la fuente lo delimita | Una canción tiene una o más versiones confirmadas. La relación versión→canción solo se crea con evidencia. No imponer unicidad por título, tonalidad, texto o hash. Si no se conoce la identidad compartida, mantener candidatos separados. |
| `artists` | `entity_id`, tipo confirmado (persona/grupo u otro tipo respaldado), nombre de presentación aprobado | No crear artistas desde nombres de archivo ni partes de encabezado sin revisar. Una entidad puede ser grupo o artista individual; la distinción debe basarse en fuente o revisión. |
| `artist_aliases` | `alias_id`, `artist_id`, forma literal, referencia de procedencia, estado | Variantes observadas; no reemplazan ni normalizan nombres originales. Solo alias confirmados se publican como equivalencias. |
| `entity_artist_credits` | `credit_id`, `entity_id`, `artist_id`, texto literal del crédito, rol si se confirma, orden del crédito si se confirma, referencia | Relación muchos-a-muchos entre entidades y artistas. Permite colaboraciones; solo contiene asignaciones aprobadas. Los créditos no resueltos siguen en candidatos. |
| `version_tonalities` | `tonality_id`, `song_version_id`, valor literal, valor interpretado opcional, procedencia y estado de validación | Una versión puede tener cero o varias afirmaciones de tonalidad de fuentes diferentes. El valor interpretado nunca reemplaza al literal. Un acorde inicial candidato no se transforma en tonalidad. |
| `musical_sections` | `section_id`, entidad de versión, tipo, posición en el contenido cuando exista, texto literal, referencia, estado | Secciones ordenadas para intro, progresión, teclado, arreglo, corte, pique, fuga, solo, observación u otro tipo. El texto literal no se resume ni se sustituye por la etiqueta. Una sección dudosa permanece como candidato, no como dato aprobado. |
| `categories`, `genres` | `entity_id`, etiqueta de presentación aprobada | Taxonomías distintas. No inferir que una página o encabezado es categoría o género sin validación. |
| `song_categories`, `song_genres` | `song_id`, entidad taxonómica, referencia y estado de asignación | Relaciones muchos-a-muchos; los rótulos fuente quedan en evidencia y candidatos, no se pierden al aprobar una etiqueta. |

La letra con acordes se conserva inicialmente en `song_versions.lyrics_and_chords_raw`, incluyendo saltos de línea, espaciado y grafías. Si más adelante se necesita estructura (líneas, acordes y alineación), será una representación derivada con referencia al texto original y offsets/orden verificables; no se convertirá en la única copia.

Una canción con varias secciones musicales no se convierte automáticamente en mix o medley: sus intros, estrofas, progresiones u otras partes pueden modelarse como `musical_sections` de una versión. `mix_components` se reserva para partes identificadas como unidades musicales componentes mediante revisión; la evidencia actual no justifica esa separación automática.

### D. Mixes, medleys, repertorios y orden

| Entidad | Campos principales | Claves y propósito |
| --- | --- | --- |
| `mixes` | `entity_id`, nombre aprobado opcional | Unidad de mix/medley separada de una canción individual. No implica que sus partes estén identificadas. |
| `mix_versions` | `entity_id`, `mix_id`, descripción solo cuando la fuente la respalde | Diferencias entre realizaciones de un mix, si la auditoría las confirma. No crear versiones por apariciones repetidas solamente. |
| `mix_components` | `component_id`, `mix_version_id`, posición, texto literal del componente, destino opcional a una `song_version` o `mix_version`, referencia y estado | Cada componente conserva el orden y su texto. Mientras no se resuelva, el destino queda vacío; el texto fuente y la referencia permanecen. Si se permiten mixes anidados, prevenir ciclos. |
| `repertoires` | `entity_id`, nombre aprobado, descripción si está en la fuente | Colección/repertorio como concepto separado de una secuencia concreta. |
| `repertoire_entries` | `entry_id`, `repertoire_id`, etiqueta literal, posición de repertorio confirmada, valor/posición literal si existe, destino a versión o mix, referencia, estado | Un repertorio puede incluir el mismo elemento más de una vez; el orden de interpretación solo se registra cuando la fuente lo respalda. |
| `sets` | `entity_id`, nombre aprobado, `repertoire_id` opcional | Tanda/secuencia diferenciada. La relación con un repertorio es opcional y requiere evidencia. |
| `set_entries` | `entry_id`, `set_id`, etiqueta literal, posición confirmada, valor/posición literal si existe, destino a versión o mix, referencia, estado | Orden explícito de la tanda, separado de `block_position` de la extracción. Una entrada ambigua conserva su evidencia sin destino canónico. |

El orden de aparición (`source_occurrences.block_position`), un ordinal escrito en el original y la posición musical aprobada deben tener campos distintos. Una página ordenada visualmente no basta, por sí sola, para decidir que todos sus bloques son entradas consecutivas de una tanda.

### E. Procedencia, enlaces y recursos

| Entidad | Campos principales | Claves y propósito |
| --- | --- | --- |
| `source_references` | `source_reference_id`, `source_occurrence_id`, `entity_id`, rol de la evidencia | Tabla puente muchos-a-muchos entre una entidad confirmada y sus apariciones originales. Una aparición puede respaldar más de una entidad y una entidad puede tener varias apariciones. No reemplaza `source_occurrences`. |
| `entity_links` | `entity_link_id`, `entity_id`, `source_link_id`, relación/estado de validación | Asocia un enlace observado con una entidad cuando esté justificado. La aparición del enlace se conserva aunque aún no pueda asociarse. No deduplicar por URL. |
| `media_assets` | `media_asset_id`, `source_file_id` o ruta original, tipo, nombre/ruta, huellas disponibles, disponibilidad | Recursos como imágenes y otros archivos. Mantener el valor MD5 recibido para cotejo y agregar una huella fuerte solo cuando se tenga el archivo. Una ruta o hash repetido no prueba que dos recursos sean intercambiables. |
| `entity_media` | `entity_id`, `media_asset_id`, rol y referencia | Asociación muchos-a-muchos, creada solo con evidencia. No inferir que una imagen pertenece a una canción por carpeta o coincidencia de hash. |

Las URLs de YouTube son un tipo de enlace externo; se preservan como observaciones por aparición, con etiqueta y fuente. Un enlace puede quedar asociado a canción, versión o mix solo cuando su alcance esté claro. Videos con la misma URL en bloques distintos siguen siendo apariciones separadas.

## Cardinalidades y claves

- `source_file` 1:N `source_occurrence`; `source_occurrence` 0:N `source_occurrence_link` y 0:N `candidate_record`.
- `candidate_record` 1:N `review_decision`; las decisiones son históricas, no actualizaciones destructivas.
- `song` 1:N `song_version`. En el catálogo aprobado se espera al menos una versión; una canción sin versión demostrable permanece como candidata hasta resolverla.
- `mix` 1:N `mix_version`; `mix_version` 0:N `mix_component`. Los componentes pueden quedar pendientes, no se exige inventar un vínculo para completar una secuencia.
- `repertoire` 0:N `repertoire_entry`; `set` 0:N `set_entry`; un `song_version` o `mix_version` puede aparecer en muchas entradas y contextos.
- `artist` M:N con entidades musicales mediante créditos aprobados; atribuciones pendientes permanecen fuera de esa relación canónica.
- `source_occurrence` M:N con entidades confirmadas mediante `source_references`; enlaces y medios también admiten múltiples asociaciones con trazabilidad.
- `song` M:N con categorías y géneros, cada relación revisable y con referencia.

Restricciones recomendadas para una futura base:

- Claves primarias estables (UUID o equivalente) para entidades; no derivarlas del título, texto, URL, posición ni MD5.
- `source_occurrence.block_id` único dentro de la extracción y `UNIQUE(source_file_id, block_position)` si el extractor garantiza esa regla. Mantener también el identificador original literal.
- Claves foráneas en todas las relaciones confirmadas; subtipos coherentes con `catalog_entities.entity_type`.
- Comprobación de que una entrada de tanda/repertorio y un componente resuelto apunten a exactamente una versión de canción o versión de mix. La ambigüedad se representa con estado pendiente, no con dos destinos.
- Posiciones positivas y no nulas cuando el orden está confirmado. Posiciones originales o interpretadas no disponibles quedan nulas, no se inventan.
- Unicidad de la posición dentro de una secuencia solo para posiciones confirmadas. No imponer unicidad sobre canciones, títulos, texto, créditos, URLs ni hashes.
- No borrar en cascada evidencia fuente cuando se edite o retire una entidad de catálogo. Usar archivado lógico o historial revisable; conservar registros de extracción.
- Checks de dominio para tipo/estado/rol. La coherencia entre una entidad padre y su tabla subtipo puede requerir constraint diferido, trigger o validación transaccional.

## Estrategia de preservación de originales

1. Mantener el Takeout original sin cambios en almacenamiento de origen; registrar ruta interna, tamaño y huella cuando el archivo esté disponible. La auditoría actual no cuenta con el ZIP/HTML/JPG.
2. Guardar cada bloque extraído una sola vez en `source_occurrences`, con encabezado y texto íntegros, saltos de línea, archivo, posición e identificador original. No sobrescribirlo con una versión corregida.
3. Guardar cada URL en su aparición, con orden y etiqueta exacta. La discrepancia ya documentada (1.275 apariciones JSONL frente a 1.251 del XLSX; 24 pares adicionales) requiere cotejo, no eliminación.
4. Mantener campos originales e interpretados en columnas separadas. Un título aprobado, una grafía normalizada o una tonalidad interpretada nunca sustituyen la expresión literal.
5. Vincular toda sección musical, atribución, enlace, taxonomía o recurso aceptado a una referencia fuente concreta. Si no hay fuente suficiente, dejar el dato como pendiente.
6. No fusionar por similitud. Una relación entre apariciones es una decisión explícita, con evidencia y revisión; no se deduce de título, texto, acorde, tonalidad, URL o huella.
7. Conservar extracción, clasificación y decisiones previas para reconstruir por qué un dato llegó al catálogo. Una migración nueva debe poder compararse con la versión anterior sin pérdida.

## Estrategia de migración gradual

1. **Asegurar insumos.** Obtener y preservar los HTML/ZIP y recursos originales; calcular hashes; verificar recuentos y conservar el XLSX/JSONL auditados. No iniciar una importación mientras falte una fuente necesaria para resolver información.
2. **Cargar solo evidencia en zona de staging.** Registrar archivos, apariciones, enlaces y versión del extractor. Validar IDs, posiciones, cantidades, longitudes y texto exacto contra los insumos disponibles.
3. **Generar candidatos reversibles.** Registrar clases y valores extraídos con su método, dejando los 137 bloques actualmente pendientes como pendientes. No crear entidades canónicas desde heurísticas.
4. **Revisión humana por tipo.** Resolver entidad, versión, artista, crédito, mix/componente, categoría, género, posición, enlace y recurso; dejar constancia de la evidencia y la decisión.
5. **Promover entidades confirmadas.** Crear filas de catálogo solo después de aprobar identidad y relaciones. Asociar todas las apariciones relevantes, no escoger una como sustituto de las demás.
6. **Validar antes de habilitar consumo.** Reconciliar cada bloque fuente con su resultado: importado, pendiente o explícitamente no musical, sin desaparecerlo. Comparar textos, referencias, URLs, orden y número de registros.
7. **Repetir sin sobrescritura destructiva.** Una reextracción produce una nueva ejecución y permite comparar cambios; no actualiza en silencio el registro original ni elimina datos del catálogo. La política operativa de revisión y publicación queda por aprobar.

## Matriz de necesidades y evidencia

| Necesidad | Evidencia auditada | Representación propuesta y límite |
| --- | --- | --- |
| Obra musical y versiones diferentes | [duplicados-y-versiones.md](./duplicados-y-versiones.md): 220 grupos de encabezado / 593 apariciones; 100 grupos con cuerpos distintos; 159 grupos de texto exactamente coincidente / 353 apariciones. Ejemplo candidato: `ANGORA.html::004` y `RUSKAYA_.html::003`. | `songs` identifica la obra; `song_versions` representa diferencias musicales. Mantener cada `source_occurrence`; no fusionar por título o similitud. |
| Artistas, grupos, colaboraciones y créditos dudosos | [inventario-artistas.md](./inventario-artistas.md) y [atribuciones-dudosas.md](./atribuciones-dudosas.md): 78 etiquetas candidatas, 499 cadenas compuestas y 0 artistas/grupos confirmados automáticamente. | `artist_credit_candidates` conserva el crédito literal; créditos canónicos M:N solo tras revisión. No asumir el sentido de un guion ni crear artistas desde etiquetas de página. |
| Repertorios, tandas y orden | [inventario-tandas-y-repertorios.md](./inventario-tandas-y-repertorios.md): 7 páginas de tanda/secuencia y 174 bloques listados. Los informes indican que `block_position` no confirma por sí solo el orden de interpretación. | `repertoires`, `sets`, `repertoire_entries` y `set_entries` separados; guardar posición fuente y orden confirmado por separado. |
| Mixes, medleys y partes | [inventario-canciones.md](./inventario-canciones.md): 89 candidatos por marcador. `nueva tanda.html::004` (“Eclipse - Mix Villeras 1”) es un bloque candidato, no una segmentación validada. | `mixes`, `mix_versions` y `mix_components` mantienen el conjunto y partes ordenadas. No dividir el bloque ni asignar componentes sin evidencia. |
| Tonalidades originales | [duplicados-y-versiones.md](./duplicados-y-versiones.md): 29 grupos con grafías distintas del primer acorde candidato; el informe aclara que no es una tonalidad confirmada. | `version_tonalities` conserva cada afirmación literal, interpretación opcional y fuente; sin conversión automática desde acorde inicial. |
| Letras, acordes e indicaciones musicales | [estadisticas-auditoria.md](./estadisticas-auditoria.md): 930 bloques y 27.994 líneas con forma de acorde; señales de intro, teclado, corte, pique, fuga y solo. `ADA.html::002` tiene señales de teclado y fuga. | Texto integral por aparición y versión; `musical_sections` tipadas y ordenadas solo como capa derivada, con referencia y texto literal. |
| Videos y enlaces externos | [estadisticas-auditoria.md](./estadisticas-auditoria.md) y [youtube-discrepancies.csv](./youtube-discrepancies.csv): 1.275 apariciones YouTube en JSONL frente a 1.251 en XLSX; 24 pares archivo/URL adicionales. [enlaces-externos.csv](./enlaces-externos.csv) contiene 21 enlaces no YouTube. | `source_occurrence_links` conserva cada aparición; `entity_links` la asocia a canción, versión o mix solo si se resuelve su alcance. |
| Imágenes y archivos originales | [inventario-imagenes.csv](./inventario-imagenes.csv): 116 rutas, 26 hashes MD5 distintos y 13 grupos repetidos. Los JPG originales no están disponibles en los insumos locales. | `media_assets` guarda ruta, tipo, huella y disponibilidad; `entity_media` solo con atribución demostrada. Hash igual no implica borrar ni fusionar. |
| Procedencia y trazabilidad | [revision-modelo-datos.md](./revision-modelo-datos.md): 1.166 bloques JSONL coinciden con XLSX en ID, archivo, posición, encabezado y texto; no están los ZIP/HTML/JPG originales. | `source_occurrences` preserva apariciones y `source_references` las asocia M:N al catálogo. La referencia actual solo permite verificar los insumos disponibles, no el HTML ausente. |
| Clasificación pendiente y no pérdida | [datos-musicales-pendientes.md](./datos-musicales-pendientes.md): 137 bloques pendientes (121 por clasificación y 16 por texto vacío). | Mantenerlos en `candidate_records`/staging con estado y evidencia; no exigir asignación a una entidad canónica. |
| Categorías y géneros | [propuesta-migracion.md](./propuesta-migracion.md): las etiquetas son candidatas y su significado no quedó confirmado. | Mantener taxonomías separadas y sus asignaciones M:N solo tras revisión; preservar etiqueta original en evidencia. |

## Decisiones que requieren confirmación humana

- Criterio para declarar que dos apariciones pertenecen a la misma obra y cuándo una variación es una `song_version`; la auditoría aún no confirma estas equivalencias.
- Si una pieza presentada como mix/medley es una entidad propia, una versión de otra entidad o una lista de componentes; cómo tratar partes sin nombre y mixes anidados.
- Cómo distinguir grupo, artista individual, seudónimo, crédito invertido, colaboración y autoría; qué forma de crédito es canónica sin perder la forma original.
- Qué página o bloque define un repertorio o una tanda, y qué prueba basta para considerar su orden como orden de actuación.
- Qué tonalidades están expresamente declaradas. Los acordes iniciales detectados no deben elevarse a tonalidad.
- Si se requiere estructurar letras y acordes, qué gramática se aprueba y cómo mantener offsets y saltos de línea cotejables con el original.
- Qué enlaces corresponden a una canción, versión o mix, cómo resolver las 24 discrepancias de YouTube y cómo conservar enlaces sin destino musical resuelto.
- Qué imágenes pertenecen a qué entidad y dónde se almacenarán los binarios; los inventarios actuales no aportan los JPG.
- Cómo clasificar cada registro pendiente y qué significado original tienen las etiquetas de categoría y género.
- Política de conservación, acceso, revisión, publicación y retención de cambios para la futura plataforma. Esta propuesta no autoriza conexión a Supabase, autenticación, RLS ni despliegue.

## Fuentes revisadas

Se leyeron `.github/copilot-instructions.md`, `docs/data-model.md` y los informes relevantes de `docs/auditoria/`: `revision-modelo-datos.md`, `propuesta-migracion.md`, `estadisticas-auditoria.md`, `duplicados-y-versiones.md`, `datos-musicales-pendientes.md`, `inventario-artistas.md`, `inventario-canciones.md`, `inventario-tandas-y-repertorios.md` y `atribuciones-dudosas.md`. Para las cifras y ejemplos se consultaron también los archivos estructurados citados en la matriz. No se modificaron esos documentos ni los insumos.
