# MAMBA — Auditoría independiente de aceptación del modelo v2

## Dictamen general

**NO APROBADO**

La v2 corrige varias debilidades sustantivas del modelo consolidado: separa las apariciones fuente de las entidades musicales, contempla transcripciones múltiples, staging de secuencias, grabaciones, relaciones tipadas y un historial aditivo. También preserva como pendientes las atribuciones, enlaces y clasificaciones no verificadas.

No obstante, **el texto todavía no define un modelo internamente consistente para pasar a SQL**. Hay divergencias entre el diagrama y las cardinalidades descritas; varias reglas de exclusión entre tablas tipadas se declaran pero no se pueden deducir de la estructura propuesta; el estado de una afirmación tiene dos fuentes de verdad; y no queda trazado el paso de una entrada de staging a su entrada canónica. Estos son problemas estructurales, no decisiones musicales que deban resolverse por intuición.

La v2 está bien encaminada como diseño de requisitos, pero requiere las correcciones imprescindibles enumeradas abajo antes de aceptarla como contrato conceptual para una implementación.

## Alcance y método

Leí [modelo-datos-v2.md](./modelo-datos-v2.md), [revision-critica-modelo.md](./revision-critica-modelo.md), [modelo-datos-consolidado.md](./modelo-datos-consolidado.md) y [docs/data-model.md](../data-model.md). Para cotejar afirmaciones y casos concretos consulté [clasificacion-bloques.jsonl](./clasificacion-bloques.jsonl), [_insumos_locales/Contenido_Original_MAMBA_por_bloque.jsonl](./_insumos_locales/Contenido_Original_MAMBA_por_bloque.jsonl), [coincidencias-candidatas.jsonl](./coincidencias-candidatas.jsonl), [clasificacion-bloques.csv](./clasificacion-bloques.csv), [duplicados-y-versiones.md](./duplicados-y-versiones.md), [inventario-tandas-y-repertorios.md](./inventario-tandas-y-repertorios.md), [atribuciones-dudosas.md](./atribuciones-dudosas.md), [inventario-artistas.md](./inventario-artistas.md), [datos-musicales-pendientes.md](./datos-musicales-pendientes.md), [estadisticas-auditoria.md](./estadisticas-auditoria.md), [inventario-imagenes.csv](./inventario-imagenes.csv), [enlaces-externos.csv](./enlaces-externos.csv) y [youtube-discrepancies.csv](./youtube-discrepancies.csv).

Contrasté directamente los registros JSONL de los ejemplos enumerados en este informe y sus longitudes/campos de origen. Para cifras que comparan XLSX y JSONL me basé en los resultados publicados por los informes de auditoría; no reabrí el libro XLSX de forma independiente. Los originales ZIP/HTML/JPG no están disponibles en los insumos locales descritos, por lo que no se puede certificar fidelidad binaria ni ubicación visual.

## Matriz de requisitos de aceptación

