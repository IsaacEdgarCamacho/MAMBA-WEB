# MAMBA — Modelo de datos v2

## Alcance y estado

Esta es una especificación conceptual revisada a partir de [modelo-datos-consolidado.md](./modelo-datos-consolidado.md), [revision-critica-modelo.md](./revision-critica-modelo.md), [docs/data-model.md](../data-model.md) y la evidencia disponible en `docs/auditoria/`. No es SQL, un esquema ejecutable ni una autorización para implementar o importar datos.

La v2 separa **archivo y aparición fuente**, **grupo candidato**, **afirmación interpretada**, **obra**, **versión**, **interpretación** y **grabación**. Ninguna clasificación, coincidencia, URL, tonalidad, título, hash o posición crea por sí sola una identidad musical ni una relación confirmada. Lo no resuelto permanece como evidencia y candidato, no como dato perdido ni como una entidad canónica inventada.

Los nombres de entidades y atributos son nombres conceptuales. Las claves técnicas serían estables y opacas; la forma de almacenar bytes, JSON y eventos se decidiría al diseñar la implementación.

## Principios de diseño

1. **La fuente es evidencia inmutable.** Cada ejecución de extracción conserva las apariciones resultantes, incluidos texto vacío, encabezado, archivo, locator, posición y enlaces. Una nueva extracción crea observaciones nuevas, no actualiza la anterior.
2. **Una aparición no es una obra.** Un bloque puede ser canción, varias canciones, mix, encabezado, repertorio, instrucción didáctica o contenido pendiente.
3. **Obra, versión, interpretación y grabación son conceptos distintos.** Variaciones de transcripción se conservan antes de decidir si son versiones diferentes.
4. **Toda interpretación es una afirmación revisable.** Conserva valor literal, valor interpretado, procedencia específica, método, estado e historial. Un valor confirmado no elimina su afirmación ni las alternativas.
5. **No hay unicidad musical inferida.** No se fusiona por texto igual, título parecido, acorde inicial, tonalidad, URL, nombre de archivo, ruta o hash.
6. **El orden tiene varios significados.** Posición de bloque, ordinal escrito, orden extraído de una secuencia y orden de actuación se almacenan por separado.
7. **Las relaciones pendientes son válidas.** El staging admite relaciones nulas o parciales; no exige resolver canción, artista, mix, medio ni orden para guardar la fuente.
8. **Las relaciones entre tipos son tipadas.** No se usa un supertipo universal como destino de cualquier crédito, recurso o etiqueta sin controles de tipo.
9. **La corrección es aditiva.** Se agrega una afirmación o decisión que sustituye/rectifica a otra; no se edita ni se borra la evidencia original ni el historial.

## Glosario de identidad musical

| Concepto | Significado en v2 | Lo que no significa |
| --- | --- | --- |
| **Aparición fuente** | Un bloque concreto extraído de un archivo, dentro de una ejecución identificable, con sus bytes/texto capturados, posición y enlaces observados. | Una canción, una aparición de actuación o una deduplicación. |
| **Obra (`work`)** | Identidad musical abstracta que se crea solo tras revisión suficiente. Puede existir sin versión catalogada. | Un archivo, una transcripción, un video o cada bloque que la mencione. |
| **Versión (`work_version`)** | Variante musical documentada de una obra: por ejemplo, arreglo o forma/versionamiento que se acuerde como identidad distinta. | Cada copia de letra, cada cambio de tonalidad o cada enlace automáticamente. |
| **Interpretación (`interpretation`)** | Realización/performance concreta de una versión o de un arreglo de mix. Permite distinguir quién/cómo/cuándo la ejecutó cuando exista evidencia. | La obra o versión abstracta, ni un URL. |
| **Grabación (`recording`)** | Captura identificable de una interpretación, que puede tener varios archivos, enlaces, ediciones o fuentes. Su existencia no se deduce de un enlace. | Todo video, recurso multimedia o URL encontrado. |
| **Mix / medley (`mix`)** | Unidad musical compuesta, con una o más ediciones/arreglos ordenados y componentes que pueden permanecer sin resolver. Los componentes pueden referir a versiones de obra o a un mix anidado si se aprueba esa política. | Una canción única ni una división automática de un bloque con marcador “mix”. |
| **Repertorio / tanda** | Contenedor o secuencia interpretada como tal solo después de revisión; el grupo candidato fuente se conserva antes de esa decisión. | Una inferencia automática desde nombre de página, posición del bloque o etiqueta temática. |
| **Transcripción / anotación** | Texto literal observado y/o afirmación musical interpretada, siempre asociada a una fuente concreta. | Una forma normalizada que sustituya el texto capturado. |

La diferencia entre `work_version` e `interpretation` puede ser sutil en algunos casos. La separación técnica permite representarlas sin equipararlas; los criterios musicales para promoverlas requieren revisión humana (ver decisiones pendientes).

## Diagrama conceptual

El diagrama usa relaciones tipadas y muestra las cardinalidades principales. Las relaciones marcadas como opcionales admiten contenido aún no clasificado o confirmado. Las tablas `*_CLAIM` son vínculos tipados a una afirmación, no entidades universales de catálogo.

