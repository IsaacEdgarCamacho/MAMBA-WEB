# Revisión crítica del modelo de datos consolidado

## Veredicto

**No aprobado para pasar directamente a implementación o migración.** El documento establece buenas salvaguardas para no fusionar apariciones automáticamente, separa candidatos del catálogo y conserva el bloque fuente. Sin embargo, quedan ambigüedades estructurales que podrían provocar pérdida o sobrescritura de afirmaciones, pérdida de contexto de secuencias, atribuciones incompletas y asociaciones con tipos de entidad incorrectos. Deben resolverse antes de convertir la propuesta en esquema PostgreSQL.

Esta conclusión evalúa [modelo-datos-consolidado.md](./modelo-datos-consolidado.md) frente a [data-model.md](../data-model.md), los informes de auditoría y los archivos estructurados disponibles. No se modificó el modelo consolidado.

## Aspectos correctamente encaminados

- El modelo distingue la evidencia fuente, los candidatos revisables y las entidades confirmadas. La existencia de `source_occurrences` evita que un bloque sea automáticamente una canción.
- `songs` y `song_versions` son conceptos separados y no se propone una clave única por título, texto, tonalidad, URL o hash.
- Los créditos definitivos son muchos-a-muchos y las atribuciones dudosas permanecen fuera de esa relación.
- Mixes y componentes no se separan automáticamente; el texto fuente sigue disponible aunque falte la identificación de sus partes.
- `source_occurrences` conserva la posición del bloque, mientras la propuesta intenta separar esta de la posición musical.
- Los enlaces se conservan por aparición antes de asociarse a entidades; las huellas de imágenes no se usan como identidad musical.
- Las anotaciones se plantean como texto literal con clasificación derivada, sin exigir un formato de acordes o letras todavía no validado.
- La auditoría mantiene 137 bloques pendientes y no confirma automáticamente artistas; el modelo no los convierte por defecto en datos canónicos.

Estos principios son adecuados, pero no bastan para asegurar las cardinalidades, la trazabilidad por atributo y la conservación de las decisiones a lo largo del tiempo.

## Problemas por gravedad

### Críticos: bloquean el paso a esquema o importación

#### C1. La procedencia se registra principalmente por entidad, no por cada dato

`source_references` enlaza una entidad de catálogo con una aparición, pero no establece inequívocamente qué afirmación/campo respalda cada referencia. A su vez, algunas tablas —`version_tonalities`, `musical_sections` y créditos— vuelven a tener una referencia directa a `source_occurrence`. No queda definido si ese vínculo directo o `source_references` es la procedencia autoritativa, ni cómo se resuelven dos fuentes que discrepan sobre un mismo campo.

Esto importa para títulos aprobados, créditos, categorías, géneros, descripciones de mix y otros valores que no tienen una relación de evidencia propia. Enlazar una canción a diez apariciones no demuestra cuál de ellas respalda su título o una atribución particular.

**Evidencia:** la auditoría conserva 1.166 bloques con archivo, posición, encabezado, texto y URLs; el cotejo JSONL/XLSX disponible coincide en 1.166 casos. Esa evidencia es por bloque, no una resolución de cada valor interpretado. El informe también confirma que no están disponibles los HTML/ZIP originales. Ver [estadisticas-auditoria.md](./estadisticas-auditoria.md) y [revision-modelo-datos.md](./revision-modelo-datos.md).

**Riesgo:** un cambio de valor canónico puede quedar asociado a la entidad sin conservar qué fuente justificó exactamente el cambio o cuál de varias afirmaciones prevaleció.

#### C2. Una sola letra/transcripción literal por `song_version` puede colapsar apariciones distintas

La tabla de `song_versions` incluye un único campo de letra con acordes literal. Varias apariciones pueden documentar la misma versión con letras, acordes, saltos de línea o arreglos distintos; decidir cuál queda en ese campo crea una versión “ganadora” aunque las otras transcripciones sigan siendo evidencia válida. El enlace general a `source_occurrences` no expresa cuál texto literal corresponde a cada aparición ni si una variante es una revisión, una diferencia de fuente o una versión musical distinta.