| # | Requisito | Estado | Evidencia y evaluación |
| --- | --- | --- | --- |
| 1 | Distinguir obra, versión, interpretación y grabación con relaciones no ambiguas | **Parcial** | El glosario separa los cuatro conceptos y define `work_version` → `interpretation` → `recording`. Pero el diagrama permite que una `interpretation` se relacione a la vez con `WORK_VERSION` y `MIX_EDITION`, mientras la tabla dice que el destino es exactamente uno. Además, `INTERPRETATION ||--o{ RECORDING` exige en el diagrama una interpretación para cada recording, pero la entidad `recordings` permite que `interpretation_id` no esté establecido. |
| 2 | Cada dato interpretado conserva procedencia, original, ubicación y estado | **Parcial** | `claims` + puentes de fuente tipados, `occurrence_spans` y eventos aportan una base adecuada. Sin embargo, `assertion_status` aparece como campo de claim y también se dice que el estado se deriva de `review_events`; no hay campo definido para la justificación cuando una claim aceptada carece de fuente; tampoco se especifica cómo evitar que la misma claim quede asignada a varios sujetos tipados incompatibles. |
| 3 | Conservar transcripciones distintas aunque parezcan la misma canción | **Parcial** | La fuente permanece por aparición y `musical_observations`/`version_content_claims` permiten múltiples textos sin hacer uno ganador. El ejemplo RUSSKAYA comprueba por qué hace falta. Pero `version_content_claims` se menciona sin definir clave, cardinalidad ni la relación explícita claim–observación–versión en el diagrama. |
| 4 | Preservar bloques, mixes/medleys, tandas y repertorios con estructura, anidamiento y orden | **Parcial** | Se propone conservar bloque íntegro, spans, `staging_groups`, entradas y cuatro clases de orden; los componentes de mix admiten destino pendiente y anidamiento condicionado a política acíclica. Falta especificar la resolución/promoción de cada `staging_entry` hacia una `set_entry` o `repertoire_entry`, y el diagrama da a cada staging group un único archivo contextual mientras `staging_group_sources` admite varios orígenes. |
| 5 | Créditos múltiples y atribuciones dudosas pendientes | **Parcial** | `credit_assertions` conserva el literal y `credit_parts` permite partes sin `artist_id`, con resolución parcial. Sin embargo, `credit_assertions` duplica `status`, `claim` y `sources` que ya existen en claims/eventos sin determinar cuál es la autoridad; además, el diagrama no muestra el vínculo de `CREDIT_ASSERTION` con `CLAIM`. |
| 6 | Videos, enlaces e imágenes sin asociación prematura | **Parcial** | `occurrence_links` y `occurrence_assets` mantienen observaciones por aparición; las asociaciones a obra, versión, interpretación, grabación, mix, repertorio y tanda son opcionales y tipadas. La v2 no fusiona links con recordings. Aun así, la exclusión de asociaciones incompatibles depende de restricciones globales no especificadas y el diagrama no refleja todos los puentes de medios/entradas descritos en el texto. |
| 7 | Anotaciones libres y estructuradas sin formato no validado | **Cumplido** | `musical_observations` conserva texto literal y admite tipificación opcional, spans y claims, incluida anotación de versiones de canción y mixes. Es correcto no convertir líneas con forma de acorde o marcadores en tonalidades/tipos musicales confirmados. |
| 8 | Cardinalidades, claves, restricciones y reglas de borrado coherentes | **Incumplido** | Hay contradicciones de cardinalidad para `interpretation`/`recording`; la afirmación de “exactamente un sujeto” no queda garantizada entre múltiples puentes tipados; el estado de claim se duplica; y las restricciones para conflictos de claims aceptadas no determinan la proyección vigente. La regla de no cascada y las claves de fuente sí son buenas salvaguardas, pero no corrigen esas contradicciones. |
| 9 | Ejemplos fundamentados en registros reales | **Cumplido** | Los bloques y conteos comprobados corresponden a JSONL/CSV e informes de la auditoría. La v2 generalmente los presenta como candidatos y no como identidades confirmadas. Hay que mantener esa cautela: los originales binarios no están disponibles para verificar estructura visual o asociaciones de imágenes. |
| 10 | Importar incompleto y conservar evidencia sin resolver relaciones | **Parcial** | El staging permite texto vacío, contenedores pendientes y destinos nulos; `works` puede tener cero versiones y no hay obligación de identificar grabaciones. Pero la falta de una relación de promoción entre staging y catálogo deja incierto cómo un item resuelto conserva su identidad de origen y su historia de revisión al pasar a entradas canónicas. |

## Hallazgos que impiden la aprobación

### C1. Exclusividad de destinos tipados no está formalizada

La v2 reemplaza correctamente el supertipo genérico por relaciones tipadas, pero afirma que una claim confirmada tiene **exactamente un** destino sin definir la exclusividad entre esas tablas. `CLAIM` puede relacionarse con `WORK_CLAIM`, `VERSION_CLAIM`, `INTERPRETATION_CLAIM`, `RECORDING_CLAIM`, etc. El diagrama no impide que una misma claim termine en dos puentes distintos (por ejemplo, work y versión).