```mermaid
erDiagram
    EXTRACTION_RUN ||--o{ SOURCE_OCCURRENCE : produces
    SOURCE_FILE ||--o{ SOURCE_OCCURRENCE : contains
    SOURCE_FILE ||--o| MEDIA_ASSET : may_be
    SOURCE_OCCURRENCE ||--o{ OCCURRENCE_LINK : exposes
    SOURCE_OCCURRENCE ||--o{ OCCURRENCE_ASSET : depicts_or_attaches
    MEDIA_ASSET ||--o{ OCCURRENCE_ASSET : appears_as
    SOURCE_OCCURRENCE ||--o{ OCCURRENCE_SPAN : may_be_segmented

    SOURCE_OCCURRENCE ||--o{ CLAIM_OCCURRENCE_SOURCE : supports
    CLAIM ||--o{ CLAIM_OCCURRENCE_SOURCE : evidenced_by
    OCCURRENCE_LINK ||--o{ CLAIM_LINK_SOURCE : supports
    CLAIM ||--o{ CLAIM_LINK_SOURCE : evidenced_by
    MEDIA_ASSET ||--o{ CLAIM_ASSET_SOURCE : supports
    CLAIM ||--o{ CLAIM_ASSET_SOURCE : evidenced_by
    MUSICAL_OBSERVATION ||--o{ CLAIM_OBSERVATION_SOURCE : supports
    CLAIM ||--o{ CLAIM_OBSERVATION_SOURCE : evidenced_by
    CLAIM ||--o{ REVIEW_EVENT : reviewed_in
    CLAIM o|--o{ CLAIM : superseded_by
    CLAIM ||--o| WORK_CLAIM : targets
    WORK ||--o{ WORK_CLAIM : described_by
    CLAIM ||--o| VERSION_CLAIM : targets
    WORK_VERSION ||--o{ VERSION_CLAIM : described_by
    CLAIM ||--o| INTERPRETATION_CLAIM : targets
    INTERPRETATION ||--o{ INTERPRETATION_CLAIM : described_by
    CLAIM ||--o| RECORDING_CLAIM : targets
    RECORDING ||--o{ RECORDING_CLAIM : described_by
    CLAIM ||--o| MIX_CLAIM : targets
    MIX ||--o{ MIX_CLAIM : described_by
    CLAIM ||--o| REPERTOIRE_CLAIM : targets
    REPERTOIRE ||--o{ REPERTOIRE_CLAIM : described_by
    CLAIM ||--o| SET_CLAIM : targets
    SET ||--o{ SET_CLAIM : described_by

    SOURCE_FILE ||--o{ STAGING_GROUP : provides_context
    STAGING_GROUP ||--o{ STAGING_GROUP_SOURCE : cites
    SOURCE_OCCURRENCE ||--o{ STAGING_GROUP_SOURCE : evidence_for
    STAGING_GROUP ||--o{ STAGING_ENTRY : contains_in_source_order
    SOURCE_OCCURRENCE o|--o{ STAGING_ENTRY : represented_by
    OCCURRENCE_SPAN o|--o{ STAGING_ENTRY : may_refine
    STAGING_ENTRY ||--o{ REVIEW_EVENT : reviewed_in

    WORK ||--o{ WORK_VERSION : has
    WORK_VERSION ||--o{ INTERPRETATION : realized_as
    MIX ||--o{ MIX_EDITION : has_documented_arrangement
    MIX_EDITION ||--o{ MIX_COMPONENT : contains_in_order
    WORK_VERSION o|--o{ MIX_COMPONENT : may_be_component
    MIX_EDITION o|--o{ MIX_COMPONENT : may_be_nested_component
    MIX_EDITION ||--o{ INTERPRETATION : realized_as
    INTERPRETATION ||--o{ RECORDING : captured_by

    REPERTOIRE ||--o{ REPERTOIRE_ENTRY : lists
    SET ||--o{ SET_ENTRY : sequences
    WORK_VERSION o|--o{ REPERTOIRE_ENTRY : selected_item
    MIX_EDITION o|--o{ REPERTOIRE_ENTRY : selected_item
    WORK_VERSION o|--o{ SET_ENTRY : selected_item
    MIX_EDITION o|--o{ SET_ENTRY : selected_item
    REPERTOIRE ||--o{ REPERTOIRE_SET_ASSERTION : may_include
    SET ||--o{ REPERTOIRE_SET_ASSERTION : may_be_included
    STAGING_GROUP o|--o{ GROUP_REPERTOIRE_ASSERTION : may_promote_to
    REPERTOIRE ||--o{ GROUP_REPERTOIRE_ASSERTION : candidate_target
    STAGING_GROUP o|--o{ GROUP_SET_ASSERTION : may_promote_to
    SET ||--o{ GROUP_SET_ASSERTION : candidate_target

    ARTIST ||--o{ CREDIT_PART : resolved_artist
    CREDIT_ASSERTION ||--o{ CREDIT_PART : has_literal_parts
    CREDIT_ASSERTION ||--o{ WORK_CREDIT : credits
    WORK ||--o{ WORK_CREDIT : credited_work
    CREDIT_ASSERTION ||--o{ VERSION_CREDIT : credits
    WORK_VERSION ||--o{ VERSION_CREDIT : credited_version
    CREDIT_ASSERTION ||--o{ INTERPRETATION_CREDIT : credits
    INTERPRETATION ||--o{ INTERPRETATION_CREDIT : credited_interpretation
    CREDIT_ASSERTION ||--o{ RECORDING_CREDIT : credits
    RECORDING ||--o{ RECORDING_CREDIT : credited_recording

    SOURCE_OCCURRENCE ||--o{ MUSICAL_OBSERVATION : records
    OCCURRENCE_SPAN o|--o{ MUSICAL_OBSERVATION : narrows
    OCCURRENCE_LINK ||--o{ WORK_LINK_CLAIM : may_support
    CLAIM ||--o| WORK_LINK_CLAIM : justifies
    WORK ||--o{ WORK_LINK_CLAIM : linked
    OCCURRENCE_LINK ||--o{ VERSION_LINK_CLAIM : may_support
    CLAIM ||--o| VERSION_LINK_CLAIM : justifies
    WORK_VERSION ||--o{ VERSION_LINK_CLAIM : linked
    OCCURRENCE_LINK ||--o{ INTERPRETATION_LINK_CLAIM : may_support
    CLAIM ||--o| INTERPRETATION_LINK_CLAIM : justifies
    INTERPRETATION ||--o{ INTERPRETATION_LINK_CLAIM : linked
    OCCURRENCE_LINK ||--o{ RECORDING_LINK_CLAIM : may_support
    CLAIM ||--o| RECORDING_LINK_CLAIM : justifies
    RECORDING ||--o{ RECORDING_LINK_CLAIM : linked
    OCCURRENCE_LINK ||--o{ MIX_LINK_CLAIM : may_support
    CLAIM ||--o| MIX_LINK_CLAIM : justifies
    MIX ||--o{ MIX_LINK_CLAIM : linked
    OCCURRENCE_LINK ||--o{ REPERTOIRE_LINK_CLAIM : may_support
    CLAIM ||--o| REPERTOIRE_LINK_CLAIM : justifies
    REPERTOIRE ||--o{ REPERTOIRE_LINK_CLAIM : linked
    OCCURRENCE_LINK ||--o{ SET_LINK_CLAIM : may_support
    CLAIM ||--o| SET_LINK_CLAIM : justifies
    SET ||--o{ SET_LINK_CLAIM : linked
    MEDIA_ASSET ||--o{ WORK_ASSET_CLAIM : associated
    CLAIM ||--o| WORK_ASSET_CLAIM : justifies
    WORK ||--o{ WORK_ASSET_CLAIM : uses
    MEDIA_ASSET ||--o{ VERSION_ASSET_CLAIM : associated
    CLAIM ||--o| VERSION_ASSET_CLAIM : justifies
    WORK_VERSION ||--o{ VERSION_ASSET_CLAIM : uses
    MEDIA_ASSET ||--o{ INTERPRETATION_ASSET_CLAIM : associated
    CLAIM ||--o| INTERPRETATION_ASSET_CLAIM : justifies
    INTERPRETATION ||--o{ INTERPRETATION_ASSET_CLAIM : uses
    MEDIA_ASSET ||--o{ RECORDING_ASSET_CLAIM : associated
    CLAIM ||--o| RECORDING_ASSET_CLAIM : justifies
    RECORDING ||--o{ RECORDING_ASSET_CLAIM : uses
    MEDIA_ASSET ||--o{ MIX_ASSET_CLAIM : associated
    CLAIM ||--o| MIX_ASSET_CLAIM : justifies
    MIX ||--o{ MIX_ASSET_CLAIM : uses
    MEDIA_ASSET ||--o{ REPERTOIRE_ASSET_CLAIM : associated
    CLAIM ||--o| REPERTOIRE_ASSET_CLAIM : justifies
    REPERTOIRE ||--o{ REPERTOIRE_ASSET_CLAIM : uses
    MEDIA_ASSET ||--o{ SET_ASSET_CLAIM : associated
    CLAIM ||--o| SET_ASSET_CLAIM : justifies
    SET ||--o{ SET_ASSET_CLAIM : uses
```

