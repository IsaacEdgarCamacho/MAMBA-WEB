# MAMBA — Modelo conceptual de datos v7

## 1. Propósito, alcance y estado

La v7 implementa conceptualmente las correcciones C-01–C-06 y requisitos R-01–R-35 de [plan-correcciones-modelo-v6.md](./plan-correcciones-modelo-v6.md), además de conservar las garantías aplicables de [plan-correcciones-modelo-v5.md](./plan-correcciones-modelo-v5.md), [modelo-datos-v5.md](./modelo-datos-v5.md) y sus antecedentes. Es una especificación conceptual; no es SQL, código, migración ni autorización para importar datos, conectar servicios o publicar el catálogo.

La v7 **no se declara aprobada por este documento**. Se entrega para auditoría independiente; cualquier dictamen figura únicamente en [aceptacion-modelo-datos-v7.md](./aceptacion-modelo-datos-v7.md). No se afirma que las restricciones o transacciones hayan sido probadas en una base implementada.

Se conservan los principios siguientes:

- Apariciones, textos, estructuras, posiciones, rutas, URLs, créditos, fuentes y decisiones originales no se sobrescriben ni se borran al corregir una interpretación.
- Evidencia, validación técnica, revisión humana, aceptación de claims, resolución y proyección son estados distintos.
- Un candidato incompleto o sin clasificar puede conservarse sin identidad canónica.
- `WORK`, `WORK_VERSION`, `INTERPRETATION`, `RECORDING`, `MIX` y `MIX_EDITION` son entidades distintas.
- Una transcripción repetida o diferente no se deduplica ni elige automáticamente.
- Un crédito literal no confirma artistas, roles ni atribuciones.
- No se infiere identidad, equivalencia ni asociación por título, texto, nombre, URL, hash, acorde, tonalidad, ruta o similitud.
- El orden fuente, el orden de extracción, el orden de staging y el orden aprobado para actuación son datos independientes.
- La preservación de una captura textual no prueba la disponibilidad del archivo binario original.

## 2. Vocabulario y estados

- **Aparición fuente:** captura inmutable de una parte de un archivo, dentro de una ejecución identificable. Conserva literal, estructura extraída, locator y posición.
- **Versión de artefacto:** identidad inmutable de bytes exactos leídos y capturados, con una copia inicial registrada en la misma transacción. Un hash identifica/verifica esos bytes, pero no garantiza su disponibilidad.
- **Copia inicial:** copia concreta retenida conjuntamente con una versión nueva; no es una recuperación posterior ni una promesa de disponibilidad futura.
- **Recuperación verificada:** lectura completa posterior de una copia cuyos bytes producen el digest de referencia de la versión; un hash conocido o una copia declarada no bastan.
- **Miembro de archivo:** entrada del directorio de un ZIP, con posición, ruta literal y vínculo a la versión exacta del contenedor.
- **Candidato:** hipótesis revisable sobre una entidad musical. No integra por sí sola el catálogo canónico.
- **Claim:** afirmación inmutable sobre un sujeto tipado, un predicado y un valor literal/interpretado. Una claim desconocida se conserva íntegra y queda pendiente.
- **Aceptación de claim:** decisión de que la afirmación puede participar en una resolución; no selecciona por sí sola el valor proyectado.
- **Resolución:** revisión de claims de un sujeto y predicado concretos. Una resolución aceptada debe incluir todas las claims aceptadas relevantes conocidas al iniciar la revisión.
- **Confirmación canónica:** operación transaccional indivisible que confirma un candidato mediante `create_new` o `link_existing`, con decisión de tipo revisada, evidencia y revisiones correlacionadas.
- **Asociación:** afirmación tipada entre extremos específicos, revisada y con evidencia propia. Su fila y sus atributos semánticos son inmutables.
- **Proyección:** lectura derivada de decisiones aceptadas y vigentes. No es una columna de estado mutable ni altera las filas de historia.
- **Cuestionamiento formal:** evento de revisión que suspende temporalmente la proyección de una asociación aceptada sin revocar aún su decisión.
- **Linaje de candidatos:** flujo revisable entre candidatos (`correction`, `replacement`, `division`); no significa equivalencia musical ni transfiere información.

Los estados de captura, validación, revisión, resolución, confirmación y proyección se derivan de filas y relaciones tipadas. Una decisión histórica revocada o supersedida nunca vuelve a ser vigente.

## 3. Diagrama conceptual

En Mermaid: `||` = exactamente uno; `o|` = cero o uno; `|{` = uno o muchos; `o{` = cero o muchos. Cada relación de tipo/sujeto alternativo corresponde a una FK tipada distinta. Los XOR globales, las condiciones por modo y las cardinalidades transaccionales se definen en §§4–8; las aristas opcionales no las sustituyen.

```mermaid
erDiagram
    EXTRACTION_RUN ||--o{ SOURCE_OCCURRENCE : produces
    SOURCE_FILE o|--o{ SOURCE_OCCURRENCE : captured_from
    SOURCE_FILE o|--o{ SOURCE_ARTIFACT_VERSION : original_bytes
    SOURCE_ARTIFACT_VERSION ||--|{ SOURCE_ARTIFACT_COPY : captured_as
    SOURCE_ARTIFACT_COPY ||--o{ ARTIFACT_RECOVERY_EVENT : checked_by
    SOURCE_ARTIFACT_VERSION ||--o{ SOURCE_ARCHIVE_MEMBER : contains
    SOURCE_ARCHIVE_MEMBER o|--o{ SOURCE_ARTIFACT_VERSION : extracted_member_bytes
    EXTRACTION_RUN ||--o{ ARCHIVE_MEMBER_EXTRACTION : executes
    SOURCE_ARTIFACT_VERSION ||--o{ ARCHIVE_MEMBER_EXTRACTION : container_input
    SOURCE_ARCHIVE_MEMBER ||--o{ ARCHIVE_MEMBER_EXTRACTION : member_input
    SOURCE_ARTIFACT_VERSION o|--o| ARCHIVE_MEMBER_EXTRACTION : member_output
    SOURCE_ARTIFACT_VERSION o|--o{ SOURCE_OCCURRENCE : exact_input
    ARCHIVE_MEMBER_EXTRACTION o|--o{ SOURCE_OCCURRENCE : extraction_input

    SOURCE_OCCURRENCE ||--o{ OCCURRENCE_SPAN : has
    SOURCE_OCCURRENCE ||--o{ OCCURRENCE_LINK : exposes
    SOURCE_OCCURRENCE ||--o{ OCCURRENCE_ASSET : documents
    MEDIA_ASSET o|--o{ OCCURRENCE_ASSET : appears_as
    SOURCE_ARTIFACT_VERSION ||--o| MEDIA_ASSET : exact_binary_asset
    SOURCE_OCCURRENCE ||--o{ MUSICAL_OBSERVATION : records
    OCCURRENCE_SPAN o|--o{ MUSICAL_OBSERVATION : narrows

    CANDIDATE_IDENTITY ||--o{ CANDIDATE_EVIDENCE : supported_by
    SOURCE_OCCURRENCE o|--o{ CANDIDATE_EVIDENCE : source_occurrence
    OCCURRENCE_SPAN o|--o{ CANDIDATE_EVIDENCE : source_span
    OCCURRENCE_LINK o|--o{ CANDIDATE_EVIDENCE : source_link
    MEDIA_ASSET o|--o{ CANDIDATE_EVIDENCE : source_asset
    MUSICAL_OBSERVATION o|--o{ CANDIDATE_EVIDENCE : source_observation
    STAGING_GROUP o|--o{ CANDIDATE_EVIDENCE : source_group
    STAGING_ENTRY o|--o{ CANDIDATE_EVIDENCE : source_entry
    CREDIT_PART o|--o{ CANDIDATE_EVIDENCE : source_credit_part

    CANDIDATE_IDENTITY ||--o{ CATALOG_CONFIRMATION : attempts
    CLAIM_SCOPE ||--o{ CATALOG_CONFIRMATION : candidate_scope
    CLAIM ||--o{ CATALOG_CONFIRMATION : identity_claim
    CLAIM ||--o{ CATALOG_CONFIRMATION : canonical_kind_claim
    CLAIM_RESOLUTION ||--o{ CATALOG_CONFIRMATION : identity_resolution
    CLAIM_RESOLUTION ||--o{ CATALOG_CONFIRMATION : kind_resolution
    REVIEW_EVENT ||--o{ CATALOG_CONFIRMATION : identity_acceptance
    REVIEW_EVENT ||--o{ CATALOG_CONFIRMATION : kind_acceptance
    WORK_VERSION_WORK o|--o| CATALOG_CONFIRMATION : structural_version_work
    INTERPRETATION_BASIS o|--o| CATALOG_CONFIRMATION : structural_interpretation_basis
    RECORDING_CAPTURE o|--o| CATALOG_CONFIRMATION : structural_recording_capture
    MIX_EDITION_MEMBERSHIP o|--o| CATALOG_CONFIRMATION : structural_edition_membership
    CATALOG_CONFIRMATION ||--o| ARTIST : creates_artist
    CATALOG_CONFIRMATION ||--o| WORK : creates_work
    CATALOG_CONFIRMATION ||--o| WORK_VERSION : creates_work_version
    CATALOG_CONFIRMATION ||--o| INTERPRETATION : creates_interpretation
    CATALOG_CONFIRMATION ||--o| RECORDING : creates_recording
    CATALOG_CONFIRMATION ||--o| MIX : creates_mix
    CATALOG_CONFIRMATION ||--o| MIX_EDITION : creates_mix_edition
    CATALOG_CONFIRMATION ||--o| REPERTOIRE : creates_repertoire
    CATALOG_CONFIRMATION ||--o| SET : creates_set
    CATALOG_CONFIRMATION o|--o| CANDIDATE_CANONICAL_MATCH : existing_target_match
    CANDIDATE_IDENTITY ||--o{ CANDIDATE_CANONICAL_MATCH : candidate
    ARTIST o|--o{ CANDIDATE_CANONICAL_MATCH : target_artist
    WORK o|--o{ CANDIDATE_CANONICAL_MATCH : target_work
    WORK_VERSION o|--o{ CANDIDATE_CANONICAL_MATCH : target_work_version
    INTERPRETATION o|--o{ CANDIDATE_CANONICAL_MATCH : target_interpretation
    RECORDING o|--o{ CANDIDATE_CANONICAL_MATCH : target_recording
    MIX o|--o{ CANDIDATE_CANONICAL_MATCH : target_mix
    MIX_EDITION o|--o{ CANDIDATE_CANONICAL_MATCH : target_mix_edition
    REPERTOIRE o|--o{ CANDIDATE_CANONICAL_MATCH : target_repertoire
    SET o|--o{ CANDIDATE_CANONICAL_MATCH : target_set
    CANDIDATE_CANONICAL_MATCH o|--o{ CANDIDATE_CANONICAL_MATCH : supersedes_match
    CATALOG_CONFIRMATION ||--o{ CONFIRMATION_EVIDENCE : cites
    CANDIDATE_EVIDENCE o|--o{ CONFIRMATION_EVIDENCE : candidate_basis
    CLAIM_EVIDENCE o|--o{ CONFIRMATION_EVIDENCE : claim_basis
    CATALOG_CONFIRMATION ||--o{ CATALOG_CONFIRMATION_SUCCESSION : corrected_by
    CATALOG_CONFIRMATION ||--o{ CATALOG_CONFIRMATION_SUCCESSION : corrects

    CANDIDATE_IDENTITY ||--o{ WORK_VERSION_WORK : candidate_version
    WORK ||--o{ WORK_VERSION_WORK : version_of
    WORK_VERSION_WORK o|--o{ WORK_VERSION_WORK : supersedes
    CANDIDATE_IDENTITY ||--o{ INTERPRETATION_BASIS : candidate_interpretation
    WORK_VERSION o|--o{ INTERPRETATION_BASIS : basis_work_version
    MIX_EDITION o|--o{ INTERPRETATION_BASIS : basis_mix_edition
    INTERPRETATION_BASIS o|--o{ INTERPRETATION_BASIS : supersedes
    CANDIDATE_IDENTITY ||--o{ RECORDING_CAPTURE : candidate_recording
    INTERPRETATION ||--o{ RECORDING_CAPTURE : capture_of
    RECORDING_CAPTURE o|--o{ RECORDING_CAPTURE : supersedes
    CANDIDATE_IDENTITY ||--o{ MIX_EDITION_MEMBERSHIP : candidate_mix_edition
    MIX ||--o{ MIX_EDITION_MEMBERSHIP : edition_of
    MIX_EDITION_MEMBERSHIP o|--o{ MIX_EDITION_MEMBERSHIP : supersedes

    MIX_EDITION ||--o{ MIX_COMPONENT : contains
    SOURCE_OCCURRENCE ||--o{ MIX_COMPONENT : evidenced_by
    OCCURRENCE_SPAN o|--o{ MIX_COMPONENT : locates
    WORK_VERSION o|--o{ MIX_COMPONENT : component_version
    MIX_EDITION o|--o{ MIX_COMPONENT : nested_component
    MIX_COMPONENT o|--o{ MIX_COMPONENT : supersedes

    REPERTOIRE ||--o{ REPERTOIRE_ENTRY : lists
    SET ||--o{ SET_ENTRY : sequences
    WORK_VERSION o|--o{ REPERTOIRE_ENTRY : selected_version
    MIX_EDITION o|--o{ REPERTOIRE_ENTRY : selected_mix_edition
    WORK_VERSION o|--o{ SET_ENTRY : selected_version
    MIX_EDITION o|--o{ SET_ENTRY : selected_mix_edition
    REPERTOIRE_ENTRY o|--o{ REPERTOIRE_ENTRY : supersedes
    SET_ENTRY o|--o{ SET_ENTRY : supersedes
    REPERTOIRE ||--o{ REPERTOIRE_SET_ASSOCIATION : related
    SET ||--o{ REPERTOIRE_SET_ASSOCIATION : related
    REPERTOIRE_SET_ASSOCIATION o|--o{ REPERTOIRE_SET_ASSOCIATION : supersedes

    STAGING_GROUP ||--o{ GROUP_EVIDENCE : cites
    SOURCE_OCCURRENCE ||--o{ GROUP_EVIDENCE : supports
    STAGING_GROUP ||--o{ STAGING_ENTRY : contains
    STAGING_ENTRY ||--o{ ENTRY_EVIDENCE : cites
    SOURCE_OCCURRENCE ||--o{ ENTRY_EVIDENCE : supports
    OCCURRENCE_SPAN o|--o{ ENTRY_EVIDENCE : narrows
    STAGING_GROUP ||--o{ GROUP_PROMOTION : considered_for
    REPERTOIRE o|--o{ GROUP_PROMOTION : target_repertoire
    SET o|--o{ GROUP_PROMOTION : target_set
    GROUP_PROMOTION o|--o{ GROUP_PROMOTION : supersedes
    STAGING_ENTRY ||--o{ ENTRY_PROMOTION : considered_for
    REPERTOIRE_ENTRY o|--o{ ENTRY_PROMOTION : target_repertoire_entry
    SET_ENTRY o|--o{ ENTRY_PROMOTION : target_set_entry
    ENTRY_PROMOTION o|--o{ ENTRY_PROMOTION : supersedes

    MUSICAL_OBSERVATION ||--o{ CONTENT_ASSOCIATION : candidate_content
    WORK_VERSION o|--o{ CONTENT_ASSOCIATION : target_version
    MIX_EDITION o|--o{ CONTENT_ASSOCIATION : target_mix_edition
    CONTENT_ASSOCIATION o|--o{ CONTENT_ASSOCIATION : supersedes

    ARTIST ||--o{ ARTIST_NAME_FORM : has_observed_names
    ARTIST_NAME_FORM o|--o{ ARTIST_NAME_FORM : supersedes
    MUSICAL_OBSERVATION ||--o{ CREDIT_ASSERTION : literal_credit
    CREDIT_ASSERTION ||--o{ CREDIT_PART : divided_into
    CREDIT_PART ||--o{ CANDIDATE_CREDIT_ATTRIBUTION : candidate_attribution
    CANDIDATE_IDENTITY ||--o{ CANDIDATE_CREDIT_ATTRIBUTION : candidate_artist
    CANDIDATE_CREDIT_ATTRIBUTION o|--o{ CANDIDATE_CREDIT_ATTRIBUTION : supersedes
    CREDIT_PART ||--o{ CREDIT_ASSIGNMENT : credited_part
    ARTIST ||--o{ CREDIT_ASSIGNMENT : confirmed_artist
    WORK o|--o{ CREDIT_ASSIGNMENT : target_work
    WORK_VERSION o|--o{ CREDIT_ASSIGNMENT : target_version
    INTERPRETATION o|--o{ CREDIT_ASSIGNMENT : target_interpretation
    RECORDING o|--o{ CREDIT_ASSIGNMENT : target_recording
    MIX o|--o{ CREDIT_ASSIGNMENT : target_mix
    MIX_EDITION o|--o{ CREDIT_ASSIGNMENT : target_mix_edition
    REPERTOIRE o|--o{ CREDIT_ASSIGNMENT : target_repertoire
    SET o|--o{ CREDIT_ASSIGNMENT : target_set
    CREDIT_ASSIGNMENT o|--o{ CREDIT_ASSIGNMENT : supersedes

    OCCURRENCE_LINK ||--o{ LINK_ASSOCIATION : proposed_link
    MEDIA_ASSET ||--o{ ASSET_ASSOCIATION : proposed_asset
    WORK o|--o{ LINK_ASSOCIATION : target_work
    WORK_VERSION o|--o{ LINK_ASSOCIATION : target_version
    INTERPRETATION o|--o{ LINK_ASSOCIATION : target_interpretation
    RECORDING o|--o{ LINK_ASSOCIATION : target_recording
    ARTIST o|--o{ LINK_ASSOCIATION : target_artist
    MIX o|--o{ LINK_ASSOCIATION : target_mix
    MIX_EDITION o|--o{ LINK_ASSOCIATION : target_mix_edition
    MIX_COMPONENT o|--o{ LINK_ASSOCIATION : target_mix_component
    REPERTOIRE o|--o{ LINK_ASSOCIATION : target_repertoire
    SET o|--o{ LINK_ASSOCIATION : target_set
    REPERTOIRE_ENTRY o|--o{ LINK_ASSOCIATION : target_repertoire_entry
    SET_ENTRY o|--o{ LINK_ASSOCIATION : target_set_entry
    LINK_ASSOCIATION o|--o{ LINK_ASSOCIATION : supersedes
    WORK o|--o{ ASSET_ASSOCIATION : target_work
    WORK_VERSION o|--o{ ASSET_ASSOCIATION : target_version
    INTERPRETATION o|--o{ ASSET_ASSOCIATION : target_interpretation
    RECORDING o|--o{ ASSET_ASSOCIATION : target_recording
    ARTIST o|--o{ ASSET_ASSOCIATION : target_artist
    MIX o|--o{ ASSET_ASSOCIATION : target_mix
    MIX_EDITION o|--o{ ASSET_ASSOCIATION : target_mix_edition
    MIX_COMPONENT o|--o{ ASSET_ASSOCIATION : target_mix_component
    REPERTOIRE o|--o{ ASSET_ASSOCIATION : target_repertoire
    SET o|--o{ ASSET_ASSOCIATION : target_set
    REPERTOIRE_ENTRY o|--o{ ASSET_ASSOCIATION : target_repertoire_entry
    SET_ENTRY o|--o{ ASSET_ASSOCIATION : target_set_entry
    ASSET_ASSOCIATION o|--o{ ASSET_ASSOCIATION : supersedes

    CANDIDATE_IDENTITY ||--o| CANDIDATE_LINEAGE_REVIEW : reviewed_predecessor
    CANDIDATE_LINEAGE_REVIEW ||--o{ CANDIDATE_LINEAGE : groups_operations
    CANDIDATE_IDENTITY ||--o{ CANDIDATE_LINEAGE : predecessor
    CANDIDATE_LINEAGE ||--|{ CANDIDATE_LINEAGE_SUCCESSOR : successor_set
    CANDIDATE_IDENTITY ||--o{ CANDIDATE_LINEAGE_SUCCESSOR : successor_candidate
    CANDIDATE_LINEAGE ||--o{ CANDIDATE_LINEAGE_SUCCESSION : superseding_operation
    CANDIDATE_LINEAGE ||--o{ CANDIDATE_LINEAGE_SUCCESSION : superseded_operation
    CANDIDATE_LINEAGE ||--o{ REVIEW_EVENT : reviewed_in
    CLAIM_SCOPE o|--o| CANDIDATE_LINEAGE : subject_lineage

    CLAIM_SCOPE ||--o{ CLAIM : groups_subject_claims
    PREDICATE_DEFINITION o|--o{ CLAIM : interprets_predicate
    PREDICATE_DEFINITION ||--|{ PREDICATE_SUBJECT_KIND : applies_to
    CLAIM ||--o{ CLAIM_EVIDENCE : cites
    SOURCE_OCCURRENCE o|--o{ CLAIM_EVIDENCE : source_occurrence
    OCCURRENCE_SPAN o|--o{ CLAIM_EVIDENCE : source_span
    OCCURRENCE_LINK o|--o{ CLAIM_EVIDENCE : source_link
    MEDIA_ASSET o|--o{ CLAIM_EVIDENCE : source_asset
    MUSICAL_OBSERVATION o|--o{ CLAIM_EVIDENCE : source_observation
    STAGING_GROUP o|--o{ CLAIM_EVIDENCE : source_group
    STAGING_ENTRY o|--o{ CLAIM_EVIDENCE : source_entry
    CREDIT_PART o|--o{ CLAIM_EVIDENCE : source_credit_part
    CLAIM_EVIDENCE o|--o{ VALIDATION_EVENT : checked_citation
    EXTRACTION_RUN o|--o{ VALIDATION_EVENT : checked_run
    SOURCE_FILE o|--o{ VALIDATION_EVENT : checked_file
    SOURCE_OCCURRENCE o|--o{ VALIDATION_EVENT : checked_occurrence
    CLAIM_SCOPE ||--o{ CLAIM_RESOLUTION_SERIES : groups_resolutions
    PREDICATE_DEFINITION ||--o{ CLAIM_RESOLUTION_SERIES : predicate_series
    CLAIM_RESOLUTION_SERIES ||--o{ CLAIM_RESOLUTION : contains_revisions
    CLAIM ||--o{ RESOLUTION_ITEM : considered_in
    CLAIM_RESOLUTION ||--o{ RESOLUTION_ITEM : considers
    CLAIM_RESOLUTION ||--o{ RESOLUTION_SUPERSESSION : successor
    CLAIM_RESOLUTION ||--o{ RESOLUTION_SUPERSESSION : predecessor
    CLAIM o|--o{ REVIEW_EVENT : reviewed_in
    CLAIM_RESOLUTION o|--o{ REVIEW_EVENT : reviewed_in
    REVIEW_EVENT ||--o| REVIEW_EVENT_SUPERSESSION : successor_event
    REVIEW_EVENT ||--o| REVIEW_EVENT_SUPERSESSION : predecessor_event

    CANDIDATE_IDENTITY o|--o| CLAIM_SCOPE : subject_candidate
    CANDIDATE_CANONICAL_MATCH o|--o| CLAIM_SCOPE : subject_candidate_match
    ARTIST o|--o| CLAIM_SCOPE : subject_artist
    WORK o|--o| CLAIM_SCOPE : subject_work
    WORK_VERSION o|--o| CLAIM_SCOPE : subject_work_version
    INTERPRETATION o|--o| CLAIM_SCOPE : subject_interpretation
    RECORDING o|--o| CLAIM_SCOPE : subject_recording
    MIX o|--o| CLAIM_SCOPE : subject_mix
    MIX_EDITION o|--o| CLAIM_SCOPE : subject_mix_edition
    MIX_COMPONENT o|--o| CLAIM_SCOPE : subject_mix_component
    REPERTOIRE o|--o| CLAIM_SCOPE : subject_repertoire
    SET o|--o| CLAIM_SCOPE : subject_set
    REPERTOIRE_ENTRY o|--o| CLAIM_SCOPE : subject_repertoire_entry
    SET_ENTRY o|--o| CLAIM_SCOPE : subject_set_entry
    WORK_VERSION_WORK o|--o| CLAIM_SCOPE : subject_version_work
    INTERPRETATION_BASIS o|--o| CLAIM_SCOPE : subject_interpretation_basis
    RECORDING_CAPTURE o|--o| CLAIM_SCOPE : subject_recording_capture
    MIX_EDITION_MEMBERSHIP o|--o| CLAIM_SCOPE : subject_edition_membership
    REPERTOIRE_SET_ASSOCIATION o|--o| CLAIM_SCOPE : subject_repertoire_set
    GROUP_PROMOTION o|--o| CLAIM_SCOPE : subject_group_promotion
    ENTRY_PROMOTION o|--o| CLAIM_SCOPE : subject_entry_promotion
    ARTIST_NAME_FORM o|--o| CLAIM_SCOPE : subject_artist_name_form
    CANDIDATE_CREDIT_ATTRIBUTION o|--o| CLAIM_SCOPE : subject_candidate_attribution
    CREDIT_ASSIGNMENT o|--o| CLAIM_SCOPE : subject_credit_assignment
    CONTENT_ASSOCIATION o|--o| CLAIM_SCOPE : subject_content_association
    LINK_ASSOCIATION o|--o| CLAIM_SCOPE : subject_link_association
    ASSET_ASSOCIATION o|--o| CLAIM_SCOPE : subject_asset_association
    SOURCE_OCCURRENCE o|--o| CLAIM_SCOPE : subject_occurrence
    OCCURRENCE_SPAN o|--o| CLAIM_SCOPE : subject_span
    OCCURRENCE_LINK o|--o| CLAIM_SCOPE : subject_occurrence_link
    MEDIA_ASSET o|--o| CLAIM_SCOPE : subject_media_asset
    MUSICAL_OBSERVATION o|--o| CLAIM_SCOPE : subject_observation
    CREDIT_ASSERTION o|--o| CLAIM_SCOPE : subject_credit_assertion
    CREDIT_PART o|--o| CLAIM_SCOPE : subject_credit_part
    STAGING_GROUP o|--o| CLAIM_SCOPE : subject_staging_group
    STAGING_ENTRY o|--o| CLAIM_SCOPE : subject_staging_entry
    GROUP_EVIDENCE o|--o| CLAIM_SCOPE : subject_group_evidence
    ENTRY_EVIDENCE o|--o| CLAIM_SCOPE : subject_entry_evidence
    OCCURRENCE_ASSET o|--o| CLAIM_SCOPE : subject_occurrence_asset
    OCCURRENCE_ASSET ||--o{ CLAIM_EVIDENCE : source_occurrence_asset
    GROUP_EVIDENCE ||--o{ CLAIM_EVIDENCE : source_group_evidence
    ENTRY_EVIDENCE ||--o{ CLAIM_EVIDENCE : source_entry_evidence
    CLAIM_SCOPE o|--o{ REVIEW_EVENT : reviewed_subject
```