**Ejemplo auditado:** `ANGORA.html::004` y `RUSKAYA_.html::003` comparten el encabezado “05 - RUSSKAYA - Prueba de amor” y el acorde inicial candidato `G-`, pero sus textos completos difieren (426 y 630 caracteres). La auditoría los mantiene como candidatos, no como una identidad/versionado resueltos. Ver [duplicados-y-versiones.md](./duplicados-y-versiones.md) y los registros correspondientes en [clasificacion-bloques.jsonl](./clasificacion-bloques.jsonl).

**Riesgo:** seleccionar un único texto como “el original” de la versión, o actualizarlo al reimportar, aunque las distintas transcripciones deban conservarse separadas.

#### C3. Las apariciones de secuencias pendientes no tienen un contenedor candidato explícito

`candidate_records` se relaciona con una aparición individual. En cambio, `repertoire_entries` y `set_entries` existen en el catálogo confirmado. No se define una entidad de candidato-contenedor ni una relación de entradas candidatas que agrupe apariciones y conserve su orden antes de confirmar que una página es un repertorio o tanda.

El nombre de archivo y `block_position` permiten reconstruir parte del contexto de extracción, pero no expresan por sí solos que varios bloques formen una secuencia ni cuál orden fue escrito originalmente. El texto general del modelo exige esa distinción, pero los campos de entrada solo nombran una posición “confirmada” y un “valor/posición literal si existe”.

**Evidencia:** hay siete páginas candidatas de tanda/secuencia con 174 bloques listados. El informe advierte expresamente que el orden de `block_position` no equivale automáticamente al orden de interpretación. Por ejemplo, `TANDA 1.html::004` es una aparición dentro de una página cuyo carácter de tanda y posición musical requieren revisión. Ver [inventario-tandas-y-repertorios.md](./inventario-tandas-y-repertorios.md).

**Riesgo:** importar canciones progresivamente y perder la agrupación y el orden originales de las entradas que aún no tienen canción/version confirmada.

#### C4. No existe una entidad de grabación distinta de una versión o un enlace

El modelo permite varios enlaces externos por entidad y recursos, pero no define una grabación como objeto. Una URL de YouTube no es necesariamente una grabación identificada; tampoco permite describir una grabación sin URL, diferenciar grabaciones de una misma versión ni representar su relación con una actuación/mix. `media_assets` representa archivos, no metadatos de una grabación.

**Evidencia:** hay 1.275 apariciones de URLs YouTube en el JSONL, frente a 1.251 en el XLSX, con 24 pares archivo/URL adicionales pendientes de cotejo. El informe registra 21 enlaces externos adicionales no YouTube. Son apariciones de enlaces, no 1.296 grabaciones confirmadas. Ver [estadisticas-auditoria.md](./estadisticas-auditoria.md) y [youtube-discrepancies.csv](./youtube-discrepancies.csv).

**Riesgo:** confundir el recurso/enlace con la interpretación grabada, o no poder asociar varias grabaciones reales a una misma versión.

### Altos: pueden producir asociaciones incorrectas o cambios no auditables

#### A1. `CATALOG_ENTITY` permite relaciones entre tipos que el dominio no admite

`entity_artist_credits`, `entity_links` y `entity_media` apuntan al supertipo genérico `catalog_entities`. Las claves foráneas garantizan que el destino exista, pero no que tenga el subtipo permitido: por ejemplo, un crédito de artista podría vincularse a una categoría o género; una relación canción-categoría podría apuntar a un subtipo incorrecto si solo se usa `entity_id`.

El documento propone validar que padre y subtipo coincidan, pero no especifica restricciones equivalentes para cada tabla de relación. El patrón de supertipo puede ser útil, aunque amplía la superficie de reglas y triggers.