En cada tabla puente tipada, una fila identifica **un solo destino del tipo nombrado** y conserva el `claim_id` que justifica la relación. Las asociaciones de links/assets son una familia de puentes tipados, no una fila con un `target_type/target_id` sin FK. Las entradas de staging y las entradas confirmadas conservan, además, el vínculo a su aparición fuente.

## Entidades, claves y relaciones

Las cardinalidades describen el máximo permitido por la propuesta. El mínimo de relaciones canónicas no se usa como barrera de importación; los pendientes pueden existir sin ellas.

### A. Archivos, ejecuciones y evidencia fuente

| Entidad | Clave y campos conceptuales | Relaciones y reglas |
| --- | --- | --- |
| `source_files` | `source_file_id`; nombre literal, ruta del archivo dentro del archivo original si se conoce, MIME, disponibilidad, tamaño y hashes disponibles. | Un archivo lógico puede producir apariciones en muchas ejecuciones. Ruta y hash no son identidad musical ni una restricción de fusión. Guardar la ruta exacta y los valores de hash recibidos por separado. |
| `extraction_runs` | `run_id`; versión de extractor/formato, fecha y referencia a los insumos usados. | Una ejecución produce cero o muchas apariciones. Se conserva para comparar reextracciones. Puede omitirse solo cuando se ingresa una evidencia que no proviene de una ejecución automatizada, registrando el método alternativo. |
| `source_occurrences` | `occurrence_id`; `run_id`, `source_file_id`, `block_id` literal, `block_position`, locator, encabezado literal, texto extraído íntegro, estado de extracción y metadatos de captura. | Cada fila es una aparición de un bloque en un archivo y ejecución. `block_id` original no se reemplaza por la clave interna. Se recomienda unicidad técnica por ejecución+archivo+locator/posición cuando el extractor garantice estabilidad, no unicidad global del texto. El texto vacío es dato válido. |
| `occurrence_links` | `occurrence_link_id`; `occurrence_id`, ordinal, etiqueta de enlace literal, URL literal y tipo observado/candidato. | Una fila por enlace y aparición; URLs repetidas en distintos bloques se guardan por separado. No transformar URLs malformadas o completar partes ausentes durante la captura. |
| `media_assets` | `asset_id`; `source_file_id` obligatorio y único; tipo de medio y metadata específica si hace falta. | Es una especialización descriptiva de un archivo fuente cuando sea imagen/audio/video; no duplica ruta, tamaño o hashes que ya pertenecen al archivo. Cada archivo/ruta inventariada mantiene su identidad de origen aunque su hash coincida con otro. Links externos se conservan como `occurrence_links`, no como assets sin archivo. |
| `occurrence_assets` | `occurrence_asset_id`; `occurrence_id`, `asset_id`, rol literal/candidato y procedencia. | M:N entre apariciones y assets. Permite conservar que un medio aparece en un bloque aun si no se sabe qué representa. |
| `occurrence_spans` | `span_id`; `occurrence_id`, rango/locator dentro del texto capturado, texto exacto del fragmento y orden. | Una aparición puede tener cero o muchas segmentaciones revisables. El texto fuente completo siempre permanece; offsets son relativos a una representación/versión de extracción identificada y no se extrapolan al HTML ausente. |

**Límite de fidelidad:** el JSONL auditado conserva el texto extraído, no necesariamente los bytes ni la estructura visual del HTML. La v2 retiene ambas capas cuando el archivo original está disponible; no reconstruye HTML a partir del texto plano. Los insumos locales documentados no incluyen ZIP/HTML/JPG, así que las relaciones visuales y ciertos locators requieren recuperar y cotejar esos originales.

### B. Staging y contenedores de origen