### 3.1 Lectura y límites del diagrama

1. Cada entidad tiene la PK declarada en §4. Las líneas entre confirmación y subtipo representan la FK `created_by_confirmation_id` que existe solo en el modo `create_new`; las nueve opciones son exclusivas en conjunto, no nueve hijos independientes.
2. `CANDIDATE_CANONICAL_MATCH` almacena nueve FKs alternativas al destino, una por subtipo, con XOR de exactamente uno. `CATALOG_CONFIRMATION.canonical_match_id` solo se usa en `link_existing`; en ese modo no se crea subtipo.
3. Las aristas de `CLAIM_SCOPE` muestran FKs de sujeto alternativas. Cada fila de scope contiene exactamente una de todas ellas, y cada sujeto tiene como máximo un scope. El XOR es global.
4. Las aristas alternativas de destino en asociaciones representan columnas FK tipadas. Las restricciones por modo/estado, los XOR globales y las cardinalidades de sucesión se completan en §§4–7; no se infieren de líneas opcionales.
5. Las autorrelaciones de asociación expresan únicamente la FK tipada de una fila sucesora a una fila anterior de la misma clase. No permiten cambiar filas, ni declarar aceptadas varias alternativas incompatibles.
6. La arista versión–copia expresa que una versión confirmada tiene al menos una copia registrada: exactamente una `initial_capture` más cero o más `additional`; la existencia de la inicial se valida al commit.
7. La arista extracción–versión de salida admite como máximo un par. Solo `result=success` exige exactamente una salida; el error/inconcluso exige cero. Cada versión extraída pertenece a una única extracción, y la igualdad inversa se valida transaccionalmente.
8. `CANDIDATE_LINEAGE_REVIEW` es una línea por predecesor; sucesión entre operaciones conserva la misma línea y el mismo predecesor. La relación puede existir sin una decisión vigente.
9. El diagrama representa relaciones posibles, no aprobaciones automáticas. Ninguna fila se proyecta por existir o tener FKs válidas si carece de scope, evidencia y decisión aceptada vigente.

## 4. Entidades, claves y relaciones

Todas las PK son identificadores opacos propios. Ningún título, nombre, texto, URL, hash, ruta, ordinal, posición o valor interpretado se usa como PK, FK, criterio de unicidad de identidad musical o mecanismo de deduplicación. Los nombres de las FKs que aparecen en las tablas siguientes son los nombres conceptuales que deberán usarse de manera uniforme en diagrama, prosa y futura implementación.

### 4.1 Fuente, versiones binarias y capturas

| Entidad | PK, FKs y contenido | Cardinalidad y reglas |
|---|---|---|
| `EXTRACTION_RUN` | `run_id` PK; extractor/formato y versión, fecha, insumos y resultado. | Una ejecución produce 0..N apariciones y extracciones de miembros. Repetirla crea una ejecución nueva; la relación de ejecución no se deduce de los bytes. |
| `SOURCE_FILE` | `source_file_id` PK; nombre/ruta literal, MIME, disponibilidad, tamaño y metadatos de origen observados. | Una fuente observada puede no tener bytes capturados y puede tener 0..N versiones exactas cuando sí se capturan. Ruta, nombre o hash reportado no prueban identidad ni disponibilidad. |
| `SOURCE_ARTIFACT_VERSION` | `artifact_version_id` PK; `source_file_id` nullable; `archive_member_id` nullable; nombre/rol/formato observado, tamaño, algoritmo y digest de referencia cuando existan, fecha y estado de disponibilidad. `UNIQUE(artifact_version_id, archive_member_id)` para la FK compuesta de extracción. | Representa bytes efectivamente leídos y capturados, nunca solo metadata/hash. XOR de exactamente uno: origen directo por archivo o derivado por miembro. Se confirma junto a su única copia inicial; versiones de bytes distintas conservan IDs distintos aunque nombre/ruta/digest coincidan. |
| `SOURCE_ARTIFACT_COPY` | `artifact_copy_id` PK; `artifact_version_id` FK; `copy_role` (`initial_capture`/`additional`), referencia de almacenamiento concreta y datos observados de ubicación/retención. `UNIQUE(artifact_copy_id, artifact_version_id)` para eventos de recuperación. | Toda versión confirmada tiene exactamente una copia inicial creada en la misma transacción; admite 0..N copias adicionales. FK evita copias huérfanas; una copia registrada no demuestra lectura posterior ni disponibilidad futura. |
| `ARTIFACT_RECOVERY_EVENT` | `recovery_event_id` PK; `artifact_copy_id` y `artifact_version_id` con FK compuesta a la misma copia; fecha, `outcome` (`recovery_verified`, `failed`, `inconclusive`), indicador de lectura completa, digest observado, herramienta/responsable y detalle del intento. | Append-only. `recovery_verified` solo si hubo lectura completa y digest de referencia existente que coincide con los bytes recuperados; fallo/incompleto/sin digest/discordancia queda fallido o no verificable. |
| `SOURCE_ARCHIVE_MEMBER` | `archive_member_id` PK; `container_artifact_version_id` FK al ZIP exacto; `member_ordinal`, ruta interna literal y metadata observada. `UNIQUE(container_artifact_version_id, member_ordinal)` y `UNIQUE(archive_member_id, container_artifact_version_id)`. | Un ZIP tiene 0..N miembros. El ordinal es estable dentro de esa versión del ZIP. La ruta no es única: duplicados se conservan como miembros separados y no se normalizan/deduplican. |
| `ARCHIVE_MEMBER_EXTRACTION` | `member_extraction_id` PK; `run_id`; `container_artifact_version_id`; `archive_member_id`; `member_output_artifact_version_id` nullable; extractor/versión y resultado. FK compuesta `(archive_member_id, container_artifact_version_id)` a miembro; FK compuesta `(member_output_artifact_version_id, archive_member_id)` a versión; `UNIQUE(member_output_artifact_version_id)`. | Una entrada admite varias extracciones. Éxito exige exactamente una salida; fallo/inconcluso exige salida nula. Cada versión de salida pertenece a una sola extracción. Run, resultado físico y bytes producidos se revalidan transaccionalmente. |
| `SOURCE_OCCURRENCE` | `occurrence_id` PK; `run_id`; `source_file_id` nullable; `capture_mode` (`captured_direct`, `captured_derived`, `pending_incomplete`); `direct_artifact_version_id` nullable; `member_extraction_id` nullable; `block_id` literal, encabezado, locator, posición, texto íntegro/estructura y estado. | XOR estructural impide los dos orígenes simultáneos. Directa exige solo versión directa; derivada, solo extracción exitosa; pendiente histórica permite ambos nulos y `source_file_id` nulo. Igualdad entre versión/archivo o extracción/contenedor/origen se valida transaccionalmente. |
| `OCCURRENCE_SPAN` | `span_id` PK; `occurrence_id` FK, locator/rango, texto exacto, orden y representación. | 0..N por aparición; offsets válidos solo en la representación que los generó. |
| `OCCURRENCE_LINK` | `occurrence_link_id` PK; `occurrence_id` FK, ordinal, etiqueta y URL literal. | Cada link observado pertenece a una aparición. No se normaliza ni crea una grabación. |
| `MEDIA_ASSET` | `media_asset_id` PK; `artifact_version_id` FK `NOT NULL UNIQUE`; tipo/metadata binaria derivada o verificada. | Cada asset corresponde a exactamente una versión capturada; cada versión admite 0..1 asset. Sin bytes capturados y versión exacta no se crea asset, aunque se conozca hash/ruta/nombre. |
| `OCCURRENCE_ASSET` | `occurrence_asset_id` PK; `occurrence_id` FK; `media_asset_id` FK nullable; ordinal/locator/rol literal, `asset_observation_state` (`captured`, `binary_unavailable`, `version_unknown`), `reported_digest_literal`/algoritmo y `reported_unverified` si se conoce sin captura. | `captured` exige asset exacto; `binary_unavailable`/`version_unknown` exigen FK asset nula. M:N para referencias capturadas; observación pendiente no proyecta `ASSET_ASSOCIATION`. |
| `MUSICAL_OBSERVATION` | `observation_id` PK; `occurrence_id` FK, `span_id` opcional de esa aparición, literal completo y clasificación literal/candidata. | Varias observaciones/transcripciones pueden apuntar a la misma versión. No hay unicidad por texto. |