**Corrección requerida:** limitar destinos por tipo con relaciones tipadas o restricciones de tipo explícitas y validadas. Mantener el supertipo solo si el beneficio de las relaciones compartidas justifica esa complejidad.

#### A2. Los cambios al catálogo confirmado no tienen historial definido

`review_decisions` mantiene decisiones sobre candidatos, pero no registra explícitamente versiones posteriores de `songs`, `song_versions`, créditos, posiciones, enlaces o asociaciones una vez promovidos. El principio “no sobrescribir” protege la copia fuente, no necesariamente el valor canónico ya editado.

**Riesgo:** una corrección futura puede preservar el bloque original y aun así borrar el valor canónico previo, su motivo o quién lo aprobó. Debe definirse historial de cambios/assertions para campos confirmados, o hacer que el catálogo sea una proyección regenerable de afirmaciones revisadas.

#### A3. La asignación de grabaciones/enlaces a contexto específico es incompleta

`source_occurrence_links` preserva una URL por aparición y `entity_links` puede asociarla a una entidad general. No se describe una relación con `repertoire_entry`, `set_entry` o una grabación concreta. Para las imágenes, `entity_media` incluye un campo genérico “referencia”, sin precisar una FK a la aparición que documenta la asociación.

**Evidencia:** el inventario de imágenes contiene 116 rutas y huellas, pero los binarios no están disponibles y no se ha probado su asociación a bloques o entidades. Ver [inventario-imagenes.csv](./inventario-imagenes.csv).

**Corrección requerida:** permitir que el vínculo de un enlace/recurso apunte tanto a una entidad como a una aparición/entrada, con procedencia obligatoria y reglas para no afirmar asociaciones dudosas.

#### A4. El tipo y la cardinalidad de las atribuciones candidatas no modelan partes revisables

`artist_credit_candidates` se presenta como un subtipo opcional de un solo `candidate_record`, con una “posible entidad objetivo” y análisis opcional de partes. Los créditos definitivos admiten varias filas, pero no se define cómo dividir, revisar y resolver parcialmente un crédito colaborativo sin perder la frase original o convertir una separación tentativa en atribución confirmada.

**Evidencia:** existen 499 cadenas compuestas sin resolver y cero artistas/grupos confirmados automáticamente; por ejemplo, el informe mantiene “AMADEUS - Llore por ti” como cadena original, sin asumir el sentido del guion. Ver [atribuciones-dudosas.md](./atribuciones-dudosas.md).

**Corrección requerida:** conservar una afirmación de crédito literal y permitir cero o varias partes candidatas, cada una con estado propio; promover relaciones artista-entidad solo tras aprobación.

#### A5. Las anotaciones musicales solo se relacionan explícitamente con `SONG_VERSION`

En el diagrama `MUSICAL_SECTION` depende de `SONG_VERSION`, no de `MIX_VERSION`. El texto fuente del mix se conserva, pero sus intros, cortes, piques, observaciones o estructura interna no tienen dónde asociarse en la capa estructurada.

**Evidencia:** `nueva tanda.html::004`, candidato “Eclipse - Mix Villeras 1”, tiene 906 caracteres y señales de teclado y pique; la auditoría no ha validado sus componentes. `ADA.html::002` muestra que también hay indicaciones tipadas dentro de un bloque musical. Ver [clasificacion-bloques.jsonl](./clasificacion-bloques.jsonl).

**Corrección requerida:** permitir anotaciones sobre versiones de canción y, si se aprueba su estructura, sobre versiones de mix; mantener el texto libre incluso cuando no se clasifique.

### Medios: ambigüedades y complejidad que deben decidirse

#### M1. La relación `REPERTOIRE`–`SET` impone una cardinalidad no verificada

El campo `sets.repertoire_id` y el diagrama `REPERTOIRE o|--o{ SET` permiten que cada tanda pertenezca a cero o un repertorio. La auditoría identifica páginas candidatas, pero no valida que una tanda sea propiedad de un único repertorio ni que no pueda aparecer en varios contextos.