El mismo problema se repite en dos relaciones musicales:

- `interpretations` tiene destino “a exactamente un `work_version` o `mix_edition`”, pero el diagrama incluye dos relaciones independientes y no define una regla disjunta entre ellas.
- `mix_components` puede apuntar a `work_version_id` o `nested_mix_edition_id`, y el texto exige exactamente uno cuando está resuelto; no especifica la restricción de exclusión entre ambos destinos.

Decir “exactamente uno” no basta si el diseño admite dos FK opcionales almacenadas en puentes distintos sin una restricción que descarte dobles asociaciones. La validación también debe cubrir el tipo de `predicate` y evitar valores interpretados aplicados a sujetos semánticamente incompatibles.

**Corrección imprescindible:** especificar un mecanismo de exclusividad verificable entre tipos para claims, interpretaciones y componentes; los estados pendientes pueden tener cero destino, pero el estado aceptado debe tener uno, no dos. No se debe resolver esto con un `target_type/target_id` sin FK.

### C2. El estado de claim contradice el historial append-only

La tabla de campos de `claims` incluye `assertion_status` (pendiente/aceptada/rechazada/reemplazada). Luego se afirma que el estado vigente se deriva de `review_events` y que no habrá otro `status` mutable. Ambas reglas no pueden ser simultáneamente la fuente de verdad sin explicar si `assertion_status` es solo un valor inicial, una proyección/caché o el estado actual.

También se dice que una claim aceptada sin fuente original requiere “un motivo explícito”, pero no se define ese campo ni una relación obligatoria con el `review_event` que lo contiene. “Último evento válido” no define qué pasa con decisiones concurrentes, eventos contradictorios o claims aceptadas simultáneamente con valores incompatibles para el mismo sujeto y predicado.

**Corrección imprescindible:** definir una sola autoridad para el estado y la resolución. Especificar cómo se registra la justificación de claims sin fuente, cómo se rectifican decisiones y cómo la proyección elige (o declara conflicto entre) afirmaciones aceptadas. No asumir que el orden temporal decide prioridad.

### C3. No se especifica cómo se promueve una entrada de staging sin perder continuidad

`staging_groups` y `staging_entries` resuelven la carencia del modelo anterior: permiten guardar la agrupación y el orden antes de confirmar una tanda. Sin embargo, `staging_entries` no define una relación tipada opcional con el `work_version`/`mix_edition` candidato ya confirmado ni un vínculo de promoción con `set_entries` o `repertoire_entries`. Las entradas canónicas llevan fuente/span, pero eso no identifica inequívocamente qué registro de staging se revisó ni qué decisión produjo la promoción.

El texto presenta `group_repertoire_assertions` y `group_set_assertions`, pero no equivalente para la resolución/promoción de cada **entrada**. Es una laguna material para importación progresiva, revisión parcial y reconstrucción del contexto original.

**Corrección imprescindible:** definir una asociación tipada e histórica de `staging_entry` a su destino/entrada canónica y a la claim/decisión de promoción. Debe permitir cero destino mientras esté pendiente y varios eventos de revisión sin duplicar la aparición fuente.

### C4. Las cardinalidades de interpretación/grabación difieren entre diagrama y tablas

En el diagrama, `INTERPRETATION ||--o{ RECORDING` establece que cada recording pertenece a exactamente una interpretación. La tabla permite `interpretation_id` “cuando se haya establecido” y dice que una referencia sin interpretación confirmada permanece como recurso observado/candidato. Falta decidir si:

1. un recording identificado puede existir con interpretación pendiente; o
2. mientras la interpretación no se resuelva solo existe un recurso/claim en staging y no un `recording`.

La diferencia afecta la cardinalidad mínima y la transición desde staging; no debe quedar representada de una forma en el diagrama y otra en el contrato textual.

**Corrección imprescindible:** elegir una cardinalidad única y alinear tabla, diagrama y estado de staging. No inferir interpretación desde que haya un video o URL.

## Observaciones adicionales

### H1. `credit_assertions` duplica estado, valor y procedencia