#### Contrato de archivo ZIP y linaje de captura

La cadena obligatoria para una captura extraída desde un ZIP es:

`SOURCE_FILE` → versión binaria completa del ZIP (`SOURCE_ARTIFACT_VERSION`, formato validado como ZIP) → `SOURCE_ARCHIVE_MEMBER` con FK al contenedor exacto, ordinal y ruta interna literal → `ARCHIVE_MEMBER_EXTRACTION` → versión propia de los bytes extraídos del miembro (`SOURCE_ARTIFACT_VERSION`) y su copia inicial → `SOURCE_OCCURRENCE` con captura textual/estructural.

Se preservan por separado el ZIP comprimido completo y cada contenido extraído. Una versión puede declararse contenedor solo cuando la validación del contenido confirma que es un ZIP legible; nombre o extensión `.zip` no bastan. La versión del ZIP incluye bytes comprimidos y estructura de directorio; su digest no reemplaza ni equivale al digest de un HTML/JPG extraído. Cada extracción exitosa crea una versión de salida propia y su copia inicial dentro de una operación atómica; la misma versión no se reutiliza por otra extracción aunque coincidan sus bytes/digests.

`SOURCE_OCCURRENCE.capture_mode` distingue estructuralmente: `captured_direct` tiene solo `direct_artifact_version_id`; `captured_derived` tiene solo `member_extraction_id` de una extracción exitosa; `pending_incomplete` tiene ambos nulos y conserva los datos históricos disponibles sin inventar versión, miembro o extracción. Un registro capturado exige `source_file_id`; el incompleto puede no conocerlo. La igualdad entre fuente directa y archivo, y entre extracción derivada y archivo/contenedor, requiere validación transaccional. Reextraer agrega run, extracción, versiones/copia inicial y apariciones; nunca reemplaza capturas anteriores.

**Estados de preservación no intercambiables:**

- **Archivo observado:** existe referencia/nombre/ruta o mención; no afirma lectura de sus bytes.
- **Bytes capturados:** se leyeron y retuvieron como versión exacta y copia `initial_capture` en el mismo commit.
- `hash_known`: algoritmo/digest se conoce, incluso como metadata no verificada; por sí solo no habilita versión byte-backed ni `MEDIA_ASSET`.
- `copy_registered`: se registró una ubicación concreta de captura inicial o copia adicional; no demuestra recuperación posterior.
- `recovery_verified`: una recuperación posterior leyó completamente los bytes y verificó el digest de referencia de esa versión en ese momento; no promete disponibilidad futura.

La creación de `SOURCE_ARTIFACT_VERSION` y su exactamente una `SOURCE_ARTIFACT_COPY(initial_capture)` es atómica. La FK no nula de la copia apunta a versión real; unicidad condicional permite como máximo una inicial y copias `additional` no la sustituyen. Una validación obligatoria antes del commit verifica bytes efectivamente leídos/retenidos, copia inicial existente y referencia de almacenamiento correspondiente. El incumplimiento revierte la operación completa: no queda versión, copia ni asset parcial. La salida de cada extracción exitosa participa de esta misma transacción. No se crea una versión incompleta para representar un hash.

Para registrar `recovery_verified`, `SOURCE_ARTIFACT_VERSION` debe tener digest de referencia, el intento debe leer bytes completos desde esa copia y el digest observado debe coincidir con algoritmo y digest de referencia. Un digest ausente, discordante, lectura fallida o incompleta solo permite evento fallido/no verificable. Una copia `additional` declarada no equivale a recuperación verificada. Dos copias independientes en dominios de falla distintos siguen siendo política propuesta; retención, proveedores, permisos, responsables, frecuencia y recuperación ante pérdida siguen sujetos a decisión humana.

**Claves compuestas y límites:** además de las PK/FK simples, `SOURCE_ARCHIVE_MEMBER` declara `UNIQUE(container_artifact_version_id, member_ordinal)` y `UNIQUE(archive_member_id, container_artifact_version_id)`. La extracción referencia la segunda pareja compuesta para fijar el contenedor exacto, y su salida referencia `(artifact_version_id, archive_member_id)` de `SOURCE_ARTIFACT_VERSION`, con unicidad del ID de salida. Ruta repetida se permite; ordinal repetido dentro del mismo contenedor, no. Estas claves ligan los identificadores, pero no prueban proceso/bytes: que el contenedor sea realmente ZIP, que `run_id` produjo la salida, que el resultado refleje la ejecución y que se retuvieran esos bytes se valida transaccionalmente/operativamente. El estado de éxito y la nulidad de salida se restringen por fila; la existencia inversa (ninguna versión de miembro huérfana de extracción exitosa) y la copia inicial se comprueban al commit. No se afirma disponibilidad futura.

**Regla de extracción exitosa:** `ARCHIVE_MEMBER_EXTRACTION.member_output_artifact_version_id` es nulo solo para resultado fallido/inconcluso y no nulo para `success`; el CHECK condicional exige esa correspondencia y `UNIQUE(member_output_artifact_version_id)` impide reutilizar una salida. Por tanto, cada extracción exitosa tiene exactamente una salida y cada versión de salida pertenece como máximo a una extracción. La validación transaccional impide confirmar una versión cuyo `archive_member_id` no sea el del miembro de esa extracción, una versión de miembro sin extracción exitosa, o una salida no producida por el `run_id` declarado. La extracción referencia `(archive_member_id, container_artifact_version_id)` del miembro exacto; el contenedor debe ser bytes capturados y validado como ZIP legible, no solo nombrado `.zip`. `run_id`, resultado del proceso y bytes realmente producidos son igualdad/procedencia transaccionales/operativas, no garantías atribuidas a las FKs.

### 4.2 Candidatos, confirmación y nueve subtipos canónicos

| Entidad | PK y FKs | Cardinalidades y reglas |
|---|---|---|
| `CANDIDATE_IDENTITY` | `candidate_id` PK; `candidate_kind` provisional. | Puede estar vacío, incompleto o `unclassified`; no es entidad canónica. Conserva 0..N citas. |
| `CANDIDATE_EVIDENCE` | `candidate_evidence_id` PK; `candidate_id` FK y exactamente una FK tipada a aparición, span, link, asset, observación, grupo/entrada de staging o parte de crédito; locator/rol. | Cada fila es una cita propia y rastreable a su fuente. |
| `CATALOG_CONFIRMATION` | `confirmation_id` PK; `candidate_id` FK; `claim_scope_id` FK; `identity_claim_id`, `identity_resolution_id`, `identity_accept_event_id`; `canonical_kind_claim_id`, `kind_resolution_id`, `kind_accept_event_id`; modo, `approved_kind`; `canonical_match_id` FK opcional y `UNIQUE`; FKs opcionales `work_version_work_id`, `interpretation_basis_id`, `recording_capture_id`, `mix_edition_membership_id`, cada una `UNIQUE`; fecha/motivo. | Las dos claims y resoluciones comparten el scope único del candidato. Solo la FK estructural correspondiente a `approved_kind` es obligatoria para `work_version`, `interpretation`, `recording` o `mix_edition`; las demás son nulas. Varias confirmaciones históricas por candidato; como máximo una confirmación activa. Modo es exactamente `create_new` o `link_existing`. `candidate_id` no tiene unicidad global. |
| `CONFIRMATION_EVIDENCE` | `confirmation_evidence_id` PK; `confirmation_id` FK y exactamente una FK a `candidate_evidence_id` o `claim_evidence_id`. | La promoción cita al menos evidencia del candidato y evidencia del claim de identidad seleccionado; ambas se refieren al mismo candidato/decisión del sobre. |
| `CATALOG_CONFIRMATION_SUCCESSION` | PK compuesta `(successor_confirmation_id, predecessor_confirmation_id)`; ambas FKs a `CATALOG_CONFIRMATION`. | Une intentos del mismo candidato para corregir confirmación. Append-only; no reemplaza `REVIEW_EVENT_SUPERSESSION`, que enlaza eventos del mismo objeto revisado. |

Los nueve subtipos canónicos usan claves y referencias entrantes de forma uniforme:

| Subtipo | PK propia | FK creadora obligatoria/única | Referencias tipadas destacadas |
|---|---|---|---|
| `ARTIST` | `artist_id` | `created_by_confirmation_id` → `CATALOG_CONFIRMATION.confirmation_id` | `ARTIST_NAME_FORM.artist_id`, `CREDIT_ASSIGNMENT.artist_id`, destinos `LINK_ASSOCIATION`/`ASSET_ASSOCIATION`, `CLAIM_SCOPE.subject_artist`, `CANDIDATE_CANONICAL_MATCH.target_artist_id`. |
| `WORK` | `work_id` | `created_by_confirmation_id` | `WORK_VERSION_WORK.work_id`, `CREDIT_ASSIGNMENT.target_work_id`, destinos de links/assets, `CLAIM_SCOPE.subject_work`, `CANDIDATE_CANONICAL_MATCH.target_work_id`. |
| `WORK_VERSION` | `work_version_id` | `created_by_confirmation_id` | `INTERPRETATION_BASIS.work_version_id`, `MIX_COMPONENT.work_version_id`, destinos de `REPERTOIRE_ENTRY`/`SET_ENTRY`, `CREDIT_ASSIGNMENT`, `CONTENT_ASSOCIATION`, links/assets, scope y match. |
| `INTERPRETATION` | `interpretation_id` | `created_by_confirmation_id` | `RECORDING_CAPTURE.interpretation_id`, `CREDIT_ASSIGNMENT`, links/assets, scope y match. |
| `RECORDING` | `recording_id` | `created_by_confirmation_id` | `CREDIT_ASSIGNMENT`, links/assets, scope y match. |
| `MIX` | `mix_id` | `created_by_confirmation_id` | `MIX_EDITION_MEMBERSHIP.mix_id`, `CREDIT_ASSIGNMENT`, links/assets, scope y match. |
| `MIX_EDITION` | `mix_edition_id` | `created_by_confirmation_id` | `INTERPRETATION_BASIS.mix_edition_id`, `MIX_COMPONENT.nested_mix_edition_id`, entradas, `CREDIT_ASSIGNMENT`, `CONTENT_ASSOCIATION`, links/assets, scope y match. |
| `REPERTOIRE` | `repertoire_id` | `created_by_confirmation_id` | `REPERTOIRE_ENTRY.repertoire_id`, `REPERTOIRE_SET_ASSOCIATION.repertoire_id`, `GROUP_PROMOTION.target_repertoire_id`, `CREDIT_ASSIGNMENT`, links/assets, scope y match. |
| `SET` | `set_id` | `created_by_confirmation_id` | `SET_ENTRY.set_id`, `REPERTOIRE_SET_ASSOCIATION.set_id`, `GROUP_PROMOTION.target_set_id`, `CREDIT_ASSIGNMENT`, links/assets, scope y match. |

En todos, el ID tipado es la PK estable de la entidad. `created_by_confirmation_id` es FK obligatoria y `UNIQUE`; no es PK ni sustituye las FKs tipadas entrantes. Ninguna relación usa un alias implícito de `confirmation_id`.

#### Modos, contrato y atomicidad de confirmación

La confirmación tiene un único resultado canónico tipado, con una rama exclusiva:

| Modo | Resultado | Invariante |
|---|---|---|
| `create_new` | La confirmación crea exactamente un subtipo cuya PK tipada es propia y cuyo `created_by_confirmation_id` apunta a esa confirmación. | `canonical_match_id` nulo; ningún otro subtipo se crea con ese sobre; `approved_kind` coincide con el tipo de la única hija. |
| `link_existing` | `canonical_match_id` referencia un `CANDIDATE_CANONICAL_MATCH` aceptado, con XOR de nueve FKs apuntando a un subtipo ya confirmado, activo y compatible. | No se crea una hija nueva; el match contiene la decisión específica candidato→entidad con evidencia/revisión propias; el target existía antes y no depende del paquete actual. |

Se exige:

1. **Identidad:** el candidato tiene evidencia propia; scope de identidad único; claim de identidad seleccionada, resolución `identity_confirmed` y evento `accept` vigentes, todos del mismo candidato.
2. **Tipo:** claim `canonical_kind` de sujeto `CANDIDATE_IDENTITY`, evidencia, revisión aceptante, resolución de valor único y evento aceptante vigente. Los únicos valores son `artist`, `work`, `work_version`, `interpretation`, `recording`, `mix`, `mix_edition`, `repertoire`, `set`.
3. `approved_kind` coincide exactamente con el valor interpretado de la claim `canonical_kind` seleccionada y vigente; no se deduce de `candidate_kind`, título, nombre, crédito, texto o similitud.
4. Los FKs de identidad, tipo, evidencia, scope, resolución, claim y eventos aceptantes refieren al mismo candidato y a las decisiones de ese proceso.
5. En `link_existing`, la confirmación tiene exactamente un `canonical_match_id`; el match es de ese candidato, tiene `relation_exists=true` aceptado, revisión/resolución/evidencia propias, un destino XOR tipado del mismo `approved_kind` y el destino ya confirmado/activo.
6. En cualquiera de los modos, si el candidato es `WORK_VERSION`, `INTERPRETATION`, `RECORDING` o `MIX_EDITION`, el paquete incluye la relación estructural tipada aprobada para ese candidato: respectivamente `WORK_VERSION_WORK`, `INTERPRETATION_BASIS`, `RECORDING_CAPTURE` o `MIX_EDITION_MEMBERSHIP`. Sus FKs y evidencia/revisión propias deben corresponder al candidato y al destino. En `link_existing`, además, el extremo estructural del candidato debe coincidir exactamente con el de la estructura vigente del target: mismo `work_id`, mismo modo y PK de base (versión/edición), misma `interpretation_id` o mismo `mix_id`, respectivamente. No se reescribe la estructura del target ni se hereda evidencia de él. Los otros cinco tipos no adquieren por ello una estructura no definida.
7. El modo y resultado son XOR: `create_new` exige un nuevo subtipo y ausencia de match; `link_existing` exige el match y ausencia de hija nueva. Los nueve valores de tipo tienen restricciones de dominio; `unclassified` no puede confirmarse.
8. Una sola operación lógica valida todas las condiciones y hace commit de confirmación, hija o match referenciado, evidencias y relaciones requeridas. Ante fallo no queda confirmación activa, subtipo parcial ni proyección. Los IDs y registros previos se conservan.