**Corrección requerida:** no crear esta FK hasta que el origen confirme la relación; si las tandas se reutilizan, considerar una relación M:N explícita. Evitar que la relación padre se duplique con entradas de repertorio.

#### M2. La posición de entrada mezcla un valor literal con una posición confirmada

`repertoire_entries` y `set_entries` proponen “posición confirmada” y “valor/posición literal si existe”, mientras `block_position` vive en la aparición. No se especifica cómo representar el ordinal original exactamente, una posición inferida y una posición aprobada a la vez, ni qué hacer con secuencias parciales o empates.

**Corrección requerida:** separar `source_block_position`, `source_sequence_label/order` literal y `performance_position` revisada; guardar base y estado de la interpretación. No imponer `UNIQUE(container, position)` a valores no confirmados.

#### M3. `MIX` y `MIX_VERSION` todavía no tienen semántica distinta suficientemente precisa

La propuesta incluye ambas entidades, pero deja para revisión si una “versión de mix” representa otra transcripción, arreglo, combinación de componentes o grabación. Sin esa distinción, una aparición repetida podría convertirse en una versión ficticia; también se multiplica el número de entidades antes de que los componentes estén auditados.

La relación recursiva `MIX_VERSION`→`MIX_COMPONENT`→`MIX_VERSION` es válida solo si se desea permitir mixes anidados. El documento menciona prevenir ciclos, pero no define si el anidamiento está permitido ni qué regla mantendrá el grafo acíclico.

**Corrección requerida:** comenzar con un mix candidato y sus apariciones/componentes fuente; incorporar versiones solo con una definición aprobada. Si se permite anidamiento, especificar validación de ciclos.

#### M4. El supertipo y las referencias de procedencia pueden duplicar vínculos

La propuesta combina `source_references` como puente entidad-aparición con `source_occurrence_id` directo en tonalidades, secciones y créditos. La procedencia específica es útil, pero sin una regla común puede haber dos vínculos distintos que parezcan decir cuál fuente respalda el mismo dato.

**Corrección requerida:** definir una única autoridad (por ejemplo, una afirmación con su `source_reference_id`) o documentar qué relaciones usan la referencia general y cuáles una fuente de atributo; imponer consistencia entre ambas.

#### M5. Categorías y géneros solo se relacionan con `SONG`

`song_categories` y `song_genres` limitan las asignaciones al nivel de obra. Las fuentes todavía no confirman la semántica de las etiquetas y tampoco se ha demostrado que no puedan describir un repertorio, una tanda, una versión o una página.

**Corrección requerida:** mantener etiquetas candidatas sin destino canónico. Antes de fijar relaciones, decidir a qué tipos de entidad pueden aplicar según la fuente.

#### M6. `song` requiere una o más versiones para entrar al catálogo

El diagrama marca `SONG ||--|{ SONG_VERSION` y el texto afirma que una canción sin versión demostrable permanece como candidata. Esa regla puede impedir la incorporación gradual de una obra identificada con confianza mientras su versión o contenido musical sigue pendiente.

**Corrección requerida:** permitir temporalmente una entidad `song` confirmada con cero versiones, o definir que la regla de mínimo una es solo una condición de “completitud/publicación”, no una FK que bloquee staging y catalogación progresiva.

#### M7. Algunas entidades son opcionales o todavía no están respaldadas por evidencia

- `mix_versions` tiene valor potencial, pero no hay una definición validada de “versión de mix” ni evidencia de que los 89 bloques candidatos representen variantes de mixes. No debería ser requisito para representar un mix candidato.
- `extraction_runs` es una entidad operativa útil para repetir extracciones y conservar su versión, pero no una entidad musical. Puede mantenerse opcional al primer ingreso de evidencia si todavía no hay un proceso repetible.
- `artist_aliases` puede resultar útil tras resolver identidades, pero las diferencias de grafía observadas no confirman alias. No crear equivalencias desde diferencias ortográficas o acentos sin revisión.
- `catalog_entities` no es redundante por definición: permite FKs comunes. Sin embargo, añade subtipo y validación de tipo; evitar duplicar en padre e hijo títulos, estado editorial u otros atributos. Si no se puede garantizar la coherencia de los subtipos y relaciones, usar puentes tipados puede ser más simple y seguro.
- `repertoire_entries` y `set_entries` tienen una forma parecida, pero expresan contenedor/repertorio y secuencia/tanda distintos. No deben fusionarse solo para reducir tablas; una abstracción común solo sería aceptable si mantiene el tipo y las restricciones propias.