| Entidad | Clave y campos conceptuales | Relaciones y reglas |
| --- | --- | --- |
| `staging_groups` | `staging_group_id`; archivo/página de contexto, etiqueta literal del encabezado, tipo de contenedor candidato, estado y notas. | Representa un agrupamiento observado (página, repertorio, tanda, lista, sección o tipo desconocido), sin promoverlo a `set` o `repertoire`. Puede quedar sin clasificación. |
| `staging_group_sources` | `group_source_id`; grupo, aparición fuente, rol (encabezado, contexto, continuación, etc.) y claim/procedencia. | M:N. Conserva qué bloques originan el grupo; no se asume que el nombre del archivo sea el encabezado real o un artista. |
| `staging_entries` | `staging_entry_id`; grupo, aparición y/o `span_id`, etiqueta literal, posición de bloque fuente, ordinal escrito literal, orden candidato y estado. | Un grupo tiene cero o muchas entradas. Una entrada puede no tener un destino musical; no se exige resolverla. Varias entradas pueden derivar de un mismo bloque si existen spans, y un bloque puede tener varias interpretaciones candidatas sin duplicar la fuente. |
| `group_repertoire_assertions`, `group_set_assertions` | Clave de asociación; staging group, destino tipado, claim y estado. | Promoción opcional a cero o más contenedores canónicos, siempre con decisión. No se crea un FK obligatorio `set.repertoire_id`. |

Un staging group conserva el contexto aun cuando la clasificación de todos sus bloques siga pendiente. Si un mismo conjunto de fuente se interpreta de otra manera posteriormente, se crea una nueva afirmación o asociación histórica; no se reordena ni reescribe la extracción.

### C. Afirmaciones, validación e historial

#### Afirmaciones y fuentes

`claims` representa un valor interpretado concreto, no un registro canónico mutable:

| Campo conceptual | Propósito |
| --- | --- |
| `claim_id` | Clave interna estable. |
| `predicate` | Atributo afirmado, como título de presentación, tonalidad, tipo de versión, orden de actuación, categoría o atribución. No se inventa una taxonomía musical cerrada para las anotaciones. |
| `literal_value` | Texto/valor tal como se observó, cuando exista; nulo solo si la afirmación no deriva de una cadena literal. |
| `interpreted_value` | Valor propuesto, separado del literal; puede ser nulo si aún no se interpreta. |
| `value_origin` | Extraído, inferido, aportado por revisor u otro método declarado. |
| `method` / `method_version` | Procedimiento y versión que generaron la interpretación, cuando aplique. |
| `assertion_status` | Pendiente, aceptada, rechazada, reemplazada o estado definido por el proceso de revisión. |
| `created_at`, `created_by` | Contexto de creación. |
| `supersedes_claim_id` | Enlace opcional a la afirmación que corrige/sustituye, sin borrar aquella. |

La procedencia es M:N mediante puentes tipados: `claim_occurrence_sources`, `claim_link_sources`, `claim_asset_sources` y `claim_observation_sources`, cada uno con FK a `claim_id`, una FK concreta a la evidencia y rol/fragmento citado. Así no se usa un `source_type/source_id` polimórfico sin integridad referencial. Toda afirmación interpretada aceptada requiere al menos una fuente o un motivo explícito de dato ingresado sin fuente original. Una referencia general entidad-aparición no sustituye la procedencia de un atributo.

Los destinos confirmados se representan con relaciones tipadas: por ejemplo, `work_claims`, `version_claims`, `interpretation_claims`, `recording_claims`, `mix_claims`, `set_claims` y `repertoire_claims`, cada una con su FK al tipo correcto y a `claim_id`. Una claim en staging puede no tener destino. En la fase de persistencia, una fila con destino debe tener exactamente un FK tipado y que ese tipo corresponda al predicado; no se permiten destinos a entidades incompatibles.

#### Historial de decisiones y correcciones

`review_events` (`review_event_id`, sujeto, decisión, motivo, revisor, fecha y referencia a la decisión previa si la rectifica) es append-only. El sujeto usa FK tipadas a `claim`, `staging_group` o `staging_entry` y una regla exactamente-uno; si la tecnología elegida no permite asegurar esa regla, se usan puentes/tablas de evento tipados. El estado vigente se deriva del último evento válido; **no** se mantiene otro `status` mutable que compita con ese historial.

Una corrección de valor crea una claim nueva con `supersedes_claim_id`; una corrección de decisión agrega un evento que revoca/sustituye la decisión anterior. Las claims rechazadas, contradichas o reemplazadas continúan consultables. Los valores visibles del catálogo son una **proyección** de claims aceptadas, no la única copia de los datos. No hay `ON DELETE CASCADE` desde entidades de catálogo hacia fuentes, claims o decisiones.

#### Identidad de las claims

Una claim puede estar vinculada a:

- una propiedad de obra/versión/interpretación/grabación;
- una entrada o contenedor confirmado;
- una asociación de crédito, enlace, recurso o taxonomía;
- una propuesta de entidad/relación todavía en staging.

El destino se expresa en una tabla puente tipada. No se introduce una tabla genérica con `entity_type` y `entity_id` sin restricción referencial. Varias claims pueden afirmar el mismo predicado con valores contradictorios y fuentes distintas; resolver el conflicto es una decisión registrada, no una operación de sobrescritura.

### D. Catálogo musical tipado