La correlación de aceptación es exacta: `identity_accept_event_id` acepta `identity_resolution_id` y `kind_accept_event_id` acepta `kind_resolution_id`; cada evento tiene por objeto la resolución exacta que referencia la confirmación, decisión `accept` vigente, y la resolución pertenece al scope/serie/predicado del mismo candidato. Cada resolución incluye como `selected` la claim referenciada por la confirmación. Compartir candidato no basta. La igualdad evento–resolución–claim–scope y la comparación de tipo/estructura se revalidan transaccionalmente inmediatamente antes del commit.

**Intentos repetidos y correcciones:**

- La solicitud idéntica (mismo candidato, tipo, destino y decisiones vigentes) es idempotente: retorna el `confirmation_id` existente, no crea nueva hija ni nuevo intento.
- La solicitud incompatible para un candidato con confirmación activa se rechaza como conflicto; exige corrección revisada y enlazada. No puede haber dos cabezas activas.
- Una corrección crea un intento de confirmación nuevo y una fila `CATALOG_CONFIRMATION_SUCCESSION`. Retira la confirmación anterior y activa la nueva en una transición lógica; no cambia el tipo, subtipo, evidencia ni decisión de la anterior.
- Cada intento sucesor incluye una nueva claim `canonical_kind`, evidencia, resolución y evento aceptante propios; no puede reutilizar la aceptación de tipo anterior. Una decisión de identidad solo puede seguir referenciada si no se corrige, sigue vigente y la confirmación conserva evidencia propia de su paquete. Si se cuestiona identidad, requiere decisión revisada nueva.
- Corregir un match existente requiere otra fila `CANDIDATE_CANONICAL_MATCH`, con scope/evidencia/claim/resolución/revisión propios y sucesión tipada. No traslada la evidencia o aprobación anterior.
- Si la identidad musical misma cambia, se usa un candidato sucesor con evidencia y decisiones propias; no se fusiona ni se transfieren claims.
- Varios candidatos pueden enlazar mediante decisiones independientes al mismo subtipo existente. No hay unicidad global en el destino ni fusión automática de candidatos. Dos subtipos que parezcan coincidir se conservan distintos hasta decisión humana explícita.

**Concurrencia:** confirmar, corregir y retirar se serializan por candidato y revalidan la cabeza activa antes del commit. Idempotencia y restricción transaccional impiden carrera con dos confirmaciones incompatibles. Para `link_existing`, el target debe estar previamente confirmado y activo. Además, validar el grafo dirigido candidato→candidato creador de los subtipos destino: no autovínculos ni ciclos; serializar los candidatos afectados (o usar aislamiento transaccional equivalente) para que dos aprobaciones cruzadas simultáneas no creen un ciclo.

### 4.3 Claims, fuentes, predicados y resoluciones

| Entidad | PK/FKs y contenido | Cardinalidad/regla |
|---|---|---|
| `CLAIM_SCOPE` | `claim_scope_id` PK; exactamente una FK tipada al sujeto admitido. | Un scope como máximo por sujeto; las claims de todos los predicados del sujeto comparten ese scope. XOR global. |
| `PREDICATE_DEFINITION` | `predicate_definition_id` PK; código/versionado, clase, tipo de valor, cardinalidad `single`/`multi`, interpretación y vigencia semántica. | Inmutable cuando ya es usado; cambio de semántica crea nueva versión/ID. |
| `PREDICATE_SUBJECT_KIND` | PK compuesta `(predicate_definition_id, subject_kind)`; FKs a definición y tipo de sujeto. | Define la compatibilidad permitida; no se infiere desde el texto. |
| `CLAIM` | `claim_id` PK; `claim_scope_id` FK; `predicate_definition_id` FK opcional si desconocido; literal de predicado/valor, valor interpretado, método/versión, fecha. | Append-only. Predicado desconocido y valor no clasificado se conservan íntegros, sin proyección canónica. |
| `CLAIM_EVIDENCE` | `claim_evidence_id` PK; `claim_id` FK y exactamente una FK tipada a aparición/span/link/asset/asset de aparición/observación/grupo o entrada de staging/evidencia de grupo o entrada/parte de crédito; locator, cita y rol. | Cada claim puede tener varias fuentes; evidencia de relación respalda extremos y significado concretos. |
| `VALIDATION_EVENT` | `validation_event_id` PK; exactamente una FK a cita, ejecución, archivo o aparición; resultado, método/versión, responsable y fecha. | No valida interpretación musical ni reemplaza revisión. |
| `CLAIM_RESOLUTION_SERIES` | `series_id` PK; `claim_scope_id`, `predicate_definition_id`; UNIQUE por pareja. | Una serie por sujeto/predicado; no se crean scopes por predicado. |
| `CLAIM_RESOLUTION` | `resolution_id` PK; `series_id` FK, resultado y fecha. | Apéndice histórico; una resolución debe incluir las claims aceptadas relevantes conocidas al empezar la revisión. |
| `RESOLUTION_ITEM` | PK compuesta `(resolution_id, claim_id)`; rol `selected`, `compatible`, `contested` o `excluded`. | Claims pertenecen a la serie/sujeto/predicado; cardinalidad/resultado validado. |
| `RESOLUTION_SUPERSESSION` | PK compuesta `(successor_resolution_id, predecessor_resolution_id)`; FKs a resoluciones. | Misma serie; append-only; grafo sin ciclos. Enlazar todas las hojas incompatibles al consolidar. |
| `REVIEW_EVENT` | `review_event_id` PK; exactamente una FK tipada a claim, resolución, scope de sujeto o operación de linaje; `event_kind` (`challenge_open`, `challenge_close_rejected`, `challenge_close_sustained`, `other`); decisión, actor, razón y fecha. Declara `UNIQUE(review_event_id, claim_id)`, `UNIQUE(review_event_id, resolution_id)`, `UNIQUE(review_event_id, claim_scope_id)` y `UNIQUE(review_event_id, candidate_lineage_id)` para las referencias compuestas. | Append-only. Toda aceptación/rechazo/revocación refiere al objeto exacto. Los eventos de challenge usan el `claim_scope_id` de la asociación cuestionada; los otros eventos conservan su semántica. |
| `REVIEW_EVENT_SUPERSESSION` | `successor_event_id` PK/FK a `REVIEW_EVENT`; `predecessor_event_id` FK `UNIQUE` a `REVIEW_EVENT`; `CHECK(successor_event_id <> predecessor_event_id)`; cuatro columnas tipadas nullable (`claim_id`, `resolution_id`, `claim_scope_id`, `candidate_lineage_id`) con XOR exacto de una no nula. Para cada tipo, FKs compuestas `(successor_event_id, subject_id)` y `(predecessor_event_id, subject_id)` a la correspondiente pareja `UNIQUE` de `REVIEW_EVENT`. | Un evento anterior tiene 0..1 sucesor (`predecessor_event_id UNIQUE`); un evento nuevo sucede a 0..1 anterior (`successor_event_id PK`). Las FKs compuestas hacen que ambos extremos refieran estructuralmente al mismo sujeto tipado. Solo `challenge_open` puede ser predecesor de `challenge_close_rejected` o `challenge_close_sustained`; esa pareja y sus reglas terminales se validan en la transacción. Append-only, sin ciclos. |

`canonical_kind` es un predicado `single`, sujeto únicamente a candidato y con valores cerrados enumerados en §4.2. `relation_exists` es booleano y solo se admite para las asociaciones tipadas donde se enumera. Una definición no compatible con su sujeto o valor no se acepta. Un predicado desconocido se conserva literalmente y queda pendiente.

### 4.8 Claves de las entidades de soporte y atributos de secuencia

Las entidades auxiliares del diagrama también tienen identidad y referencias explícitas:

| Entidad | PK | FKs obligatorias y contenido mínimo |
|---|---|---|
| `OCCURRENCE_ASSET` | `occurrence_asset_id` | `occurrence_id`; `media_asset_id` nullable; ordinal/locator/rol literal and asset-observation state. `captured` exige asset exacto; `binary_unavailable`/`version_unknown` exigen media asset nulo. |
| `STAGING_GROUP` | `staging_group_id` | PK propia; etiqueta/clasificación literal opcionales, sin FK canónica obligatoria. |
| `STAGING_ENTRY` | `staging_entry_id` | `staging_group_id`; posición/orden fuente y texto completo. |
| `GROUP_EVIDENCE` | `group_evidence_id` | `staging_group_id`, `occurrence_id`; span opcional de esa aparición y locator. |
| `ENTRY_EVIDENCE` | `entry_evidence_id` | `staging_entry_id`, `occurrence_id`; span opcional de esa aparición, locator y orden fuente. |
| `GROUP_PROMOTION` | `group_promotion_id` | `staging_group_id`; XOR de `target_repertoire_id`/`target_set_id`; FK opcional sucesora misma clase. |
| `ENTRY_PROMOTION` | `entry_promotion_id` | `staging_entry_id`; XOR de `target_repertoire_entry_id`/`target_set_entry_id`; FK opcional sucesora misma clase. |
| `REPERTOIRE_ENTRY` | `repertoire_entry_id` | `repertoire_id`; XOR opcional de `work_version_id`/`mix_edition_id` hasta resolución; cita fuente/span; ordinal fuente y ordinal de actuación separados; FK opcional sucesora misma clase. |
| `SET_ENTRY` | `set_entry_id` | `set_id`; XOR opcional de `work_version_id`/`mix_edition_id` hasta resolución; cita fuente/span; ordinal fuente y ordinal de actuación separados; FK opcional sucesora misma clase. |
| `CREDIT_ASSERTION` | `credit_assertion_id` | `observation_id`; literal íntegro es el de la observación origen y no se sobrescribe. |
| `CREDIT_PART` | `credit_part_id` | `credit_assertion_id`; span/literal de parte y orden, sin borrar el assertion completo. |
| `ARTIST_NAME_FORM` | `artist_name_form_id` | `artist_id`; grafía literal; FK opcional de sucesión a la misma clase. |
| `CANDIDATE_CREDIT_ATTRIBUTION` | `candidate_credit_attribution_id` | `credit_part_id`, `candidate_id`; FK opcional de sucesión a la misma clase. |
| `CREDIT_ASSIGNMENT` | `credit_assignment_id` | `credit_part_id`, `artist_id`; XOR de `target_work_id`, `target_work_version_id`, `target_interpretation_id`, `target_recording_id`, `target_mix_id`, `target_mix_edition_id`, `target_repertoire_id`, `target_set_id`; rol/orden revisados; FK de sucesión misma clase. |
| `CONTENT_ASSOCIATION` | `content_association_id` | `observation_id`; XOR opcional de `work_version_id`/`mix_edition_id` mientras esté pendiente; FK opcional de sucesión misma clase. |
| `LINK_ASSOCIATION` | `link_association_id` | `occurrence_link_id`; cero destinos mientras pendiente o exactamente uno de los destinos tipados enumerados en §4.5 al resolverse; FK opcional de sucesión misma clase. |
| `ASSET_ASSOCIATION` | `asset_association_id` | `media_asset_id`; cero destinos mientras pendiente o exactamente uno de los destinos tipados enumerados en §4.5 al resolverse; FK opcional de sucesión misma clase. |
| `MIX_COMPONENT` | `mix_component_id` | `mix_edition_id`, `occurrence_id`, `span_id` opcional; XOR opcional de `work_version_id`/`nested_mix_edition_id`; orden fuente; FK opcional de sucesión misma clase. |
| `RESOLUTION_ITEM` | `(resolution_id, claim_id)` | FKs a resolución y claim de la misma serie; rol de consideración. |
| `RESOLUTION_SUPERSESSION` | `(successor_resolution_id, predecessor_resolution_id)` | Ambas FKs a resoluciones de la misma serie. |
| `REVIEW_EVENT_SUPERSESSION` | `successor_event_id` PK; `predecessor_event_id` FK `UNIQUE`; XOR de una FK tipada de sujeto y dos FKs compuestas al mismo sujeto en ambos eventos. | Cardinalidad máxima 1:1: un evento anterior tiene 0..1 sucesor y un evento nuevo tiene 0..1 predecesor. Eventos de apertura/cierre y la pertenencia al mismo objeto se validan conforme a §4.3. |
| `CANDIDATE_LINEAGE_REVIEW` | `lineage_review_id` PK; `predecessor_candidate_id` FK `UNIQUE`. | Una línea identificable por predecesor; existe sin implicar decisión aceptada. |
| `CANDIDATE_LINEAGE` | `candidate_lineage_id` PK; además `lineage_review_id` y `predecessor_candidate_id`; `UNIQUE(candidate_lineage_id, lineage_review_id, predecessor_candidate_id)`. | FK compuesta `(lineage_review_id, predecessor_candidate_id)` a su única línea; todas las operaciones de un predecesor pertenecen a la misma línea. |
| `CANDIDATE_LINEAGE_SUCCESSOR` | `lineage_successor_id` PK; `candidate_lineage_id`, `successor_candidate_id`; `UNIQUE(candidate_lineage_id, successor_candidate_id)`. | Sucesor se distingue por operación; no existe UNIQUE global de `successor_candidate_id`, por lo que un candidato puede participar en líneas independientes. |
| `CANDIDATE_LINEAGE_SUCCESSION` | PK `(successor_lineage_id, predecessor_lineage_id)`; además `lineage_review_id`, `predecessor_candidate_id`; dos FKs compuestas a las claves `(candidate_lineage_id, lineage_review_id, predecessor_candidate_id)` de ambas operaciones. | Fija estructuralmente misma línea y mismo predecesor; compatibilidad/vigencia de ramas se valida transaccionalmente. |

`REVIEW_EVENT` tiene `review_event_id` PK y exactamente una FK tipada de objeto revisado: `claim_id`, `resolution_id`, `claim_scope_id` o `candidate_lineage_id`. El último caso cubre revisiones directas de la operación de linaje; un `claim_scope_id` de asociación permite registrar un cuestionamiento formal de esa asociación. La resolución aceptante de una asociación se revisa mediante su `resolution_id`, cuyo scope identifica el mismo sujeto. La FK del evento, su `event_kind` y todas sus supersession links son inmutables.

Un cuestionamiento formal se identifica por el `review_event_id` de su evento `challenge_open`, cuyo `claim_scope_id` debe identificar la asociación exacta. La apertura puede permanecer sin cierre y, mientras esté abierta, suspende la proyección según §6. El cierre es un evento nuevo, `challenge_close_rejected` o `challenge_close_sustained`, enlazado desde su `successor_event_id` al `predecessor_event_id` de esa apertura. El cierre debe compartir el mismo `claim_scope_id`; las FKs compuestas lo garantizan estructuralmente, además de conservar ambos IDs exactos.

Para una apertura, `predecessor_event_id UNIQUE` permite como máximo un cierre terminal. Un cierre no puede ser predecesor de otra supersesión ni cambiar su `event_kind`; por tanto, no puede cerrarse otra vez ni reabrirse mediante una nueva decisión. Si se plantea un cuestionamiento posterior, debe ser una apertura distinta con ID nuevo y no altera ni reabre el caso cerrado. Antes de aceptar la relación, la transacción verifica que el predecesor sea `challenge_open`, que el sucesor sea uno de los dos tipos de cierre, que el scope corresponda a la misma asociación, que no exista ya cierre y que la asociación/evento no esté en un estado que invalide ese cierre. La unicidad de `predecessor_event_id` es la defensa estructural final ante carreras.