`source_occurrence_links` y `entity_links` tampoco son duplicados si se conserva la distinción: el primero registra una aparición literal; el segundo, una asociación aprobada con una entidad. Debe quedar clara esa diferencia en nombres, estados y claves.

## Relaciones que deben corregirse o precisarse

1. **`catalog_entities` ↔ subtipos:** conservar una relación 1:1 solo si se puede garantizar exactamente un subtipo por `entity_type`. Evitar que las tablas de unión genéricas acepten subtipos incompatibles.
2. **Entidad ↔ afirmación ↔ fuente:** agregar un nivel de afirmaciones/versiones de campo o hacer que cada assertion tenga su propia procedencia y estado. Un enlace entidad-aparición genérico no basta para resolver valores en conflicto.
3. **Versión ↔ contenidos observados:** reemplazar la idea de una única transcripción literal en `song_versions` por cero o más afirmaciones de contenido por aparición. La representación elegida como visible puede ser una proyección revisada, no la fuente exclusiva.
4. **Candidato de repertorio/tanda ↔ entradas candidatas:** modelar contenedores y entradas en staging, con orden fuente y orden interpretado separados. Promover el contenedor completo solo cuando la clasificación sea aprobada.
5. **Mix ↔ componentes:** mantener componentes ordenados con texto literal, offsets/localizador si se pueden verificar, fuente y destino opcional. Resolver la semántica de `mix_version` y la política de anidamiento antes de crear relaciones.
6. **Grabación ↔ obra/versión/mix ↔ recurso/enlace:** decidir si hace falta entidad `recording` independiente y permitir varias grabaciones por versión. No tratar cada URL como una grabación ni cada archivo multimedia como una versión.
7. **Enlace/recurso ↔ entidad/ocurrencia/entrada:** permitir referencias a la fuente y, cuando se conozca, a la entrada o interpretación concreta; mantener el vínculo pendiente cuando no haya evidencia.
8. **Crédito literal ↔ partes/artistas:** crédito original uno-a-muchos hacia partes candidatas; asignaciones confirmadas independientes, con rol y orden solo si están respaldados.
9. **`REPERTOIRE` ↔ `SET`:** dejar sin relación por defecto; decidir entre cero/uno y muchos-a-muchos solo con evidencia de organización.
10. **Tonalidad/sección ↔ afirmación fuente:** conservar varias afirmaciones literales y su historia. No convertir `leadingChordCandidate` en `version_tonalities`.

## Riesgos de pérdida o interpretación incorrecta

- **Sobrescritura lógica:** aunque `source_occurrences` sea inmutable, un único campo canónico de letra o título puede reemplazarse y ocultar cuál variante fue elegida.
- **Trazabilidad insuficiente:** un `source_reference` a nivel de entidad no prueba por sí solo el origen de cada crédito, tonalidad, categoría o posición.
- **Secuencia fragmentada:** importar entradas aisladas sin su contenedor y orden candidato puede perder su contexto de tanda/repertorio.
- **Falsa identidad de grabación:** sumar URLs de YouTube como si fueran grabaciones confirmadas confundiría apariciones de enlaces con interpretaciones audiovisuales.
- **Crédito parcialmente perdido:** separar una cadena colaborativa antes de revisar cada parte puede convertir texto dudoso en atribuciones definitivas.
- **Asociaciones con subtipo incorrecto:** las claves genéricas no bastan para impedir créditos, categorías o medios aplicados a tipos no permitidos.
- **Falsa diferencia/duplicado en mixes:** `mix_version` sin definición puede promover repeticiones de fuente como versiones musicales diferentes o como la misma versión.
- **Pérdida de la fuente física:** la auditoría disponible coteja JSONL y XLSX, no el ZIP, HTML o JPG originales; la extracción de texto no es equivalente al archivo original.