| Entidad | Clave y cardinalidad | Contenido y límites |
| --- | --- | --- |
| `works` | `work_id`; una obra tiene 0..N versiones. | Identidad abstracta aprobada. Título de presentación y alias son claims. Una obra puede existir confirmada sin versión ni grabación; la ausencia de esos hijos no bloquea la importación. |
| `work_versions` | `work_version_id`, `work_id`; cada versión pertenece a exactamente una obra; una obra puede tener cero versiones. | Variante musical revisada. No tiene un único campo fuente autoritativo para letra/acordes. Tonalidad, arreglos, transcripciones y anotaciones se conservan como claims/observaciones múltiples. No usar unicidad por título, tonalidad, texto o hash. |
| `interpretations` | `interpretation_id`; destino tipado a exactamente un `work_version` o `mix_edition`. | Realización concreta cuando haya evidencia suficiente. Artistas, contexto, fecha y carácter en vivo/estudio son claims opcionales; no se inventan por URL o nombre de página. Una versión puede tener cero o muchas interpretaciones. |
| `recordings` | `recording_id`, `interpretation_id` cuando se haya establecido esa relación; identidad de captura y estado. | Una interpretación puede tener cero o muchas grabaciones. Una grabación puede tener cero o muchos recursos/URLs asociados (archivo, video, plataforma, edición o mirror), todos con procedencia. Los enlaces no crean una grabación automáticamente. Una referencia sin interpretación confirmada permanece como recurso observado/candidato. |
| `artists` | `artist_id`; nombre/tipo de presentación por claims. | Persona, grupo u otro tipo respaldado. No se crea automáticamente desde filename, etiqueta o crédito compuesto. |
| `credit_assertions` | `credit_assertion_id`; texto literal íntegro, estado, claim y fuentes. | Conserva el crédito original indivisible aunque el análisis de partes esté incompleto. |
| `credit_parts` | `credit_part_id`, `credit_assertion_id`, orden literal/candidato, texto de parte, `artist_id` opcional y estado. | Un crédito tiene cero o muchas partes candidatas. Resolver una parte no confirma las demás. Roles y orden solo se aprueban si la fuente lo respalda. |
| `work_credits`, `version_credits`, `interpretation_credits`, `recording_credits`, `mix_credits` | FKs tipadas al objeto y a `credit_assertion_id`, más role/order claims. | Relaciones M:N con artistas a través de partes aprobadas. Se restringe cada tabla al tipo de sujeto permitido; no se acreditan genéricamente categorías, géneros o archivos. |
| `mixes` | `mix_id`; identidad compuesta aprobada, opcional. | Contenedor distinto de cada obra individual. Puede estar en staging mientras identidad/segmentos están pendientes. |
| `mix_editions` | `mix_edition_id`, `mix_id`; opcional y solo cuando se haya definido/evidenciado una forma/orden distinta. | No se crea una edición por repetición de un bloque. Puede contener cero componentes resueltos mientras el arreglo textual siga en revisión. |
| `mix_components` | `component_id`, `mix_edition_id`, orden, texto literal/span, referencia, estado y destino opcional. | Destino confirmado a exactamente uno de `work_version_id` o `nested_mix_edition_id`; si no se resuelve, ambos quedan nulos y el texto/ref se conservan. Se permiten duplicados y partes sin título. Anidamiento requiere política aprobada y validación de aciclicidad; no hay autorrelaciones sin control. |
| `repertoires`, `sets` | `repertoire_id`, `set_id`; identidad y nombre como claims. | Son tipos separados y pueden quedar vacíos/incompletos. No se asume que toda página temática sea un repertorio ni que todo grupo `TANDA` sea una secuencia de actuación confirmada. |
| `repertoire_entries`, `set_entries` | ID de entrada, contenedor, fuente/span, etiqueta literal, campos de orden y destino opcional. | Entrada confirmada apunta a exactamente un `work_version` o `mix_edition`; pendiente puede no tener destino. El mismo objetivo puede repetirse. Las dos tablas no se fusionan por similitud estructural. |
| `repertoire_set_assertions` | ID de relación, `repertoire_id`, `set_id`, claim y estado. | Relación opcional M:N; no se asume propiedad exclusiva ni se crea por defecto. Hasta confirmarla, la tanda y el repertorio se conservan como contenedores separados. |

#### Contenido, tonalidad y anotaciones

`musical_observations` almacena observaciones extraídas con `occurrence_id`, `span_id` opcional, clase literal/candidata, texto íntegro, locator/rango, extractor y claim. Puede contener acorde, letra, indicación, observación libre, segmento o texto mixto. La tipificación es opcional, extensible y revisable; una cadena sin clasificar sigue siendo válida.

Las `version_content_claims` y `mix_content_claims` relacionan estas observaciones con versiones/arreglos solo cuando haya aprobación. Una observación no se vuelve texto canónico exclusivo. Para tonalidad se conserva el literal (si existe) y aparte una interpretación, estado y fuente. `leadingChordCandidate` no es una tonalidad confirmada. Los campos específicos como tonalidad declarada, orden de secciones o alineación de acordes solo se materializan tras validar su semántica y preservan el texto fuente.

La fuente íntegra permanece en `source_occurrences.extracted_text`; una sección musical derivada apunta al `span_id` o a la ocurrencia y conserva el texto del fragmento. Se permite anotación asociada a versiones de canción y a ediciones de mix. No se exige una gramática de acordes/letras.

### E. Orden, enlaces y recursos

#### Orden de secuencias

Cada `staging_entry`, `repertoire_entry`, `set_entry` y `mix_component` conserva, cuando exista, estos campos **distintos**:

1. `source_block_position`: posición del bloque en el archivo/extracción.
2. `source_ordinal_literal`: ordinal o número escrito en el encabezado/cuerpo exactamente como aparece.
3. `source_sequence_order`: orden de fuente observado dentro del contenedor, con su método/locator; no se equipara a orden de actuación.
4. `performance_position`: orden de interpretación propuesto/revisado, nullable y respaldado por claim.

El orden incompleto, repetido, desconocido o disputado no se corrige con secuencias artificialmente consecutivas. `UNIQUE(container, performance_position)` solo puede aplicarse a órdenes aprobados si la decisión de dominio lo requiere; no se aplica a ordinales fuente ni pendientes. Se permiten huecos, repetición de canciones y entradas sin destino.

#### Enlaces externos

`occurrence_links` es el registro literal por aparición: URL exacta (incluida una URL malformada), texto enlazado, ordinal y fuente. No se normaliza ni deduplica durante la captura.

Las asociaciones aprobadas se almacenan con tablas tipadas (`work_link_claims`, `version_link_claims`, `interpretation_link_claims`, `recording_link_claims`, `mix_link_claims`, `repertoire_link_claims`, `set_link_claims`, y si se necesita, asociación a una entrada específica). Cada fila referencia la `occurrence_link_id` y un claim de alcance/estado. Un enlace puede tener varias asociaciones aprobadas solo con evidencia; sin resolución permanece ligado únicamente a la aparición.