Una apertura sin fila en `REVIEW_EVENT_SUPERSESSION.predecessor_event_id` está abierta; con una fila, su único sucesor terminal cierra esa apertura. En una cadena general de eventos, la cabeza es el evento que no aparece como `predecessor_event_id`; las restricciones de unicidad dan a cada cadena como máximo un camino de entrada/salida y la transacción rechaza ciclos. Para un challenge concreto, la cabeza es la apertura mientras no tenga sucesor y el cierre terminal cuando lo tiene. Eventos de otros objetos o de otras aperturas no se combinan para decidir ese estado.

La relación de supersesión y todos los eventos son append-only: no se actualizan ni borran para sustituir un resultado. Dos cierres concurrentes de la misma apertura se serializan por `predecessor_event_id`; la transacción relee el estado, confirma como máximo uno y aborta/reintenta el otro. Aun si ambas transacciones leyeran simultáneamente “abierto”, `UNIQUE(predecessor_event_id)` impide confirmar dos cierres. La idempotencia solo devuelve el mismo cierre ya confirmado si es exactamente la misma decisión; una decisión distinta entra en conflicto y no cambia la cabeza.

`CLAIM_EVIDENCE` tiene `claim_evidence_id` PK y exactamente una FK tipada a la fuente citada (aparición, span, link, asset, observación, asset de aparición, grupo/entrada de staging, evidencia de grupo/entrada o parte de crédito), además de locator, cita exacta y rol. `CANDIDATE_EVIDENCE` y `CONFIRMATION_EVIDENCE` conservan la misma regla XOR declarada en sus respectivas secciones.

### 4.9 XOR de destinos y cardinalidades de staging

En filas pendientes de `REPERTOIRE_ENTRY`, `SET_ENTRY`, `GROUP_PROMOTION`, `ENTRY_PROMOTION`, `MIX_COMPONENT`, `CONTENT_ASSOCIATION`, `LINK_ASSOCIATION` y `ASSET_ASSOCIATION` se permiten cero destinos si la clase lo admite; no se proyectan. Cuando una decisión aceptada los resuelve, debe existir exactamente una FK de destino aplicable. Las clases cuya semántica exige extremo desde su creación (p. ej. `WORK_VERSION_WORK`) no admiten cero.

Un contenedor de staging tiene 0..N entradas en orden fuente; una entrada puede tener 0..N evidencias. La promoción no consume ni borra staging. Las promociones de grupo y entrada son filas separadas, revisadas y sucedidas según sus unidades de afirmación. Las FK a `REPERTOIRE_ENTRY`/`SET_ENTRY` no inventan orden de actuación; la secuencia confirmada es un atributo de destino propio, distinto del orden fuente.

**Resoluciones y proyección de claims:**

1. Aceptar una claim no equivale a proyectarla. Solo una resolución aceptada, vigente y no supersedida produce valores canónicos.
2. Una revisión debe dar cuenta de las claims aceptadas relevantes del scope/predicado conocidas al inicio. Una claim aceptada posterior no incluida hace no proyectable la serie hasta resolución nueva.
3. Una resolución histórica revocada o con sucesor aceptado queda permanentemente histórica. Revocar una sucesora no reactiva ancestros. Toda redecisión crea resolución nueva y enlaza hojas vigentes.
4. Varias resoluciones aceptadas concurrentes dejan varias hojas y conflicto; ninguna gana por fecha. Cerrar el conflicto exige nueva resolución que enlace todas las hojas incompatibles, bajo validación transaccional.
5. `single_value` produce un valor interpretado distinto; `multiple_compatible_values` solo para predicado `multi`; `explicit_conflict` sin selección ganadora; `no_supported_value` representa ausencia explícita, no cadena vacía ni dato supuesto.

### 4.4 Relaciones estructurales de obra, versión, interpretación, grabación y mix

Las relaciones tienen PK propia, FKs tipadas y scope/evidencia/resolución/revisión propios. La entidad canónica destino se referencia por su PK tipada, nunca por alias de confirmación.

| Relación | PK y extremos | Cardinalidad/regla |
|---|---|---|
| `WORK_VERSION_WORK` | `work_version_work_id` PK; `candidate_work_version_id` FK; `work_id` FK; `supersedes_work_version_work_id` opcional FK a la misma clase. | Una versión candidata pertenece a exactamente una obra cuando se acepta. Una obra puede tener cero o muchas versiones. La confirmación de `WORK_VERSION` selecciona exactamente una relación aceptada propia. |
| `INTERPRETATION_BASIS` | `interpretation_basis_id` PK; candidato de interpretación; exactamente uno de `work_version_id`/`mix_edition_id`; FK de sucesión misma clase. | Una interpretación se basa en exactamente una versión o edición. Cada destino puede tener 0..N interpretaciones. |
| `RECORDING_CAPTURE` | `recording_capture_id` PK; candidato de grabación; `interpretation_id`; FK de sucesión misma clase. | Una grabación corresponde a exactamente una interpretación; una interpretación admite 0..N grabaciones. Link/asset sin interpretación no crea grabación. |
| `MIX_EDITION_MEMBERSHIP` | `mix_edition_membership_id` PK; candidato de edición; `mix_id`; FK de sucesión misma clase. | Una edición pertenece a exactamente un mix; un mix admite 0..N ediciones. |
| `MIX_COMPONENT` | `mix_component_id` PK; `mix_edition_id`, aparición/span, texto literal, orden fuente, exactamente uno de `work_version_id`/`nested_mix_edition_id` al resolverse; FK de sucesión misma clase. | Edición 0..N componentes. Repeticiones preservadas. Anidamiento deshabilitado hasta aprobar política y prevención de ciclos. Un componente pendiente mantiene cero destinos. |

`WORK` puede existir con cero versiones. `INTERPRETATION`, `RECORDING` y `MIX_EDITION` no se confirman si falta su relación estructural propia. La relación estructural elegida y la confirmación se activan en el mismo commit, sin aprobar automáticamente otras asociaciones del objeto.

### 4.5 Las 16 asociaciones de v5 más la relación de coincidencia

Las 16 clases originales conservan sus IDs propios; los campos que determinan significado son inmutables desde la creación. Toda asociación semántica tiene scope único, claim `relation_exists=true`, evidencia concreta, resolución y revisión propias. Una aprobación de extremo no aprueba su asociación.

| Clase | PK | FKs/extremos y atributos semánticos inmutables | Relación sucesora y cardinalidad |
|---|---|---|---|
| `WORK_VERSION_WORK` | `work_version_work_id` | Candidato de versión; `work_id`. | Una fila previa tiene una sucesora aceptada incompatible como máximo. Versiones distintas son filas hermanas compatibles. |
| `INTERPRETATION_BASIS` | `interpretation_basis_id` | Candidato interpretación; XOR `work_version_id`/`mix_edition_id`. | Alternativas de base para el mismo candidato son incompatibles; cada interpretación mantiene una base aceptada. |
| `RECORDING_CAPTURE` | `recording_capture_id` | Candidato grabación; `interpretation_id`. | Una grabación tiene una interpretación; sucesoras incompatibles no coexisten. |
| `MIX_EDITION_MEMBERSHIP` | `mix_edition_membership_id` | Candidato edición; `mix_id`. | Una edición pertenece a un mix; cambiar el extremo sustituye la afirmación previa. |
| `MIX_COMPONENT` | `mix_component_id` | Edición, aparición/span, literal, orden fuente y XOR de `work_version_id`/`nested_mix_edition_id`. | Muchos componentes hermanas; corregir el mismo componente es alternativa incompatible. División requiere operación explícita, no fan-out inferido. |
| `REPERTOIRE_ENTRY` | `repertoire_entry_id` | `repertoire_id`, evidencia/etiqueta, posiciones de origen/actuación y destino tipado opcional. | Repertorio admite muchas entradas; cada una conserva posición. Sucesora una por cabeza; segmentación exige entradas nuevas revisadas. |
| `SET_ENTRY` | `set_entry_id` | `set_id`, evidencia/etiqueta, posiciones y destino tipado opcional. | Tanda admite muchas entradas, repeticiones y huecos. Una sucesora por cabeza; segmentación requiere entradas revisadas. |
| `REPERTOIRE_SET_ASSOCIATION` | `repertoire_set_association_id` | `repertoire_id`, `set_id`. | M:N; pares distintos son hermanas compatibles. Corregir un par no elimina ni supersede otras parejas. |
| `GROUP_PROMOTION` | `group_promotion_id` | Grupo fuente y XOR `target_repertoire_id`/`target_set_id`. | Un grupo puede tener promociones distintas solo si cada una es afirmación independiente sustentada; destinos alternativos para una misma promoción son incompatibles. |
| `ENTRY_PROMOTION` | `entry_promotion_id` | Entrada de staging y XOR `target_repertoire_entry_id`/`target_set_entry_id`. | Entradas fuente distintas son independientes; una entrada no se asigna a destinos alternativos vigentes. Partición necesita revisión explícita. |
| `ARTIST_NAME_FORM` | `artist_name_form_id` | `artist_id`, grafía literal observada. | Muchas formas por artista; sin unicidad por grafía. Cambiar asociación crea sucesora. |
| `CANDIDATE_CREDIT_ATTRIBUTION` | `candidate_credit_attribution_id` | Parte de crédito y candidato a artista. | Varias hipótesis pueden coexistir pendientes; cambiar candidato es corrección, no fusión ni atribución canónica. |
| `CREDIT_ASSIGNMENT` | `credit_assignment_id` | Parte, artista confirmado, XOR de destino en obra/versión/interpretación/grabación/mix/edición/repertorio/tanda, rol/orden cuando revisados. | Muchas asignaciones independientes con evidencia propia; corrección de un destino/rol sustituye esa fila. |
| `CONTENT_ASSOCIATION` | `content_association_id` | Observación y XOR `work_version_id`/`mix_edition_id`. | Observaciones/spans distintos pueden ser hermanas; mismos span/destino incompatible crea conflicto. Texto íntegro se conserva. |
| `LINK_ASSOCIATION` | `link_association_id` | `occurrence_link_id` y un destino tipado de entidad/entrada si resuelto. | Un URL observado puede tener asociaciones hermanas independientes con evidencia propia; corregir destino de una fila requiere sucesora. |
| `ASSET_ASSOCIATION` | `asset_association_id` | `media_asset_id` y destino tipado de entidad/entrada si resuelto. | Un asset puede tener asociaciones independientes justificadas; no se deduce por ruta/hash. Cambiar destino crea sucesora. |

Cada clase incluye una FK opcional de sucesión a una fila anterior de esa misma clase (p. ej. `supersedes_work_version_work_id`); no hay `entity_type/entity_id` genérico. Autovínculos prohibidos. Las cardinalidades de la tabla son por afirmación y no restringen la existencia de relaciones hermanas independientes.

#### `CANDIDATE_CANONICAL_MATCH`

| Entidad | PK/FKs y contenido | Cardinalidad/regla |
|---|---|---|
| `CANDIDATE_CANONICAL_MATCH` | `match_id` PK; `candidate_id` FK; nueve FKs destino opcionales (`target_artist_id`, `target_work_id`, `target_work_version_id`, `target_interpretation_id`, `target_recording_id`, `target_mix_id`, `target_mix_edition_id`, `target_repertoire_id`, `target_set_id`); `supersedes_match_id` FK opcional a la misma clase; scope propio. | XOR global: exactamente un destino. Cada match pertenece a un candidato; cada candidato puede conservar muchas filas históricas/propuestas, con una sola cabeza aceptada activa. |

- XOR estructural/global: exactamente uno de los nueve `target_*_id`.
- Es asociación candidato→una entidad canónica concreta, no una inferencia por nombre/similitud.
- Tiene scope propio con sujeto `CANDIDATE_CANONICAL_MATCH`, claim `relation_exists=true`, evidencia de origen, resolución, revisión aceptante y eventos propios.
- El target debe existir, estar confirmado y activo antes de aceptar el match. El match nunca apunta a un subtipo que dependa de la confirmación actual.
- `CATALOG_CONFIRMATION.canonical_match_id` es FK única opcional; obligatoria solo en `link_existing`. El match pertenece al mismo candidato y el tipo de su target coincide con `approved_kind`.
- Varias filas históricas para candidato son posibles. No puede haber dos matches activos incompatibles para un mismo candidato; serializar por candidato. Destinos repetidos entre candidatos diferentes son válidos con decisiones independientes.
- Inmutabilidad y ciclo de proyección son los mismos que para las demás asociaciones. Corregir un match crea fila sucesora con evidencia y revisión nuevas; no se transfiere aprobación.
- El grafo dirigido candidato→candidato creador del subtipo objetivo es acíclico. Una relación muchos-a-uno al mismo creador no forma ciclo; autovínculo y secuencia cíclica se rechazan con validación transaccional de los candidatos afectados.

### 4.6 Staging, contenido, créditos, links y medios

| Entidad | PK y relaciones | Preservación |
|---|---|---|
| `STAGING_GROUP` | `staging_group_id` PK; tipo/etiqueta observada opcional. | 0..N entradas; multisource, incompleto o sin clasificación. No se fuerza a tanda/repertorio. |
| `GROUP_EVIDENCE` | `group_evidence_id` PK; `staging_group_id`, `occurrence_id`; span opcional y locator. | M:N entre grupo y apariciones; cita no promociona el grupo. |
| `STAGING_ENTRY` | `staging_entry_id` PK; `staging_group_id` FK; ordinal literal, orden fuente, posición y texto íntegro. | Pertenece a un grupo; mantiene orden/repetición sin deduplicar. |
| `ENTRY_EVIDENCE` | `entry_evidence_id` PK; `staging_entry_id`, `occurrence_id`; span opcional, locator y orden fuente. | 0..N citas por entrada, todas rastreables. |
| `GROUP_PROMOTION`, `ENTRY_PROMOTION` | IDs y FKs tipadas tal como §4.5. | Historial explícito staging→catálogo; nunca copiar texto como sustituto de la relación. |
| `CREDIT_ASSERTION` | `credit_assertion_id`; FK a `MUSICAL_OBSERVATION`. | La observación original conserva el literal completo autoritativo. |
| `CREDIT_PART` | `credit_part_id`; `credit_assertion_id`, segmento literal y span opcional. | Segmentación no altera crédito completo ni confirma roles/artistas. |
| `ARTIST_NAME_FORM` | ID, `artist_id`, literal observado. | Grafía original; preferred/alias/alternative son claims revisables, sin normalización destructiva. |
| `CONTENT_ASSOCIATION` | ID, observación y destino tipado opcional. | Letras, acordes, tonalidad literal, intro, progresión, teclado, arreglos, cortes, piques, fugas, solos y texto sin clasificar se preservan. Transcripciones múltiples permitidas. |
| `LINK_ASSOCIATION` | ID, link observado y destino tipado opcional. | URL literal permanece en captura; no se infiere destino por dominio, título o video. |
| `ASSET_ASSOCIATION` | ID, asset y destino tipado opcional. | Imagen/archivo puede quedar sin asociación; ruta/hash no prueban pertenencia musical. |

Los destinos de asociaciones pendientes pueden ser cero únicamente cuando la definición lo admite; las proyectadas cumplen el XOR y cardinalidad requeridos. Cada afirmación canónica tiene scope, evidencia, claim, resolución y revisión propios.

### 4.7 CLAIM_SCOPE y sujetos admitidos

`CLAIM_SCOPE(claim_scope_id PK, subject_<kind>_id FK alternatives)` dispone de campos tipados por cada clase de sujeto admitida en el diagrama: candidato, los nueve subtipos, las relaciones estructurales, las 16 asociaciones originales, `CANDIDATE_CANONICAL_MATCH`, apariciones, spans, links, assets, observaciones, evidencias de staging, staging, créditos y contenido. Cada FK alternativa tiene unicidad por sujeto; cada fila contiene exactamente una FK no nula en el conjunto global.

`PREDICATE_SUBJECT_KIND` define si un `predicate_definition_id` puede aplicarse a cada tipo de sujeto. Entre los predicados fijados en esta versión:

| Predicado | Sujeto permitido | Tipo/cardinalidad | Uso |
|---|---|---|---|
| `canonical_kind` | `CANDIDATE_IDENTITY` | Enumeración cerrada, `single` | Tipo que conduce a `approved_kind`. |
| `identity` | `CANDIDATE_IDENTITY` | Valor de decisión de identidad, `single` | Sustenta confirmación del candidato. |
| `relation_exists` | Las clases de asociación tipada, incluido `CANDIDATE_CANONICAL_MATCH` | Booleano, `single` | Autoriza solo esa asociación, no sus extremos. |
| Otros atributos musicales | Solo los tipos expresamente incluidos en `PREDICATE_SUBJECT_KIND` | Tipo/cardinalidad definida por predicado | Si no está catalogado, se conserva literal y pendiente. |

## 5. Restricciones: estructura y transacción

Las restricciones estructurales son PK, FK, unicidades y XOR aplicables a fila/relación. Las validaciones transaccionales comprueban invariantes agregados y serializan operaciones concurrentes. Toda regla global tiene mecanismo obligatorio; una frase conceptual no sustituye la validación.

| Invariante | Restricción estructural | Validación transaccional obligatoria |
|---|---|---|
| PK/FK de los nueve subtipos | PK propia tipada; `created_by_confirmation_id` FK `NOT NULL` y `UNIQUE`. Cada FK entrante referencia la PK tipada. | En creación, el subtipo y confirmación son del mismo `approved_kind`; no hay hijos extra ni parcialidad. |
| Resultado exclusivo de confirmación | `confirmation_mode` limitado a dos valores; `canonical_match_id` FK única, nullable. | `create_new`: hija única compatible y match nulo. `link_existing`: match único aceptado/compatible y ninguna hija creada. |
| Decisión `canonical_kind` | FKs entre claim, evidencia, scope, resolución, review y CCONF; dominio con nueve valores. | Verificar mismo candidato, claim seleccionada, evento aceptante vigente e igualdad entre valor y resultado tipado; todo-o-nada. |
| Una confirmación activa/candidato | FKs y sucesión tipada; intentos históricos pueden repetirse. | Serializar por candidato; al commit, como máximo una cabeza activa. Solicitud idéntica idempotente; incompatible aborta/reintenta. |
| `link_existing` | FK `canonical_match_id`; `CANDIDATE_CANONICAL_MATCH` con 9 FK destino y XOR. | Mismo candidato y tipo, destino preconfirmado/activo; match con evidencia/revisión propias; no dependencias/ciclos ni target creado por el mismo paquete. Para `WORK_VERSION`, `INTERPRETATION`, `RECORDING` y `MIX_EDITION`, comparar la relación estructural del candidato con la relación vigente del target y exigir coincidencia exacta de destino/modo; revalidar ambas al commit. |
| Grafo de match y confirmación | FKs tipadas a candidato, subtipo y confirmación creadora. | Validar aciclicidad candidato→candidato creador de target bajo serialización de nodos afectados. |
| `CLAIM_SCOPE` | FKs tipadas, unicidad por sujeto, XOR global. | Resolver el tipo de sujeto y comprobar compatibilidad de predicado/valor. |
| Claims y predicados | FK a definición; `PREDICATE_SUBJECT_KIND` permitido. Literal inmutable. | Predicado/valor compatibles; desconocido queda pending; claim aceptada posterior no cubierta invalida la serie hasta resolución nueva. |
| Resolución/proyección | FK serie, items, sucesión; unicidad de serie por scope+predicado; grafo sin ciclos. | Revalidar todas las claims aceptadas/hojas; conflicto o varias hojas no proyectan; ninguna decisión histórica se reactiva. |
| Supersesión de eventos de revisión | `successor_event_id` PK; `predecessor_event_id` `UNIQUE`; FKs compuestas tipadas para el mismo sujeto; XOR de sujeto y `CHECK` anti-autovínculo. | Verificar tipo de apertura/cierre, igualdad exacta del sujeto, que la apertura no esté ya cerrada y que un cierre no pueda usarse para reabrir/cerrar otra vez; serializar por apertura, releer antes de commit, abortar/reintentar cierres concurrentes y rechazar ciclos. |
| Evidencia tipada | Cada evidencia tiene FK a exactamente una fuente tipada y locator. | La cadena llega a captura/versión exacta; evidencia de asociación prueba sus extremos/meaning concretos. |
| Modo de captura | FK a `SOURCE_FILE`, versión directa y extracción con nulidad condicional; `SOURCE_ARTIFACT_VERSION` tiene XOR exacto de archivo/member. | `captured_direct` requiere versión directa solo; `captured_derived` requiere extracción exitosa solo; `pending_incomplete` requiere ambas nulas y puede desconocer el archivo. Verificar coincidencia de archivo/contenedor en la cadena. |
| Estado de observación de asset | `OCCURRENCE_ASSET.asset_observation_state` limitado a `captured`, `binary_unavailable`, `version_unknown`; CHECK condiciona nulo/no-nulo de `media_asset_id`. | Solo estado `captured` con versión/asset exactos puede continuar a `ASSET_ASSOCIATION`; los otros estados quedan preservados y no proyectables. |
| Relaciones estructurales | FKs tipadas a candidato/destino, XOR por clase. | Confirmación selecciona relación aprobada del mismo candidato; destino canonical activo; relación no hereda evidencia. |
| Inmutabilidad de asociaciones | IDs propios, FKs typed, `supersedes_<same_class>_id`, no autovínculo. | Cambiar significado exige nueva fila, propia evidencia/revisión; una cabeza sucesora incompatible como máximo; hermanas independientes no compiten. |
| Proyección en corrección | Eventos append-only en mismo objeto, vínculo de sucesión tipado. | Aplicar máquina de estados §6; suspender, reanudar derivación o cambiar cabeza atómicamente. Cierres concurrentes de challenge serializados. |
| Linaje de candidato | FKs a candidato y operación tipada; hijo de sucesores; sucesión a operaciones de misma clase. | Cardinalidad por kind, conjunto completo, unicidad de cabeza; aciclicidad en grafo de candidatos y de operaciones; ramas concurrentes abortan/reintentan. |
| Orden y secuencias | FKs a contenedor, IDs/ordinales/posiciones propios; no unicidad global por posición literal. | Mantener posiciones fuente y actuación aparte; conservar repeticiones/huecos. |
| Origen de versión y aparición | XOR `SOURCE_ARTIFACT_VERSION.source_file_id`/`archive_member_id`; `capture_mode` con XOR directo/derivado y caso incompleto sin ambos. | Directa corresponde al mismo archivo; derivada a extracción exitosa/miembro/contenedor exactos; run y coherencia de origen se revalidan al commit. |
| Captura y copia inicial | `SOURCE_ARTIFACT_COPY.artifact_version_id` FK; rol acotado y unicidad condicional de `initial_capture`; FK compuesta copia/versión para recuperación. | Los bytes deben leerse/retenerse y la versión+copia inicial confirmar juntas; exactamente una inicial, cero o más adicionales; fallo revierte ambas. |
| Activo binario y mención | `MEDIA_ASSET.artifact_version_id` FK `NOT NULL UNIQUE`; `OCCURRENCE_ASSET.media_asset_id` opcional con estado explícito. | Asset solo después de captura exacta; mención sin bytes conserva observación sin asset ni asociación proyectable. |
| Recuperación | Evento append-only enlaza copia/versión exactas, resultado, lectura completa y digest observado. | Solo lectura completa con digest de referencia existente y coincidente permite `recovery_verified`; ninguna fila implica disponibilidad futura. |
| ZIP y extracción | PK/FKs tipadas; ordinal único por contenedor; FKs compuestas miembro/contenedor y salida/miembro; UNIQUE de salida. | Cada extracción exitosa produce una salida única del miembro y contenedor exactos; salida nula en fallo; revalidar `run_id`, resultado, bytes y formato ZIP. |
| Linaje por línea | FKs compuestas de `CANDIDATE_LINEAGE_REVIEW`, operaciones y sucesión incluyen `lineage_review_id` y `predecessor_candidate_id`. | Revalidar igualdad, compatibilidad, ramas completas y cabeza al commit; proyectar por línea, abortar/reintentar ante concurrencia. |
| No deduplicación | Sin UNIQUE por título/texto/nombre/URL/hash/posición musical. | Coincidencias no infieren identidad ni fusionan; toda equivalencia queda en decisión humana separada. |

**Límite operativo:** el esquema puede enlazar IDs, pero no demuestra por sí solo que un proceso haya leído/retenido los bytes declarados, que un contenedor sea ZIP válido, que una ejecución haya producido exactamente esos bytes o que una copia siga disponible. El proceso de captura debe comprobar esos hechos antes del commit; recuperación posterior debe leer y comparar digest. Estas comprobaciones no se afirman como ejecución ya realizada ni como disponibilidad futura.

**Puerta obligatoria de proyección:** no se proyecta una confirmación, estructura, asociación de asset o linaje sin sus PK/FK/XOR válidos, paquete de revisión correlacionado, destino existente/tipo compatible cuando `link_existing`, igualdad estructural del target en los cuatro tipos aplicables, evento aceptante de la resolución exacta, evidencia propia, versión/captura exacta para todo asset y relectura serializada de las cabezas/ramas inmediatamente antes del commit. Si cualquier condición o dato requerido falta, cambia concurrentemente o es ambiguo, se aborta/reintenta o permanece pendiente; nunca se crea proyección parcial ni se elige por fecha.

## 6. Transiciones, proyección y actualizaciones

### 6.1 Ciclo de una asociación y proyección durante una corrección

Las asociaciones mantienen historia append-only. Ninguna modificación de FK o atributo semántico cambia retroactivamente la evidencia aprobada.

| Situación | Proyección de la asociación anterior | Proyección de sucesoras | Registro/efecto |
|---|---|---|---|
| Propuesta de corrección pendiente, sin cuestionamiento formal de validez | La anterior sigue proyectada mientras su decisión aceptante siga vigente. | Ninguna pendiente se proyecta. | Crear fila sucesora inmutable, evidencia/claim/resolución/revisión propias y FK tipada a la anterior. |
| Cuestionamiento formal abierto | Suspender la anterior inmediatamente, sin revocar aún la decisión original. | Ninguna sucesora pendiente se proyecta. | Evento append-only sobre la misma asociación; challenge identificable y vinculado al evento terminal. |
| Cuestionamiento formal rechazado | Derivar de nuevo la proyección desde la decisión original únicamente si sigue vigente y nunca fue revocada/supersedida. No se “reactiva” el evento. | Las sucesoras rechazadas siguen fuera de proyección; las otras requieren revisión propia. | Registrar cierre/rechazo append-only enlazado a la apertura. |
| Cuestionamiento sostenido, sin sucesora aceptable | La anterior queda fuera de proyección y su decisión se revoca. | Ninguna. | Registrar aceptación del cuestionamiento y revocación; preservar fila, evidencia y eventos históricos. |
| Sucesora aceptada | Retirar la anterior de proyección, supersediendo/revocando su decisión. | Proyectar exclusivamente la sucesora aceptada. | Un único commit lógico registra aceptación, retiro y activación; no hay instante publicado con ambas ni hueco parcial. |
| Sucesora rechazada, sin cuestionamiento formal | La anterior sigue proyectada si conserva decisión vigente. | La rechazada no se proyecta. | El rechazo no altera fila ni decisión previa. |

La apertura y resultado de un cuestionamiento son eventos append-only sobre la misma asociación. La apertura es un `REVIEW_EVENT(event_kind='challenge_open')` con el `claim_scope_id` de esa asociación; su cierre es un evento nuevo `challenge_close_rejected` o `challenge_close_sustained`. `REVIEW_EVENT_SUPERSESSION` conserva los IDs exactos de apertura y cierre. Su PK en `successor_event_id` permite un solo predecesor por evento nuevo; `UNIQUE(predecessor_event_id)` impide que una apertura tenga dos sucesores/cierres. El XOR tipado y las FKs compuestas de ambos extremos obligan a compartir el mismo `claim_scope_id`/objeto revisado. La transacción comprueba además la clase de ambos eventos, que no haya cierre previo, que el evento de cierre no se use como una nueva apertura ni como predecesor de otra decisión, y que no se forme un ciclo. Cierres concurrentes se serializan por el ID de apertura y vuelven a leer su estado: uno confirma y el otro aborta/reintenta; la unicidad es la barrera estructural final.

Una apertura sin sucesor sigue abierta; una apertura con su único cierre tiene ese cierre como cabeza terminal del caso. Un cierre no se actualiza, borra, vuelve a cerrar ni reabre. Una controversia posterior, si se plantea, requiere otro evento de apertura y no cambia el historial ni la cabeza del caso ya cerrado.

La proyección no depende del tiempo. Se deriva del estado de decisiones aceptadas, revocaciones, sucesión y cuestionamientos abiertos. Si la decisión original fue revocada o supersedida por una decisión distinta, el rechazo de un cuestionamiento posterior no la restaura. Una nueva publicación requiere una decisión nueva y vigente.

### 6.2 Alternativas, concurrencia y relaciones hermanas

- Sucesoras incompatibles pendientes para la misma afirmación constituyen conflicto; ninguna de ellas se proyecta.
- Sin cuestionamiento formal, la asociación anterior conserva proyección mientras siga aceptada/vigente.
- Con cuestionamiento formal, la asociación anterior se suspende mientras se resuelve; no se revoca prematuramente.
- Al aceptar una sucesora, validación transaccional serializada por ID de antecedente revalida conjunto de alternativas/cabeza. Solo una alternativa puede convertirse en cabeza.
- Si otra aceptación incompatible comprometió antes, la transacción concurrente aborta/reintenta; no elige por timestamp ni deja dos cabezas.
- Las asociaciones hermanas expresan hechos independientes y tienen IDs, scopes, evidencias y revisiones propios. Aceptar o cuestionar una hermana no suspende a las demás.
- Una división de una afirmación atómica no se representa como varias sucesoras aceptadas salvo operación de división explícita, que este modelo no define para las 16 asociaciones.
- El mismo contrato de corrección/proyección rige `CANDIDATE_CANONICAL_MATCH`. Si se retira un match, la confirmación `link_existing` que depende de él sale coordinadamente de proyección. No se transfiere evidencia a un match sucesor.

### 6.3 Confirmaciones y resolución canónica

Una confirmación válida se deriva de las revisiones vigentes de identidad y tipo, el destino tipado según modo y los vínculos estructurales requeridos. La actividad no es una columna mutable:

1. Candidato sin paquete completo: pendiente, sin subtipo activo.
2. Solicitud de confirmación completa: valida bajo bloqueo/serialización por candidato; crea subtipo o utiliza match preexistente, según modo.
3. Reintento idéntico: devuelve confirmación activa existente, sin filas de confirmación/subtipo duplicadas.
4. Solicitud incompatible: conflicto; no crear segunda confirmación activa.
5. Corrección: intento sucesor, nuevas decisiones necesarias, retiro del anterior y activación del nuevo en una única transición; los IDs e historia previos permanecen.
6. Revocación sin reemplazo aceptable: no hay proyección activa; se conserva el historial append-only.

Los claims/resoluciones se proyectan solo si existe exactamente una resolución aceptada vigente para la serie y todas las claims aceptadas relevantes están cubiertas. Si una nueva claim queda fuera de resolución, se suspende la proyección del valor afectado hasta una resolución nueva. Rechazar una resolución o revocar una decisión no reabre una resolución ancestro.

### 6.4 Cambios permitidos y preservación

1. Reextraer genera otra ejecución/aparición; no sustituye la captura anterior.
2. Corregir una claim genera otra claim/evidencia, no reescribe literal previo.
3. Corregir asociación genera fila sucesora y decisión propia; conservar previa aun al retirar proyección.
4. Corregir candidato crea un candidato nuevo y operación de linaje; no transfiere claims/evidencias/aprobaciones.
5. Una copia perdida genera evento de disponibilidad; no elimina hash, metadata, captura ni histórico.
6. No hay borrado en cascada desde identidades a fuentes, apariciones, citas, eventos, recursos, staging o asociaciones históricas.
7. La misma aparición puede ser citada por hipótesis distintas con nuevas filas de evidencia; nunca se copia la aprobación.

## 7. Linaje entre candidatos

### 7.1 Entidades y cardinalidades