`credit_assertions` conserva `texto literal íntegro`, `estado`, `claim` y `fuentes`, mientras `claims` ya contiene `literal_value`, `assertion_status` y las relaciones de fuente. Sin aclaración, puede haber dos textos literales o dos estados distintos para el mismo crédito. El diagrama enlaza `CREDIT_ASSERTION` con `CREDIT_PART` y con créditos tipados, pero no con `CLAIM`, aunque el texto dice que sí tiene una claim.

**Precisar:** si `credit_assertion` es la observación literal inmutable o una afirmación revisable; conservar el literal en un único lugar autoritativo y obtener el estado del historial. Las partes candidatas sí pueden tener claims/estados independientes.

### H2. El modelo de contenido múltiple no está completamente conectado en el diagrama

La prosa introduce `musical_observations`, `version_content_claims` y `mix_content_claims`, pero el diagrama omite las dos relaciones de contenido. Tampoco enumera sus claves/FK ni cardinalidades en la tabla de entidades. Eso impide comprobar visualmente que cada transcripción tenga simultáneamente:

- su aparición o fragmento fuente;
- su texto literal propio;
- cero o una interpretación de destino en staging, o una versión/edición aprobada;
- su decisión e historial, sin restricciones de unicidad que la colapsen.

La separación se afirma y parece alcanzable, pero la estructura concreta no está completa en el contrato.

**Precisar:** completar la matriz de entidades y el diagrama con la relación claim–observación–versión/edición, su cardinalidad y el destino opcional.

### H3. Contexto de `staging_group` tiene dos cardinalidades posibles

El diagrama conecta `SOURCE_FILE` con `STAGING_GROUP` como un grupo con un solo archivo de contexto. A la vez `staging_group_sources` se describe como M:N entre grupo y apariciones, sin restringir que pertenezcan al mismo archivo. La v2 no dice si una secuencia puede componerse de bloques de más de un archivo, o si un staging group siempre representa un único archivo/página.

La evidencia lista siete páginas candidatas y conserva bloques por archivo; no prueba que cada contenedor futuro se limite a una página ni que se puedan unir páginas por similitud.

**Precisar:** declarar el límite de un grupo fuente y alinear cardinalidad, `source_file_id` y `staging_group_sources`. Si grupos multisource están permitidos, quitar la relación obligatoria singular y conservar cada procedencia.

### H4. Las relaciones de recursos descritas y dibujadas no coinciden por completo

La prosa añade `repertoire_entry_link_claims`, `set_entry_link_claims`, `repertoire_entry_asset_claims` y `set_entry_asset_claims`, pero no aparecen en el diagrama. El diagrama tampoco muestra el enlace entre `CREDIT_ASSERTION` y claim ni los claims de contenido. No invalida la idea de recursos tipados, pero el diagrama no alcanza como mapa de las cardinalidades que el propio documento declara.

**Precisar:** sincronizar diagrama, nombres, tablas y reglas de destino. Identificar con claridad cuáles relaciones son observaciones de fuente y cuáles son asociaciones interpretadas.

### H5. La política de conflictos entre afirmaciones aceptadas queda incompleta

El modelo permite claims contradictorias y exige una decisión, pero no especifica una entidad/relación de resolución que indique cuál afirmación prevalece, si varias pueden ser válidas a la vez o si el resultado debe quedar como conflicto sin proyección única. Tampoco define la regla entre `supersedes_claim_id`, múltiples fuentes y eventos de revisión contradictorios.

**Precisar:** dejar múltiples claims como evidencia válida; añadir una resolución revisable cuando la aplicación requiera un valor visible único, con motivo y referencias a las claims afectadas. No destruir ni cambiar el estado histórico de la fuente por elegir una presentación.

## Ejemplos de auditoría: qué confirman y qué no