Para vínculo a una entrada concreta, usar `repertoire_entry_link_claims` o `set_entry_link_claims`, con FK a la entrada correspondiente, a `occurrence_link_id` y al claim. No se usa un `entry_type/entry_id` polimórfico.

#### Imágenes y otros recursos

`occurrence_assets` asocia recurso con una aparición fuente. Las asociaciones catalogadas se expresan mediante puentes tipados (`work_asset_claims`, `version_asset_claims`, `interpretation_asset_claims`, `recording_asset_claims`, `mix_asset_claims`, `repertoire_asset_claims`, `set_asset_claims`), con claim de rol/alcance y fuente. No se usa una asociación polimórfica sin FK.

Un mismo asset puede aparecer en varios contextos mediante `occurrence_assets` y asociaciones tipadas; cada copia/ruta original conserva su propio `source_file`/asset aunque los bytes tengan el mismo hash. El MD5 registrado se conserva como evidencia aunque sea débil; no es una clave ni prueba pertenencia a una canción. La disponibilidad del binario se registra explícitamente. Archivos ausentes no se sustituyen por una asociación supuesta a partir del nombre de carpeta.

Si un recurso pertenece a una entrada particular, usar `repertoire_entry_asset_claims` o `set_entry_asset_claims` tipadas con la evidencia de asociación.

### F. Categorías y géneros aún no resueltos

Las etiquetas fuente se guardan como observaciones/claims literales y su clasificación permanece pendiente. `categories`/`genres` canónicos y sus relaciones tipadas se habilitan únicamente después de establecer qué significa cada etiqueta y a qué tipo de objeto puede aplicarse. No se crea de antemano una relación exclusiva `song_category` o `song_genre` que descarte etiquetas de repertorio, tanda o versión.

## Restricciones e invariantes conceptuales

1. **Conservación de fuente:** `source_occurrences`, `occurrence_links`, rutas de asset y eventos de extracción no se editan por una corrección editorial. Corrección de extracción = nueva ejecución.
2. **Claves:** usar IDs internos estables; conservar `block_id`, filenames, URL, ordinales y hashes originales como valores fuente, no como claves primarias globales.
3. **No deduplicación automática:** no hay `UNIQUE` sobre título, texto, tonalidad, créditos, URL o huella. Coincidencias generan candidatos de relación.
4. **Afirmación completa:** una interpretación aceptada debe enlazar a la evidencia concreta (ocurrencia/span/enlace/asset) o documentar por qué no existe evidencia. Resolver un dato no resuelve automáticamente los otros campos del mismo bloque.
5. **Validación append-only:** cada decisión/corrección agrega evento/claim; estados vigentes se calculan desde el historial y no se mantiene una columna paralela mutable como fuente de verdad.
6. **Destino tipado:** tabla de relación específica por tipo de objeto. Una entrada resuelta o componente resuelto tiene exactamente un destino permitido; si está pendiente, ninguno. Nunca dos destinos a la vez.
7. **Cardinalidad progresiva:** obras con cero versiones, versiones sin interpretaciones, interpretaciones sin grabaciones y contenedores con entradas pendientes son estados válidos. La completitud editorial es estado/claim, no requisito estructural de importación.
8. **Orden:** posiciones fuente y literales pueden repetirse o tener huecos. Restricciones de unicidad se limitan a un orden de actuación confirmado y solo si se valida esa regla.
9. **Composición acíclica:** si se aprueba mix anidado, el grafo de inclusión no puede contener ciclos ni un mix como componente de sí mismo. Si no se puede validar, anidamiento queda deshabilitado y se conserva el texto fuente.
10. **Sin borrado en cascada:** retirar una entidad de la vista del catálogo no elimina sus fuentes, claims, asociaciones históricas, decisiones ni referencias. Borrado físico de fuente no es parte de la operación ordinaria.
11. **Trazabilidad de asociación:** los vínculos a artistas, enlaces, assets, categorías, entradas y versiones llevan su propia claim/procedencia. No heredan automáticamente procedencia de una entidad padre.
12. **Separación asset/recording/link:** archivo multimedia, enlace externo, grabación e interpretación son entidades/observaciones distintas. Una misma grabación puede tener varios recursos; URL repetida no confirma que se trate de la misma grabación.

## Ejemplos basados en la auditoría