## Cambios recomendados antes de aprobar

### Obligatorios

- Definir procedencia a nivel de afirmación/atributo y cómo se resuelven afirmaciones contradictorias.
- Representar varias transcripciones/observaciones musicales por versión sin escoger una única copia literal.
- Añadir staging de contenedores y entradas para conservar agrupación y orden antes de confirmar canciones o tandas.
- Distinguir grabaciones de versiones, URLs y archivos multimedia; decidir el alcance requerido para metadatos de grabación.
- Añadir historial de cambios de valores canónicos, no solo historial de decisiones sobre candidatos.
- Especificar restricciones por tipo en todos los enlaces que apunten al supertipo `catalog_entities`.

### Antes de fijar cardinalidades

- Definir el significado de `mix_version` y si se admiten mixes anidados; si se admiten, definir prevención de ciclos.
- Confirmar cardinalidad de `REPERTOIRE`–`SET` y si una tanda puede aparecer en varios repertorios.
- Separar explícitamente orden de bloque, orden literal de la fuente y orden interpretado/confirmado.
- Permitir anotaciones estructuradas de mixes cuando sea necesario sin restringirlas a `song_version`.
- Acordar cómo se representan créditos colaborativos por partes y a qué entidades puede aplicar una categoría o género.
- Decidir si una obra sin versión aprobada puede existir en el catálogo, o solo en staging.

## Decisiones que requieren confirmación del usuario

1. ¿La futura app necesita representar grabaciones concretas (audio/video, plataforma, duración o edición), o alcanza inicialmente con preservar enlaces y archivos?
2. ¿Se acepta añadir un nivel de “afirmación de campo/contenido” con múltiples fuentes y valores históricos, en vez de un único valor canónico por campo?
3. ¿Una tanda/repertorio pendiente debe conservar desde el staging su contenedor y orden candidato aunque ninguna entrada esté identificada?
4. ¿Un mix debe tener `mix_version` desde el principio, o se pospone hasta que la auditoría defina claramente qué significa una versión de mix?
5. ¿Se permitirá que un mismo `set` pertenezca a varios repertorios?
6. ¿Se permitirá una `song` confirmada sin `song_version` aprobada, o se exige una versión solo para marcarla como completa/publicable?
7. ¿Qué recursos originales se podrán recuperar y conservar para validar las ubicaciones y atribuciones (ZIP, HTML, JPG y archivos enlazados)?
8. ¿Qué historial se requiere para correcciones editoriales después de promover datos al catálogo?

## Verificaciones realizadas y límites

- Leí `.github/copilot-instructions.md`, `docs/data-model.md`, `modelo-datos-consolidado.md` y los informes relevantes de artistas, canciones, tandas, duplicados, atribuciones, pendientes, estadísticas y migración.
- Contrapuse afirmaciones del modelo con el JSONL estructurado, en particular `ANGORA.html::004`, `RUSKAYA_.html::003`, `nueva tanda.html::004`, `TANDA 1.html::004` y `ADA.html::002`.
- Confirmé en los informes los conteos de 1.166 bloques, 137 pendientes, 100 grupos con textos distintos, 89 candidatos de mix, 24 pares de YouTube discrepantes, 21 enlaces externos y 116 imágenes.
- Los originales HTML/ZIP/JPG no están presentes; no pude verificar contra ellos la segmentación, ubicación visual, relación de imágenes ni contexto completo de los enlaces.
- La revisión evalúa la documentación y evidencia; no se ejecutaron pruebas de la aplicación ni se generó SQL.