| Ejemplo verificado | Qué confirma | Qué no prueba / impacto de aceptación |
| --- | --- | --- |
| `7 LUNAS_.html::003`: un bloque de 2.433 caracteres con “7 LUNAS”, “ROSA PURPURA”, “EXOTICA”, “LOCO CORAZÓN”, “Costañera” y “Chica Cósmica”. | Una aparición puede contener varias unidades; conservar bloque y spans sin sobrescribir ni asumir una sola obra es adecuado. | No valida automáticamente límites, offsets HTML, número de obras ni destino de cada segmento. Los originales HTML no están disponibles para cotejo visual. |
| `ANGORA.html::004` y `RUSKAYA_.html::003`: mismo encabezado, acorde inicial candidato `G-`, textos de 426 y 630 caracteres, respectivamente. | El diseño de observaciones/transcripciones múltiples evita elegir un “ganador” por igualdad de encabezado o acorde. | No confirma que sean la misma obra, la misma versión ni versiones distintas. El contrato de `version_content_claims` todavía debe hacerse explícito. |
| `ECLIPSE.html::004`, `nueva tanda.html::004` y `TANDA 5.html::004`: tres bloques de 906 caracteres, texto completo idéntico, candidatos de “Eclipse - Mix Villeras 1”. El bloque contiene, entre otros, encabezados de segmentos y marcas de teclado/pique. | La v2 acierta al conservar las tres apariciones y permitir componentes pendientes y ordenados. | Texto idéntico no demuestra una única edición ni la identidad de todos los componentes. No se verificó el montaje visual del HTML. |
| `TANDA 1.html::001` y `TANDA 1.html::004`: encabezado “TANDA 1” de 65 caracteres y bloque posterior “MIGUEL ORIAS - NO PUEDO MAS” de 390 caracteres; el inventario comprende siete páginas y 174 bloques. | `staging_group`/`staging_entry` pueden preservar contexto previo a decidir el orden de actuación. | La secuencia de extracción no confirma la secuencia tocada; falta trazar la promoción de cada staging entry a su entrada canónica. |
| `CUMBIA ARGENTINA.html::027`, `GUITARRA.html::008`, `INGLES.html::034`: los tres contienen el crédito literal “La Konga, Nahuel Pennisi - UNIVERSO PARALELO (Video Oficial)” y el mismo URL. | El literal y cada fuente pueden conservarse; las partes/artistas pueden quedar nulos y revisarse por separado. | No confirma dirección artista/título, roles, grabación concreta ni que esos tres links sean el mismo recording. |
| 1.275 apariciones YouTube en JSONL frente a 1.251 en XLSX; 24 pares archivo/URL discrepantes; 21 enlaces externos no YouTube. | Mantener links por aparición y permitir destino pendiente es correcto. | No son 1.296 recordings. La discrepancia debe resolverse como evidencia, no con deduplicación. |
| 116 rutas de imágenes, 26 hashes MD5 distintos; el inventario reporta grupos repetidos. | Asset por archivo/ruta más asociación opcional a una ocurrencia evita usar hash como identidad musical. | Los binarios JPG no están disponibles para confirmar a qué bloque, obra o repertorio corresponden. |
| `ADA.html::002` tiene marcadores de teclado y fuga; la auditoría cuenta 353 bloques con señal de teclado y 179 con señal de fuga. | Texto libre más tipificación opcional es compatible con los datos actuales. | Los marcadores son conteos literales; no validan por sí mismos una gramática ni una anotación estructurada completa. |
| 16 bloques con texto extraído vacío y 137 bloques pendientes en total. | Estados incompletos y ausencia de obligación de catalogar cada bloque son necesarios. | No se puede recuperar contenido ausente sin los originales; no se debe llenar ni eliminar esos registros por inferencia. |

## Cambios imprescindibles antes de aprobar