| Evidencia | Tratamiento v2 | No se debe inferir |
| --- | --- | --- |
| `7 LUNAS_.html::003` contiene en un único bloque encabezados y secciones como “7 LUNAS”, “ROSA PURPURA”, “EXOTICA”, “LOCO CORAZÓN”, “Costañera” y “Chica Cósmica”. | Una `source_occurrence` con el texto completo. Si una revisión valida límites, se agregan `occurrence_spans`/observaciones ordenadas que citan el mismo bloque; cada segmento puede esperar destino propio. | Que el bloque sea una sola obra, o que cada encabezado ya sea una obra/version confirmada. No partir ni reescribir el texto original. |
| `ANGORA.html::004` y `RUSKAYA_.html::003` comparten encabezado candidato “05 - RUSSKAYA - Prueba de amor” y acorde candidato `G-`; textos completos distintos (426 y 630 caracteres). | Dos apariciones fuente. Dos observaciones/transcripciones independientes, cada una con su evidencia. Una claim revisada puede relacionarlas con la misma obra/versión, o mantenerlas separadas. | Que el acorde igual o el título compartido pruebe misma versión; que el texto de una sustituya a la otra. |
| `ADA.html::002` tiene señales de teclado y fuga. | Texto integral más observaciones libres/etiquetadas opcionales asociadas a span y fuente. Se pueden relacionar a una versión o interpretación al resolverse. | Una gramática obligatoria de anotaciones o una clasificación automática definitiva de cada línea. |
| `nueva tanda.html::004`, “Eclipse - Mix Villeras 1”, es candidato de mix con 906 caracteres; aparece también en `ECLIPSE.html::004` y `TANDA 5.html::004`. | Tres apariciones, cada una con fuente/posición/enlaces propios. Se puede crear un staging group y componentes en orden solo cuando los spans/componentes estén revisados. Mix/edición y links a obras quedan opcionales. | Que haya tres mixes o una sola versión idéntica; que cada parte del bloque sea una canción identificada. |
| Siete páginas candidatas de tanda/secuencia reúnen 174 bloques; `TANDA 1.html::001` es encabezado y `TANDA 1.html::004` una aparición posterior. | `staging_group` con encabezado y miembros documentados; cada entrada conserva posición fuente y ordinal literal. Crear `set`/`repertoire` y performance order mediante claims revisadas. | Que todo bloque de la página sea una entrada de actuación o que `block_position` sea el orden tocado. |
| “La Konga, Nahuel Pennisi - UNIVERSO PARALELO (Video Oficial)” figura como cadena compuesta candidata en tres referencias del inventario de atribuciones. | Guardar el crédito literal completo; candidato de partes con artista nulo hasta revisión; enlace observado por su bloque. Solo luego se crean créditos a artistas/interpretación/grabación con rol y orden validados. | Que las dos partes sean artistas confirmados, que el sufijo sea título/versión y que el video corresponda a la versión musical de la nota. |
| Hay 1.275 apariciones YouTube en JSONL frente a 1.251 en XLSX; 24 pares archivo/URL quedan discrepantes. Hay además 21 enlaces externos no YouTube. | Conservar todos los `occurrence_links` con procedencia y cadenas exactas. Reconciliación genera claims/eventos, nunca eliminación de los 24 pares. URL vinculada a grabación solo si se valida. | Que cada URL equivalga a una grabación; que la discrepancia sea duplicación descartable. |
| Inventario de 116 rutas de imágenes, 26 hashes MD5 distintos y grupos de hash repetido. | Assets/rutas y asociaciones a ocurrencias independientes. Asociar a obra, repertorio, versión, interpretación o grabación solo mediante claim respaldada; hash igual puede ayudar a cotejar bytes, no a establecer contexto. | Que imágenes con el mismo hash sean intercambiables o pertenezcan a la misma obra. |
| 16 bloques tienen texto extraído vacío; páginas de teoría/piano incluyen candidatos didácticos. | Conservar el bloque vacío, su estado `pending_source_content`, archivo/posición y recursos candidatos. Dejar extracción/contenido sin resolver hasta recuperar/cotejar fuentes. | Rellenar texto, descartar el bloque o inferir una pieza desde la página. |
| 220 grupos de encabezado repetido/593 apariciones; 100 grupos con textos distintos; 159 grupos de textos exactamente iguales/353 apariciones. | Mantener cada aparición y claims independientes. La identidad se resuelve por decisión explícita, con fuentes múltiples. | Deduplicar por agrupación, hash o igualdad de texto. |

Los conteos anteriores son los publicados por la auditoría. El ZIP/HTML/JPG no está disponible en los insumos locales documentados; ejemplos de offsets, links visuales e imágenes no pueden validarse contra el original binario con esa evidencia.

## Matriz de resolución de las observaciones críticas

| Observación del informe crítico | Resolución prevista en v2 | Estado |
| --- | --- | --- |
| **C1 — Procedencia a nivel de entidad, no de cada dato** | `claims` con `claim_sources` concreta por atributo/relación y sujeto mediante puentes tipados; afirmaciones contradictorias coexisten y la decisión de prioridad queda registrada. | Resuelta en diseño; la política de precedencia requiere confirmación. |
| **C2 — Un único campo de letra/transcripción por versión** | Texto fuente inmutable por aparición; `musical_observations`/`version_content_claims` múltiples, cada una con span, claim y fuente. La transcripción visible es proyección, nunca copia exclusiva. | Resuelta en diseño; si diferencias concretas implican otra versión es decisión musical. |
| **C3 — Sin contenedor candidato para secuencias** | `staging_groups`, `staging_group_sources` y `staging_entries` conservan agrupación/entradas antes de confirmar `set` o `repertoire`; orden por separado. | Resuelta en diseño; interpretar el grupo exige revisión humana. |
| **C4 — No hay grabación separada de versión/enlace** | `work` → `work_version` → `interpretation` → `recording`, con relación de recording a recursos/URLs y opcionalidad en cada etapa. | Resuelta en diseño; metadata mínima de grabación por confirmar. |
| **A1 — Superentidad admite tipos incompatibles** | No hay `catalog_entities` como destino universal. Puentes y claims son tipados, con FK al tipo permitido y exactamente un destino por fila. | Resuelta técnicamente; lista final de tipos/roles requiere validación. |
| **A2 — Cambios canónicos sin historial** | Claims/eventos append-only, correcciones por nueva claim con `supersedes`, estado derivado; catálogo como proyección. | Resuelta en diseño; retención/editorial workflow por confirmar. |
| **A3 — Enlace/recurso sin contexto específico** | Observaciones por aparición; bridges de asset/enlace por tipo de destino, incluyendo work/version/interpretation/recording/mix/repertoire/set y entrada donde aplique. Todo vínculo tiene claim. | Resuelta en diseño; alcance de medios para imágenes ausentes requiere recuperar originales. |
| **A4 — Créditos compuestos sin partes revisables** | Claim conserva crédito literal; cero o más `credit_parts` con estado/orden/artist opcional; créditos aprobados tipados por objeto/rol. | Resuelta en diseño; interpretación de créditos requiere revisión. |
| **A5 — Anotaciones solo en versión de canción** | Observaciones libres ligadas a fuente/span; claims tipadas permiten asociarlas a versión y edición de mix, sin formato obligatorio. | Resuelta en diseño; vocabulario opcional queda pendiente de validar. |
| **M1 — Cardinalidad `REPERTOIRE`–`SET` no verificada** | Sin `set.repertoire_id` obligatorio. Asociación explícita M:N opcional con claim, que puede permanecer inexistente. | Resuelta técnicamente; cardinalidad real requiere evidencia/confirmación. |
| **M2 — Posiciones mezclan fuente y orden confirmado** | Campos independientes para `source_block_position`, `source_ordinal_literal`, `source_sequence_order` y `performance_position`; cada interpretación de orden tiene claim. | Resuelta en diseño; criterio de orden confirmado requiere decisión. |
| **M3 — Semántica de mix/edición y ciclos** | `mix` como contenedor y `mix_edition` opcional solo para variante estructural aprobada; componentes mantienen texto y posición. Anidamiento cerrado hasta definir política; si se abre, DAG sin ciclos. | Parcial: estructura resuelta; versión de mix y anidamiento requieren confirmación. |
| **M4 — Doble vínculo de procedencia** | `claim_sources` es la autoridad para procedencia de un valor/relación; se elimina la duplicidad entre puente genérico entidad-fuente y `source_occurrence_id` ad hoc. | Resuelta en diseño. |
| **M5 — Categorías/géneros aplican solo a canción** | Etiquetas permanecen como claims/candidatos; no se elige sujeto/taxonomía canónica ni se restringe a work hasta revisar el significado. | Parcial: pérdida evitada; sujeto y taxonomía requieren confirmación. |
| **M6 — Obra exige versión para existir** | Work puede tener cero versiones; completitud/publicación se representa como claim/estado editorial, fuera de restricciones de ingestión. | Resuelta en diseño. |
| **M7 — Entidades opcionales/no validadas** | `mix_edition` y alias son opcionales; no se infieren desde repeticiones/grafías. `extraction_run` solo describe proceso real; no es entidad musical. Se mantienen `set` y `repertoire` separados. | Resuelta en diseño; adopción de alias y semántica de mix requieren evidencia. |