| Entidad | Claves y contenido | Cardinalidad |
|---|---|---|
| `CANDIDATE_LINEAGE_REVIEW` | `lineage_review_id` PK; `predecessor_candidate_id` FK `UNIQUE`. | Identidad estable de una línea de revisión para exactamente un predecesor; no representa por sí sola una aceptación ni una cabeza. |
| `CANDIDATE_LINEAGE` | `candidate_lineage_id` PK; `lineage_review_id`, `predecessor_candidate_id`, `relation_kind` (`correction`, `replacement`, `division`); motivo/creación inmutables; scope/evidencia/revisión propios; `UNIQUE(candidate_lineage_id, lineage_review_id, predecessor_candidate_id)`. | Cada operación pertenece por FK compuesta a la línea del mismo predecesor. Una línea contiene 0..N operaciones históricas/propuestas. |
| `CANDIDATE_LINEAGE_SUCCESSOR` | `lineage_successor_id` PK; `candidate_lineage_id` FK; `successor_candidate_id` FK; `UNIQUE(candidate_lineage_id, successor_candidate_id)`. | Cada operación contiene uno o más candidatos sucesores propuestos. No se impone unicidad global al candidato sucesor: el mismo ID puede aparecer en líneas distintas. |
| `CANDIDATE_LINEAGE_SUCCESSION` | PK `(successor_lineage_id, predecessor_lineage_id)`; `lineage_review_id`, `predecessor_candidate_id`; FKs compuestas a ambas operaciones por `(candidate_lineage_id, lineage_review_id, predecessor_candidate_id)`. | Las operaciones enlazadas pertenecen estructuralmente a la misma línea y predecesor; solo se enlazan ramas incompatibles que la nueva decisión pretende retirar. |

Una fila de `CANDIDATE_LINEAGE` representa una propuesta con al menos un sucesor; si no se conoce ningún sucesor, se conserva la observación como pendiente fuera de esta relación y no se inventa una fila vacía. El scope/review puede faltar mientras la operación sea un borrador incompleto, pero aceptar/proyectar una operación exige scope, evidencia y decisión aceptante propios. La opcionalidad Mermaid refleja borradores; las cardinalidades de cada operación aceptada se fijan en §7.2.

`REVIEW_EVENT_SUPERSESSION` permanece limitado a eventos del mismo objeto. No enlaza filas distintas de `CANDIDATE_LINEAGE`; para eso existe `CANDIDATE_LINEAGE_SUCCESSION`.

Las FKs compuestas previenen la sucesión cruzada entre predecesores/líneas; no prueban que ambas operaciones sean ramas incompatibles ni que la nueva operación cubra todas las ramas vigentes. Antes del commit, la transacción serializa por `lineage_review_id`, compara igualdad exacta de `predecessor_candidate_id` y `lineage_review_id`, revalida compatibilidad, estado vigente y conjunto completo de ramas, y aborta/reintenta si cambia la lectura.

### 7.2 Tipos, vigencia y concurrencia

| Tipo | Cardinalidad por operación | Efecto/vigencia |
|---|---|---|
| `correction` | Un predecesor y exactamente un sucesor distinto. | Una cabeza aceptada por línea/predecesor. Corrección posterior enlaza operación precedente y supersede su vigencia, sin borrar historia. Dos sucesores incompatibles no coexisten activos. |
| `replacement` | Un predecesor y exactamente un sucesor distinto. | Continuidad del flujo de revisión, no equivalencia musical. No invalida ni copia claims musicales del anterior. |
| `division` | Un predecesor y dos o más sucesores distintos, agrupados en una única operación. | El conjunto se revisa completo; cada sucesor requiere evidencia/identidad propias. No se modela como varias correcciones uno-a-uno. |

Puede haber propuestas pendientes simultáneas. Mientras haya alternativas incompatibles no se acepta ni proyecta sucesión autoritativa. La operación que resuelve ramas debe referenciar todas las hojas incompatibles conocidas; si aparece una rama durante aceptación, abortar/reintentar y revisar conjunto actualizado.

Ambos grafos son acíclicos:

1. Grafo de candidatos enlazados por operaciones aceptadas: no autovínculo ni ciclos.
2. Grafo `CANDIDATE_LINEAGE_SUCCESSION`: no autovínculo ni ciclos.

Para una línea/predecesor, la cabeza aceptada vigente es única; cero cabezas significa sin decisión vigente y varias incompatibles son conflicto sin cabeza proyectable. Serializar por `lineage_review_id` (único para el predecesor), validar todo el conjunto antes del commit y revalidarlo inmediatamente antes de aceptar. Las dos operaciones enlazadas deben compartir el mismo predecesor y línea tanto por FKs compuestas como por validación transaccional. No hay fusión/equivalencia ni transferencia de datos.

#### Candidato sucesor compartido por líneas

El mismo `successor_candidate_id` puede figurar como sucesor en operaciones de dos predecesores distintos, pero cada operación pertenece a su propio `lineage_review_id` y cuenta con evidencia/revisión independientes. No hay unicidad global de sucesor, unión de predecesores ni interpretación como convergencia, merge o equivalencia. La vigencia y la proyección se calculan y exponen por línea, conservando ambas identidades de operación y sus predecesores. Una consulta global puede listar las relaciones, pero no colapsarlas en una cabeza común ni crear identidad canónica por inferencia. Una propuesta multi-predecesor o ambigua queda pendiente y fuera de proyección; no se transforma en varias relaciones aceptadas automáticamente.

## 8. Ejemplos reales contrastados

Los casos siguientes conservan IDs, literales, posiciones y diferencias observados en las auditorías. No prueban identidad musical.

| IDs fuente y evidencia contrastada | Representación/preservación en v7 | Decisión humana pendiente |
|---|---|---|
| `CUMBIA ARGENTINA.html::027`, `GUITARRA.html::008`, `INGLES.html::034`: tres bloques de 113 caracteres con el crédito compuesto “La Konga, Nahuel Pennisi - UNIVERSO PARALELO (Video Oficial)” y `https://www.youtube.com/watch?v=T6Es4yNHEIM`. | Tres apariciones/links, observaciones y partes fuente separadas; no se infiere cantidad de artistas ni roles. | Si las partes corresponden a uno o más artistas, su rol y relación con obra/grabación. |
| `ANGORA.html::004` y `RUSKAYA_.html::003`: mismo encabezado, cuerpos diferentes de 426 y 630 caracteres. | Capturas/transcripciones distintas pueden vincularse a una misma versión mediante decisiones independientes sin colapsar textos. | Si comparten obra/versión o son diferencias musicales; no resolver por encabezado/acorde. |
| `ECLIPSE.html::004`, `nueva tanda.html::004`, `TANDA 5.html::004`: tres cuerpos idénticos de 906 caracteres; candidato “Eclipse - Mix Villeras 1”. | Tres apariciones/posiciones mantienen sus IDs; no se deduplica. Mix, edición y componentes permanecen pendientes hasta revisión. | Si corresponden a un mix/edición común y cuál es su secuencia de componentes. |
| `TANDA 1.html::001` y `TANDA 1.html::004`: bloques de 65 y 390 caracteres, posiciones fuente 1 y 4. | Staging mantiene contenedor, orden fuente y posiciones; el orden de actuación es aparte. | Si es tanda/repertorio y si orden de fuente equivale a interpretación. |
| `ADA.html::002`: cuerpo de 487 caracteres que contiene literalmente `TECLADO` y `FUGA`. | Observación íntegra; posibles claims quedan separados y revisables. | Clasificación musical/asociación, sin inferir tonalidad o arreglo. |
| `CUMBIA ARGENTINA.html::009`: contiene `https://www.youtube.com/watch?v=UgSTcutO7dg` y `https://ºwww.youtube.com/watch?v=UgSTcutO7dg`; la auditoría registra que la variante `º` no coincide con XLSX. | Ambas URLs literales y su posición se preservan; no se normaliza ni se asocia automáticamente. | Si la variante es error, enlace distinto o discrepancia de fuente; requiere cotejo humano del original. |

La auditoría reporta que los HTML/ZIP/JPG históricos no estuvieron disponibles para cotejo físico/visual. El modelo no afirma que esos originales se hayan archivado o recuperado. Las identidades, autorías, roles, versiones, enlaces y relaciones de los ejemplos permanecen abiertas.

## 9. Correcciones del plan v6 y hallazgos heredados

| Corrección/hallazgo | Implementación conceptual en v7 | Evidencia verificable |
|---|---|---|
| C-01 / F-01 | `create_new` y `link_existing` son excluyentes; el target se referencia por su PK tipada real, debe existir/estar activo y tener el mismo tipo aprobado. | §§3, 4.2, 4.5, 5; P-01–P-03, P-26–P-27, P-23. |
| C-02 | Para `WORK_VERSION`, `INTERPRETATION`, `RECORDING` y `MIX_EDITION`, la relación estructural propuesta por el candidato debe coincidir con la estructura vigente del target; cambios concurrentes abortan/reintentan. | §§4.2, 4.4, 5; P-28–P-31. |
| C-03 / F-02 | `MEDIA_ASSET` corresponde a 0..1 versión exacta; cada versión tiene 0..1 asset. Se elimina toda arista directa `SOURCE_FILE`–asset. | §§3, 4.1, 5; P-32, P-34–P-35. |
| C-04 / F-03 / B-01 / M-01 / M-02 | Captura atómica de versión + `initial_capture`; cadena de bytes ZIP/miembro/extracción/versión/salida/aparición; XOR de origen; copia y recuperación diferenciadas; FKs compuestas, límites estructurales/transaccionales explícitos. | §§3, 4.1, 5; P-12, P-21–P-22, P-33–P-37, P-42–P-46, P-48–P-51, P-58–P-61. |
| C-05 / OBS-01 | Cada evento aceptante corresponde a la resolución exacta y selecciona la claim exacta del mismo scope/serie/candidato. | §§4.2, 5; P-40–P-41. |
| C-06 / F-04 / B-02 / H-01 | Operaciones de linaje fijan línea y predecesor; cardinalidades por tipo, proyección por línea, sucesor compartido sin convergencia, serialización, relectura y ciclo prohibido. | §§3, 4.8, 5, 7; P-07–P-10, P-20, P-38–P-39, P-47, P-52–P-57. |

## 10. Matriz de los 35 requisitos de aceptación

| ID | Requisito verificable |
|---|---|
| R-01 | Los nueve subtipos declaran PK propia tipada y FK `created_by_confirmation_id` obligatoria/única. |
| R-02 | Toda FK entrante a subtipo refiere a su PK tipada; no hay alias implícito a `confirmation_id`. |
| R-03 | Diagrama, definiciones, claves, FKs, scopes y cardinalidades coinciden; cada arista tiene extremo y clave definidos. |
| R-04 | `canonical_kind` es decisión auditable del candidato con predicado/valores permitidos, evidencia, claim, resolución y evento aceptante. |
| R-05 | Tipo canónico no se deduce de `candidate_kind`, nombre, texto, crédito ni algoritmo; decisión revisada lo determina. |
| R-06 | Paquete atómico correlaciona candidato, evidencias, claims, resoluciones, eventos y relaciones; `create_new` crea un subtipo; `link_existing` referencia match a existente sin crear hija. |
| R-07 | Se enumeran las 16 clases originales con significado, claves, cardinalidad e inmutabilidad; `CANDIDATE_CANONICAL_MATCH` es relación adicional explícita. |
| R-08 | Ninguna asociación se proyecta sin scope, evidencia, `relation_exists` aceptado, resolución vigente, destino válido y revisión propia. |
| R-09 | Ninguna FK/atributo semántico cambia tras creación; estados pendiente/aceptada y la regla de proyección ante propuesta/challenge están definidos. |
| R-10 | Sucesora tiene fila/evidencia/decisiones propias; la anterior conserva historia; rechazo restaura proyección solo si decisión original sigue vigente; aceptación cambia proyección atómicamente; revocada nunca se reactiva. |
| R-11 | `correction`, `replacement`, `division` tienen cardinalidades/semánticas distintas; división agrupa ≥2 sucesores. |
| R-12 | Sucesión de linaje usa FKs tipadas a operaciones; no usa `REVIEW_EVENT_SUPERSESSION` para objetos distintos; ambos grafos sin ciclos. |
| R-13 | Claims/resoluciones append-only; sin proyección de claims no cubiertas, revocadas, incompatibles o ramas no resueltas; prohibido `max(timestamp)`. |
| R-14 | `SOURCE_ARTIFACT_VERSION` solo identifica bytes exactos efectivamente capturados, con origen tipado, tamaño y digest cuando exista; metadata/hash sin bytes no crea versión/asset. |
| R-15 | Hash reportado, copia inicial/adicional y recuperación posterior verificada son hechos distintos; `recovery_verified` exige lectura completa y digest coincidente/no ausente y no promete futuro. |
| R-16 | Staging incompleto, orden fuente, transcripciones distintas, relaciones musicales, créditos y decisiones históricas se conservan; sin deduplicación automática. |
| R-17 | P-01–P-25 tienen resultado esperado inequívoco y regla/entidades asociadas. |
| R-18 | Los ejemplos reales conservan IDs, literales, longitudes/posiciones reportadas y diferencias; ninguna ambigüedad se resuelve automáticamente. |
| R-19 | Mermaid se revisa manualmente contra entidades, claves y cardinalidades; restricciones globales tienen mecanismo obligatorio. |
| R-20 | La v7 declara límites documentales y queda para aceptación independiente; no se autodeclara aprobada. |
| R-21 | Candidato puede tener intentos históricos, como máximo una confirmación activa; idénticas idempotentes, incompatibles a corrección; carreras serializadas. |
| R-22 | Confirmación tiene resultado XOR `create_new` o `link_existing`; varios candidatos pueden referir al mismo subtipo con evidencia/revisión propias y sin ciclos. |
| R-23 | Corrección conserva intento/subtipo/decisiones antiguos; identidad distinta usa candidato sucesor con evidencia propia. |
| R-24 | Las 16 clases tienen sucesión, unidad semántica y hermanas compatibles definidos; alternativas incompatibles no quedan activas por carrera. |
| R-25 | Con varias alternativas: ninguna sucesora pendiente se proyecta; anterior proyectada sin challenge, suspendida con challenge; rechazo deriva proyección solo si decisión original vigente; challenge sostenido sin sucesora deja cero proyección; aceptación cambia atómicamente. |
| R-26 | Linaje deriva vigencia de revisión/sucesión; operación posterior referencia todas ramas incompatibles; rama concurrente obliga revalidar. |
| R-27 | Cardinalidades y aciclicidad diferenciadas para correction/replacement/division; sin merge/equivalencia automática. |
| R-28 | ZIP completo preservado como contenedor binario; cada miembro tiene versión, ruta/ordinal literal, contenedor exacto y vínculo a bytes/extracción/captura. |
| R-29 | Hash/copia/recuperación se distinguen; dos copias independientes es política pendiente, no garantía. |
| R-30 | P-13–P-25 prueban reintentos, concurrencia, corrección, matches, asociaciones, linaje, ciclos y ZIP/copias. |
| R-31 | Cada versión confirmada tiene exactamente una copia inicial creada en la misma transacción; no quedan versiones sin captura ni copias huérfanas/parciales. |
| R-32 | Sucesor compartido se representa/proyecta por línea, sin fusión, equivalencia o identidad nueva inferida; el caso multi-predecesor ambiguo queda pendiente. |
| R-33 | Aceptaciones concurrentes de linaje se serializan por línea/predecesor, releen cabeza/ramas y validan cardinalidad de `correction`, `replacement` y `division`. |
| R-34 | `recovery_verified` requiere lectura completa y digest coincidente; ausencia/discordancia/lectura fallida o incompleta no lo permite. |
| R-35 | FKs compuestas ligan exactamente ZIP, miembro, extracción y salida; `run_id`, resultado y bytes producidos se revalidan transaccionalmente. |

## 11. Pruebas adversariales P-01–P-61

Las precondiciones, operaciones y garantías completas de P-26–P-61 son las del plan v6 §§8–9; esta matriz vincula cada caso al contrato conceptual del modelo. P-01–P-25 se conservan íntegramente como regresiones del plan v5.