1. **Resolver las cardinalidades disjuntas** entre `work_version`/`mix_edition` para una interpretación, entre destinos de `mix_component` y entre todos los posibles destinos de una claim. Debe quedar claro cómo se impide un doble destino y cómo se permite cero mientras está pendiente.
2. **Unificar el estado y el historial de claims.** Elegir eventos como fuente de verdad o explicar técnicamente por qué `assertion_status` no es estado vigente; modelar motivo para claims aceptadas sin fuente y el tratamiento de conflictos.
3. **Definir promoción y linaje de entradas.** Una `staging_entry` resuelta debe conservar relación tipada, fuente, claim/evento de promoción y destino a `set_entry`/`repertoire_entry`, sin exigirlo mientras siga pendiente.
4. **Alinear `recordings` con el diagrama.** Decidir si una grabación sin interpretación confirmada se mantiene como recording con FK nullable o como candidato/recurso; documentar la misma cardinalidad en ambos lugares.
5. **Eliminar autoridad duplicada en créditos.** Precisar si texto/estado/fuente pertenecen a la observación de crédito o a la claim, y enlazar explícitamente crédito, claim y partes en el diagrama.
6. **Completar relaciones de contenido y medios.** Incluir claves/cardinalidades de `version_content_claims`, `mix_content_claims` y puentes a entradas en las tablas/diagrama; dejar claro qué FK prueba cada procedencia.
7. **Aclarar contexto de staging multisource.** Elegir si un grupo representa una página/archivo único o un contenedor que puede citar varios archivos; hacer coherente `SOURCE_FILE`–`STAGING_GROUP` con `staging_group_sources`.
8. **Definir la proyección de claims contradictorias.** La selección del valor de presentación debe ser auditable y no modificar ni borrar las afirmaciones que no fueron seleccionadas.

## Decisiones que necesariamente requieren validación humana

Estas decisiones no deben resolverse por heurística y no justifican retrasar la captura de la evidencia fuente:

- Qué evidencia permite declarar que dos apariciones pertenecen a una misma obra y cuándo una diferencia corresponde a otra `work_version` frente a una transcripción distinta de la misma versión.
- Qué diferencia una versión musical de una interpretación/performance concreta y qué datos mínimos identifican esta última.
- Si un `recording` puede catalogarse con interpretación pendiente y qué metadata de grabación necesita el producto; ningún URL se considera recording por sí solo.
- Qué constituye una edición diferente de un mix, cómo segmentar componentes y si se permite anidamiento. En ausencia de aprobación, conservar el texto y no crear anidamientos canónicos.
- Qué grupos fuente constituyen `set` o `repertoire`, cómo tratar grupos distribuidos entre páginas y cuándo el orden fuente equivale al de actuación.
- Si una tanda puede pertenecer a varios repertorios; no imponer relación ni exclusividad mientras no haya evidencia.
- Cómo interpretar créditos colaborativos, sentido de separadores, orden, roles, personas/grupos y alias; el literal se conserva aunque ninguna parte se resuelva.
- Qué etiquetas son categorías, géneros, artista, repertorio u otra cosa y sobre qué tipos de entidad pueden aplicarse.
- Qué tonalidades están expresamente declaradas; `leadingChordCandidate` no es prueba de tonalidad.
- A qué obra, versión, interpretación, grabación, aparición, entrada o repertorio corresponde cada link/imagen; cómo resolver las 24 discrepancias de YouTube y cotejar los archivos originales cuando se recuperen.
- Qué política humana decide conflicto, aprobación, revocación y presentación de claims. La fuente original y las decisiones previas deben permanecer consultables.

## Resultado de verificación

- Cotejé los ejemplos JSONL indicados; coinciden los IDs, archivos, posiciones, encabezados y longitudes citadas para RUSSKAYA, el mix “Eclipse - Mix Villeras 1”, `TANDA 1`, `ADA` y el bloque de `7 LUNAS`.
- Verifiqué en los registros de coincidencias que RUSSKAYA tiene dos cuerpos distintos y que el mix citado aparece tres veces con texto exacto coincidente; esto no se tomó como prueba de identidad musical.
- Contrasté los ejemplos de atribución con las cadenas y referencias del inventario de artistas y atribuciones.
- Revisé los conteos de URLs e imágenes publicados en informes/CSV y mantuve la limitación explícita de que los HTML/ZIP/JPG originales no están disponibles.
- La revisión fue documental y de datos estructurados; no ejecuté pruebas de aplicación ni generé SQL, código, migraciones o datos de catálogo.