## Decisiones técnicas frente a decisiones humanas

### Decisiones técnicas que fija esta v2

- Fuente y derivaciones son capas distintas; bloque, link y asset observados no se sobrescriben.
- Las afirmaciones guardan procedencia granular; el estado no compite con una copia mutable del historial.
- Las entidades musicales son tipadas. Obra, versión, interpretación, grabación y mix no se colapsan.
- Los contenidos/transcripciones y anotaciones son multivaluados y vinculados a su fuente; el literal se preserva.
- Staging conserva contenedores, entradas, fragmentos candidatos y orden antes de promoción.
- Las relaciones no confirmadas permanecen vacías/pendientes; cardinalidades de catálogo no bloquean la captura.
- Los enlaces y recursos se asocian mediante relaciones tipadas, con ocurrencia fuente y claim.
- No se deduplica por título/texto/URL/hash; los reemplazos y decisiones se registran como eventos aditivos.

### Confirmación humana necesaria antes de fijar el catálogo o política editorial

1. **Identidad obra/versión:** qué evidencia y diferencias justifican una obra compartida, una versión distinta o solo otra transcripción de la misma versión. Los grupos auditados no resuelven esto automáticamente.
2. **Versión/interpretación:** criterio para considerar arreglo/tonalidad como versión versus una decisión de ejecución; qué caracteriza una interpretación identificable y qué metadata de ella es necesaria.
3. **Grabación:** metadata mínima requerida (p. ej., título/edición/plataforma/duración/fecha) y si una referencia sin URL puede identificarse como grabación. Ningún enlace actual se debe asumir una grabación.
4. **Mix:** si `mix_edition` es necesario en la primera etapa, qué cuenta como edición diferente y si se permitirán mixes anidados. Hasta acordarlo se conservan grupos y componentes candidatos sin anidamiento canónico.
5. **Secuencias:** qué fuentes prueban que existe un `set` o repertorio; si una tanda puede pertenecer a varios repertorios; cuándo el orden fuente equivale al orden interpretativo y si se admiten empates.
6. **Créditos:** cómo representar grupo, persona, colaboración, crédito invertido, alias, roles y orden; qué partes pueden aprobarse independientemente sin cambiar la cadena original.
7. **Tonalidad/anotación:** qué grafías explícitas significan tonalidad, qué anotaciones tipar (si alguna) y si se requiere estructurar letras/acordes. Acordes candidatos no se elevan automáticamente a tonalidad.
8. **Taxonomía:** qué etiquetas son categorías, géneros, artista, repertorio, índice u otra cosa y qué entidades admiten cada clasificación.
9. **Recursos y URL:** a qué objeto/contexto se aplica cada enlace o imagen; cómo resolver las 24 discrepancias de YouTube y cómo cotejar imágenes cuando se recuperen binarios. La URL literal se conserva sin resolver.
10. **Fuente física y retención:** disponibilidad/ubicación de ZIP, HTML, JPG y recursos enlazados; periodo de retención, acceso y responsables de revisión. La evidencia actual valida extracción contra los insumos disponibles, no todos los originales binarios.
11. **Proceso de aprobación:** quién puede aceptar/revocar claims, cómo se resuelven desacuerdos y qué vistas editoriales exponen claims contradichas. No es requisito para conservar datos en staging.

## Evaluación y límites

La v2 corrige a nivel de diseño las observaciones críticas y de prioridad alta al definir procedencia por afirmación, staging de secuencias, contenido multifuente, entidades separadas de interpretación/grabación, asociaciones tipadas e historial no destructivo. No decide cuestiones musicales que la auditoría deliberadamente dejó sin resolver.

La validación de implementación no aplica: no se generó SQL, no se cambió `docs/data-model.md`, no se modificó ningún informe o insumo y no se importó ni normalizó contenido. Los originales HTML/ZIP/JPG faltantes siguen limitando la validación visual y la atribución de medios.

## Fuentes de evidencia consideradas

- [revision-critica-modelo.md](./revision-critica-modelo.md) y [modelo-datos-consolidado.md](./modelo-datos-consolidado.md).
- [docs/data-model.md](../data-model.md).
- [estadisticas-auditoria.md](./estadisticas-auditoria.md), [datos-musicales-pendientes.md](./datos-musicales-pendientes.md), [duplicados-y-versiones.md](./duplicados-y-versiones.md), [inventario-tandas-y-repertorios.md](./inventario-tandas-y-repertorios.md), [atribuciones-dudosas.md](./atribuciones-dudosas.md), [inventario-imagenes.csv](./inventario-imagenes.csv), [enlaces-externos.csv](./enlaces-externos.csv), [youtube-discrepancies.csv](./youtube-discrepancies.csv), [clasificacion-bloques.jsonl](./clasificacion-bloques.jsonl) y [coincidencias-candidatas.jsonl](./coincidencias-candidatas.jsonl).