| ID | Intento | Resultado exigido | Regla/mecanismo | Entidades |
|---|---|---|---|---|
| P-01 | FK apunta a `artist_id`/`work_id` inexistente o a alias implícito. | Rechazar FK. | PK tipadas explícitas y FKs reales. | Nueve subtipos y todas sus asociaciones. |
| P-02 | `approved_kind=work`, pero `canonical_kind` aceptado selecciona `artist`. | Rechazar paquete completo. | Igualdad transaccional entre claim tipo, resultado y subtipo/match. | Claims, resolution, review, CCONF, match. |
| P-03 | Confirmación sin decisión revisada de `canonical_kind`, aunque `candidate_kind` exista. | No confirmar; mantener pendiente. | Claim con evidencia, resolución y evento aceptante obligatorios; tipo provisional no prueba. | Candidate, claim, resolution, review, CCONF. |
| P-04 | Cambiar FK de destino de asociación aceptada in-place. | Rechazar cambio. | Inmutabilidad semántica; corregir con fila sucesora y decisión propia. | Las 16 asociaciones y match. |
| P-05 | Asociación nueva reutiliza aprobación/evidencia de otra como si demostrara nuevo destino. | Rechazar proyección sucesora. | Scope/evidencia/review independientes; misma aparición solo mediante cita CLAIM_EVIDENCE nueva. | ClaimEvidence, asociaciones y eventos. |
| P-06 | Superseder asociación anterior pero dejarla proyectada junto a sucesora aceptada. | Rechazar estado doble. | Retiro y activación de sucesora en una transición lógica. | Asociación, sucesión, revisión, resolución y proyección. |
| P-07 | Dos `correction` incompatibles del mismo candidato/predecesor quedan ambas vigentes. | Conflicto sin cabeza única. | Serializar operaciones; successor operation enlaza todas ramas incompatibles. | `CANDIDATE_LINEAGE`, successor set/succession, review. |
| P-08 | División legítima de candidato en varios sucesores. | Permitir solo operación `division` aceptada con ≥2 sucesores. | Cardinalidad explícita, conjunto revisado completo, evidencia propia por sucesor. | Linaje, sucesores, candidatos, evidencias. |
| P-09 | Crear ciclo/autovínculo en grafo de candidatos o de operaciones. | Rechazar. | Validar aciclicidad de ambos grafos transaccionalmente. | CANDIDATE_LINEAGE y SUCCESSION. |
| P-10 | Candidato sucesor hereda claims, evidencias, review, resolution o confirmación. | Rechazar transferencia; conservar datos previos. | Linaje no transfiere información; cada candidato inicia evidencia/decisiones propias. | Candidate, claims, confirmation, lineage. |
| P-11 | Concurrencia intenta reactivar una resolución histórica revocada/supersedida. | Rechazar reactivación; sin proyección o conflicto hasta decisión nueva. | Append-only; resolución nueva con nuevo ID, nunca “last wins”. | Series, resolutions, supersession, review. |
| P-12 | Desaparece binario; sobreviven hash, referencia y captura textual. | Captura consultable, binario no recuperable sin copia verificada. | Hash no es disponibilidad; recuperar/leer/verificar para `recoverable`. | Source artifact, copies, occurrence. |
| P-13 | Dos procesos solicitan confirmación idéntica simultáneamente. | Una confirmación activa; la segunda llamada es idempotente. | Serializar por candidato, retornar mismo `confirmation_id`, sin hija duplicada. | Candidate, CCONF, subtype/match. |
| P-14 | Dos procesos confirman un candidato con tipo/destino incompatible. | Como máximo una cabeza activa; otra aborta/reintenta/corrige. | Revalidar bajo serialización por candidato. | CCONF, canonical_kind, target. |
| P-15 | Tipo/subtipo activo equivocado se edita en lugar. | Rechazar; nuevo intento enlazado; anterior histórico/inactivo. | Corrección append-only y transición atómica. | CCONF_SUCCESSION, subtype, claims/reviews. |
| P-16 | Dos candidatos diferentes corresponden a un subtipo existente y ambos enlazan allí. | Permitir matches/confirmaciones independientes al mismo target. | FKs tipadas, evidence/review propios, sin unique global del target ni similitud automática. | Candidates, matches, CCONF, subtype. |
| P-17 | Dos sucesoras incompatibles para asociación aceptada. | Ninguna pendiente se proyecta; anterior sigue proyectada sin challenge, se suspende con challenge. | Rechazo de successor sin challenge mantiene previa; challenge rechazado deriva previa solo si sigue vigente; challenge sostenido sin successor revoca previa y deja cero proyección; aceptar una successora retira previa/activa una sola atómicamente. | Asociación, FK succession, review y `relation_exists`. |
| P-18 | Registrar relaciones hermanas compatibles como sucesoras por compartir contenedor/fuente. | Mantenerlas como filas hermanas separadas; no bloquearse mutuamente. | Cardinalidad específica, identidad de afirmación, evidence/review propios; no fan-out. | `REPERTOIRE_SET_ASSOCIATION`, `MIX_COMPONENT`, entries, otras. |
| P-19 | Dos procesos aceptan sucesoras incompatibles simultáneamente. | Solo una aceptación activa; otra aborta/reintenta; proyección previa según challenge/decisión vigente. | Serialización por antecedente; releer cabeza, propuestas y challenge antes de commit; no revivir decisión revocada. | Asociaciones, successors, resolutions, review events. |
| P-20 | Nueva rama de linaje aparece mientras se acepta corrección que no la incluye. | Abortar/reintentar; revisar conjunto completo. | Serializar por predecesor y comparar todas las ramas antes de commit. | Operación de linaje y succession. |
| P-21 | Extraer HTML/JPG de ZIP y conservar solo hash de miembro, sin vínculo a ZIP/ruta. | Prueba falla; cadena de captura incompleta. | Conservar ZIP, miembro literal, bytes propios, extracción y aparición relacionados. | Artifact version, member, extraction, occurrence. |
| P-22 | Digest conocido y copia declarada, sin recuperar/leer; no hay dos copias propuestas. | No declarar recuperación verificada ni cumplimiento de política de dos copias. | Distinguir hash/copy/recovery; dos copias siguen política propuesta. | Artifact copies y recovery events. |
| P-23 | Dos confirmaciones `link_existing` se apuntan a subtipos todavía no confirmados. | Rechazar o esperar; no permitir dependencia circular. | Target debe estar previamente confirmado y activo, independiente del paquete actual. | CCONF, match, subtype, review. |
| P-24 | Dos matches incompatibles activos para mismo candidato intentan sustentar confirmación. | Conflicto; ninguna alternativa pendiente proyecta; match previo según challenge y vigencia. | Sucesión/inmutabilidad, serialización por candidato; challenge rechazado solo deriva previo si vigente; aceptar sucesora cambia proyección coordinadamente. | Match, CCONF, scope, resolution, review. |
| P-25 | Dos candidatos ya confirmados intentan enlazarse mutuamente como targets. | Rechazar operación que completa el ciclo. | Verificación de grafo candidato→candidato creador y serialización de nodos afectados. | CCONF creadoras, match, candidates, subtypes. |

### 11.1 Pruebas añadidas por el plan de correcciones v6

| ID | Escenario que debe probarse | Resultado obligatorio | Regla/entidades |
|---|---|---|---|
| P-26 | Se mezclan los resultados de `create_new` y `link_existing`. | Rechazar todo resultado que no cumpla el XOR hija/match. | Confirmación y nueve subtipos. |
| P-27 | Target inexistente, inactivo, tipo incorrecto o FK que no es PK tipada real. | Rechazar; no reinterpretar ni crear implícitamente el target. | Match y `CATALOG_CONFIRMATION`. |
| P-28 | `WORK_VERSION` candidato y target tienen distinto `work_id`. | Bloquear enlace y proyección. | `WORK_VERSION_WORK`, versión canónica y match. |
| P-29 | `INTERPRETATION` candidato/target difieren en modo o PK de versión/edición base. | Bloquear enlace; queda para decisión/revisión. | `INTERPRETATION_BASIS`. |
| P-30 | `RECORDING` difiere de interpretación o `MIX_EDITION` de mix del target. | Bloquear enlace sin editar el target. | `RECORDING_CAPTURE`, `MIX_EDITION_MEMBERSHIP`. |
| P-31 | Target sin estructura vigente única, cuestionado o cambiado durante el enlace. | No aceptar/proyectar; abortar y releer. | Confirmación, estructura, estados y serialización. |
| P-32 | Un archivo tiene varias versiones o un ZIP varios miembros gráficos. | 0..1 asset por versión; múltiples versiones pueden conservar assets distintos. | `SOURCE_ARTIFACT_VERSION`, `MEDIA_ASSET`. |
| P-33 | Asset creado con solo ruta/nombre/hash o con versión distinta. | Rechazar asset/asociación; conservar observación pendiente. | Asset→versión exacta. |
| P-34 | Misma ruta lógica contiene bytes distintos. | Conservar versiones/assets independientes, sin sobrescritura/deduplicación. | Archivo, versión, asset. |
| P-35 | ZIP tiene rutas repetidas o JPG distintos. | Preservar entradas por ordinal y contenedor; no deduplicar. | Miembro, extracción, versión, asset. |
| P-36 | Salida/extracción/aparición cruza miembro, ZIP o ejecución. | Rechazar cadena incoherente; no proyectar. | FKs compuestas y validación transaccional. |
| P-37 | Recurso observado sin bytes/hash verificables. | Guardar observación `binary_unavailable`/`version_unknown`; no crear asset. | `OCCURRENCE_ASSET`. |
| P-38 | Sucesión entre operaciones con predecesores distintos. | Rechazar aunque las FKs simples sean válidas. | Claves compuestas de linaje. |
| P-39 | Aparece rama incompatible concurrente que no se incluyó. | Abortar/reintentar y revisar el conjunto completo. | Serialización por línea. |
| P-40 | Evento acepta R2, pero la confirmación referencia R1 del mismo candidato. | Rechazar. | Evento–resolución exactos. |
| P-41 | Evento/resolución no selecciona claim exacta o su scope es de otro sujeto. | Rechazar confirmación completa. | Claim, resolution item, scope y evento. |
| P-42 | Dos extracciones usan la misma versión de salida, o éxito no tiene salida. | Rechazar segunda relación/salida nula de éxito. | `UNIQUE` output y CHECK de resultado. |
| P-43 | La extracción usa miembro/contenedor distinto de la versión de salida o da salida tras fallo. | Rechazar; error/inconcluso no genera versión válida. | FKs compuestas y transacción. |
| P-44 | Dos entradas tienen misma ruta y ordinales distintos; o duplican ordinal en mismo ZIP. | Permitir ruta repetida; rechazar ordinal duplicado en un contenedor. | Clave `(container_artifact_version_id, member_ordinal)`. |
| P-45 | Aparición declara origen directo y extracción simultáneamente. | Rechazar XOR; modos pendientes/capturados respetan nulidad definida. | `SOURCE_OCCURRENCE`. |
| P-46 | Hash/nombre/ruta sin bytes capturados intenta crear versión o asset binario. | Rechazar; mantener metadata/observación. | Captura y asset exacto. |
| P-47 | Operaciones comparten predecesor pero no `lineage_review_id`. | Rechazar por FK compuesta y transacción. | Operación de linaje/sucesión. |
| P-48 | Copia declarada sin lectura efectiva intenta `recovery_verified`. | Rechazar; estado sigue declarado/no recuperado. | Copia y evento de recuperación. |
| P-49 | Captura efectiva crea versión y una copia `initial_capture` en el mismo commit. | Ambas confirman juntas; no hay recuperación implícita. | `SOURCE_ARTIFACT_VERSION`, `SOURCE_ARTIFACT_COPY`. |
| P-50 | Versión nueva sin bytes/copia inicial, incluso con `additional`. | Revertir toda la operación. | Puerta transaccional de captura. |
| P-51 | Copia apunta a versión inexistente; o nueva versión solo tiene `additional`. | FK rechaza huérfana; commit sin inicial se aborta. | FK y unicidad condicional de inicial. |
| P-52 | Dos líneas con predecesores distintos comparten sucesor; se intenta también decisión multi-predecesor. | Permitir relaciones independientes revisadas/proyectadas por línea; propuesta combinada queda pendiente. | `CANDIDATE_LINEAGE_REVIEW`, sucesores y proyección. |
| P-53 | Dos ramas incompatibles aceptan simultáneamente desde la misma lectura. | Solo una confirma; la otra aborta y relee. | Concurrencia de linaje. |
| P-54 | Dos procesos aceptan sucesores distintos desde la misma cabeza observada. | Uno confirma; el otro aborta/reintenta contra la cabeza nueva. | Cabeza única y relectura. |
| P-55 | `correction` propone más de un sucesor. | Rechazar; exactamente uno. | Cardinalidad por `relation_kind`. |
| P-56 | `replacement` propone más de un sucesor. | Rechazar; exactamente uno, no reinterpretar como división. | Cardinalidad por `relation_kind`. |
| P-57 | `division` propone cero o un sucesor. | Rechazar; requiere al menos dos dentro de una operación revisada. | Cardinalidad por `relation_kind`. |
| P-58 | Bytes recuperados dan digest distinto al de referencia. | Evento fallido/inconcluso, no `recovery_verified`. | Digest de versión y evento. |
| P-59 | No existe digest de referencia al intentar marcar recuperación verificada. | Rechazar ese estado. | `ARTIFACT_RECOVERY_EVENT`. |
| P-60 | Lectura falla o es incompleta, aun con hash conocido. | No `recovery_verified`; guardar solo resultado fallido/no verificable. | Lectura completa y comparación. |
| P-61 | Se intenta usar no-ZIP con extensión `.zip`, cruzar miembro/contenedor/salida o reutilizar output/run. | Rechazar formato/conjuntos cruzados; UNIQUE impide output repetido; `run_id`/bytes se validan transaccionalmente. | Cadena ZIP y claves compuestas. |

## 12. Decisiones humanas abiertas

La v7 fija integridad y transición; no toma decisiones musicales ni políticas que el plan reserva a personas. Continúan abiertas:

- Criterios de suficiencia de evidencia para identidad, tipo, relaciones, créditos y archivos.
- Quién puede abrir un cuestionamiento formal de asociación, quién decide el resultado y cómo se autoriza una revocación; la máquina de proyección de §6 no queda abierta.
- Cuándo un caso real es corrección, relación hermana o segmentación/división no contemplada para una asociación.
- Qué evidencia y revisión bastan para `link_existing`; cómo resolver candidatos que podrían ser una misma entidad sin fusión automática.
- Qué decisión humana tomar si la estructura de un candidato difiere de la estructura vigente del target: corregir el target, rechazar el match o mantener el candidato pendiente. El modelo solo bloquea la reconciliación automática.
- Qué diferencia práctica una `correction` de un `replacement`; quién resuelve ramas de linaje, siempre sin prioridad temporal.
- Si dos relaciones con el mismo candidato sucesor describen líneas independientes o una propuesta multi-predecesor ambigua. Las primeras requieren revisiones independientes; la segunda permanece pendiente y no se proyecta.
- Si se habilitará anidamiento de mixes y bajo qué prevención de ciclos.
- Retención, proveedores/ubicación, permisos, responsables, cantidad y dominios de copias, cadencia de recuperación y tratamiento de fuentes no disponibles.
- Algoritmos/versiones de hash y política de rotación.
- Recuperación de ZIPs históricos, metadatos de directorio y miembros que ya no están disponibles.
- Vocabulario futuro de predicados musicales; predicados desconocidos siguen pendientes.

## 13. Validación documental y limitaciones

Se preparó el documento para contrastar el diagrama Mermaid con las tablas/definiciones, las nueve PK tipadas y sus FKs entrantes, las 16 clases originales y `CANDIDATE_CANONICAL_MATCH`, cardinalidades de sucesión, los dos grafos de linaje y el grafo candidato→creador, los estados de proyección, cadena ZIP→miembro→bytes→extracción→aparición, 61 pruebas, 35 requisitos y ejemplos reales de las auditorías. La verificación independiente se informa en [aceptacion-modelo-datos-v7.md](./aceptacion-modelo-datos-v7.md), no se sustituye por esta declaración.

La revisión es conceptual/documental. No se ejecutó una base real ni se verificaron restricciones en runtime; no se cotejaron binarios históricos, XLSX ni los HTML/ZIP/JPG físicos ausentes. El renderizado o sintaxis Mermaid no se toma como prueba de consistencia. Las reglas transaccionales deberán probarse en una implementación futura; este documento no afirma que ya se ejecutaron.

La v7 no se autodeclara aprobada. No se generaron SQL, código ni migraciones, y no se modificaron fuentes, aplicación ni datos.
