# MAMBA — Etapa B.2: resolución técnica de brechas

## 1. Alcance y metodología

Esta nota analiza las brechas de `REVIEW_EVENT` identificadas por la auditoría comparativa B.1 y propone opciones para una futura corrección documental. No modifica ni aprueba v7, no elige decisiones humanas, no define DDL y no acredita una implementación.

Fuentes principales:

- `modelo-datos-v7.md`, especialmente §§4.3, 4.8, 6.1–6.2, 10 y 12 (referencias de línea en esta nota corresponden al archivo examinado).
- `/tmp/mamba-doc-recovery-em3bl5ob/auditoria-comparativa-etapa-b1.md`, §§4–5, 7–9.
- Para distinguir el antecedente histórico de v7: `/tmp/mamba-doc-recovery-em3bl5ob/modelo-datos-v5.md`, §4.9, L356–361.

Se separan hechos actuales, inferencias de lectura, alternativas de diseño y recomendación técnica. No se asigna a un campo un dominio o una regla de transición que el documento no haya definido.

## 2. Reglas actuales verificadas en v7

### 2.1 `REVIEW_EVENT` y su sucesión

En v7 §4.3, L435–480:

- `REVIEW_EVENT` tiene PK `review_event_id`, exactamente una FK tipada a `claim`, `resolution`, `claim_scope` o `candidate_lineage`, además de `event_kind`, decisión, actor, razón y fecha.
- Los únicos valores enumerados para `event_kind` son `challenge_open`, `challenge_close_rejected`, `challenge_close_sustained` y `other` (L435).
- Los challenges de una asociación usan el `claim_scope_id` de esa asociación. La apertura se identifica por su `review_event_id`; su cierre referencia ese evento exacto y debe conservar el mismo scope. Las FKs compuestas hacen estructural la identidad del objeto/scope (L474).
- `REVIEW_EVENT_SUPERSESSION.successor_event_id` es PK/FK y `predecessor_event_id` es FK `UNIQUE`. Un evento previo tiene 0..1 sucesor y un evento nuevo 0..1 predecesor; los dos extremos comparten exactamente un objeto tipado (L436, 466).
- Solo `challenge_open` puede preceder a `challenge_close_rejected` o `challenge_close_sustained`. La transacción valida tipos, objeto, ausencia de cierre previo, estado admisible y aciclicidad (L474–476).
- Una apertura sin sucesor sigue abierta; su único cierre es su cabeza terminal. Eventos de otras aperturas no se combinan para decidir el estado de ese caso (L478).
- Eventos y sucesiones son append-only. Dos cierres concurrentes de **la misma apertura** se serializan; la unicidad de `predecessor_event_id` impide confirmar dos. Un reintento idéntico puede devolver el mismo cierre; una decisión distinta entra en conflicto (L480).
- No se declara una `UNIQUE` por `claim_scope_id` para eventos `challenge_open`. Por tanto, la definición permite más de una apertura en un scope, aunque no describe cómo agregarlas.

### 2.2 Proyección actual de asociaciones

En v7 §6.1, L621–638:

- Sin challenge formal, una asociación aceptada permanece proyectada mientras su decisión siga vigente.
- Una apertura formal suspende la asociación cuestionada; una sucesora pendiente no se proyecta.
- Rechazar el challenge deriva de nuevo la proyección anterior solo si la decisión original sigue vigente y no fue revocada/supersedida.
- Sostener el challenge sin sucesora aceptable revoca la asociación y deja cero proyección.
- Aceptar una sucesora retira la anterior y proyecta solo la nueva en un commit lógico.
- Una decisión revocada no se reactiva.
- Las asociaciones hermanas son independientes: cuestionar una no suspende a las otras (L647).

La tabla describe una apertura/cierre y decisiones individuales. No prescribe la agregación de varias aperturas para una asociación, ni qué hacer si se acepta una sucesora mientras permanece abierto un challenge sobre la anterior.

#### Distinción de vigencia usada en esta nota

Estos términos separan dimensiones de análisis; no son estados o columnas nuevos:

| Término | Uso en esta nota |
|---|---|
| Asociación histórica | La fila y sus eventos append-only siguen conservados, aunque una decisión posterior la haya revocado o supersedido. |
| Asociación vigente | La decisión aceptada no ha sido revocada ni supersedida. Una apertura de challenge la suspende, pero no la revoca por sí sola. |
| Asociación proyectada | La asociación vigente que actualmente aparece en la proyección. Puede dejar de proyectarse temporalmente por un challenge abierto sin dejar de ser vigente. |

Con esta distinción, una asociación revocada o supersedida es histórica y no proyectada; una asociación con challenge abierto puede seguir siendo vigente, pero estar suspendida y no proyectada. v7 no especifica si se permite abrir un challenge nuevo cuyo objeto ya sea una asociación histórica no vigente.

### 2.3 Valores documentados de `decision`

La definición de v7 L435 solo dice “decisión”; **no enumera valores literales, tipo de dato ni combinaciones válidas**. El resto de v7 usa en prosa los conceptos aceptación, rechazo y revocación, y codifica los dos resultados de challenge en `event_kind`; eso no determina qué valores debe almacenar `decision`.

Como antecedente, el modelo v5 reconstruido sí enumeró `accept`, `reject`, `revoke` como decisiones de `REVIEW_EVENT` (§4.9, L356). La v7 no los declara como dominio vigente ni define si su referente es el claim, la resolución, la asociación o el challenge. No deben trasladarse a v7 como una regla ya aprobada.

Tampoco existe un `event_kind` genérico `challenge_close`: los dos tipos documentados ya distinguen cierre rechazado y sostenido. Un valor `challenge_close` sería actualmente desconocido y no debería aceptarse por inferencia.

## 3. Múltiples challenges por `CLAIM_SCOPE`

### 3.1 Escenarios y proyección

En las alternativas A/B/C, “rechazado” significa `challenge_close_rejected` (se desestima el cuestionamiento); “sostenido” significa `challenge_close_sustained` (se confirma el cuestionamiento). Son resultados del challenge, no necesariamente valores de la columna `decision`.

| Escenario | Lo que fija v7 | A. Múltiples aperturas; suspensión por cualquiera abierta | B. Resolución agregada explícita | C. Una apertura activa por scope |
|---|---|---|---|---|
| Una apertura | La asociación se suspende; ninguna sucesora pendiente proyecta. Un cierre exacto puede desestimarla o sostenerla. | Al rechazo, derivar la asociación previa solo si sigue vigente. Si se sostiene y no hay sucesora aceptable, v7 revoca la anterior y deja cero proyección; si se acepta una sucesora, v7 retira la anterior y proyecta solo la sucesora. La interacción si ambos resultados se producen durante el mismo challenge requiere definición. | El cierre individual alimenta la resolución agregada propuesta. Esta debe distinguir el caso sin sucesora aceptable del caso con sucesora aceptada, sin alterar sus reglas actuales de proyección. | El scope queda ocupado hasta el cierre terminal. Si el challenge se rechaza, la asociación puede seguir vigente; si se sostiene sin sucesora aceptable, v7 revoca la anterior y deja cero proyección. Si se acepta una sucesora, v7 proyecta la sucesora y retira la anterior. |
| Dos o más aperturas independientes sobre el mismo scope | No hay unicidad por scope, así que las filas podrían existir; la agregación no está definida. | Todas las aperturas quedan abiertas independientemente; la asociación sigue suspendida mientras exista al menos una apertura sin cierre. | Se permiten; la asociación sigue suspendida hasta una decisión agregada que cubra el conjunto vigente de aperturas. | La segunda apertura concurrente se rechaza o espera; no hay dos challenges activos para ese scope. |
| Se cierra/rechaza una apertura y otra sigue abierta | El cierre terminaliza su apertura exacta; no se explica el efecto conjunto en la asociación. | La asociación permanece suspendida por la otra apertura. | Sigue suspendida hasta resolver el agregado; un cierre aislado no basta. | No debería suceder: una sola apertura activa. |
| Una apertura se rechaza y otra se sostiene | Cada cierre es individualmente representable; el efecto conjunto no está definido. | Propuesta: un sostenimiento impide que el rechazo de otra apertura restaure la asociación cuestionada. Si no hay sucesora aceptable, rige la revocación y cero proyección de v7; si hay sucesora aceptada, v7 proyecta solo esa sucesora. La combinación concurrente necesita definición. | No se proyecta hasta la resolución agregada; esta determina, con decisión revisada, el resultado común. Debe distinguir la revocación sin sucesora aceptable de la proyección de una sucesora aceptada; no se presume que “cualquier sostenido gana”. | Solo es posible secuencialmente si primero se rechaza y la asociación sigue vigente, y luego se abre el segundo challenge. Si primero se sostiene sin sucesora aceptable, v7 revoca la anterior; si una sucesora fue aceptada, v7 proyecta esa sucesora. No se abre otro challenge sobre la asociación anterior como si siguiera vigente; el rechazo posterior no la restaura. |
| Revocación independiente mientras hay aperturas abiertas | Una decisión revocada no vuelve a proyectarse; no se establece si una revocación cierra challenges existentes ni si estos pueden cerrarse después. | No proyectar la asociación revocada. Mantener eventos abiertos como historial hasta cierre explícito; ningún rechazo posterior la restaura. La proyección de una sucesora aceptada se rige por su propia decisión. | No proyectar la asociación revocada. El agregado debe reconocer esa revocación y no restaurar la asociación; una sucesora aceptada sigue su regla de proyección propia. | No proyectar la asociación revocada; el caso activo necesita cierre explícito o regla aprobada que lo terminalice. Una sucesora aceptada es una asociación distinta y se evalúa por separado. |
| Apertura nueva sobre asociación previamente revocada | La asociación permanece histórica y no proyectada; v7 no define si se permite crear otra apertura para ese scope. | Alternativas pendientes: impedir nuevas aperturas que pretendan afectar proyección, o permitir solo un registro histórico que no pueda restaurarla. Si el cuestionamiento concierne a otra asociación, usar su propio scope. | La resolución agregada no puede hacer vigente la decisión revocada; decidir si se admite un expediente histórico separado o se rechaza la apertura. Un sucesor, si existe, requiere revisión de su propio scope. | No admitir una apertura activa sobre la misma asociación revocada. Una apertura ya existente puede cerrarse para completar historial; una sucesora es otro objeto/scope. |
| Apertura nueva sobre asociación previamente supersedida | La anterior sigue histórica y fuera de proyección; v7 no fija elegibilidad para abrir un nuevo challenge sobre ella. | Alternativas pendientes: prohibir nuevas aperturas proyectables sobre la anterior o permitir anotación histórica sin efecto sobre la sucesora. Un cuestionamiento de la sucesora debe apuntar al scope de esta. | No permitir que el agregado sobre la anterior altere la proyección de la sucesora; decidir si se admite revisión histórica de la anterior. | No abrir un challenge activo sobre la asociación anterior como si siguiera vigente. Para cuestionar la sucesora, abrir un caso independiente sobre su scope. |
| Nueva apertura tras cierre anterior | El cierre terminaliza la apertura exacta; v7 permite una controversia posterior mediante otro evento, pero no define elegibilidad según estado de la asociación. | La nueva apertura solo puede suspender una asociación aún vigente; si fue revocada o supersedida, aplicar la decisión humana indicada arriba y nunca restaurarla por un cierre. | El nuevo caso debe pertenecer al conjunto agregado que corresponda; una decisión anterior de revocación/sucesión sigue prevaleciendo hasta una nueva decisión válida sobre el objeto vigente. | Tras un cierre rechazado, podría abrirse otro challenge secuencial sobre la misma asociación solo si sigue vigente. Tras un cierre sostenido, la asociación queda revocada: no se abre otro challenge activo sobre ella. Un challenge a una sucesora usa su propio scope. |
| Aperturas concurrentes para el mismo scope | No hay unicidad por scope ni protocolo para la carrera de inserción. | Serializar por `claim_scope_id`; ambas aperturas pueden confirmarse, y ambas cuentan para la suspensión. | Serializar por scope; si se inserta una apertura durante la preparación del agregado, este debe abortar/releerse para incluirla. | Serializar por scope; como máximo una transacción crea la apertura. La otra aborta/espera o es idempotente solo si representa exactamente la misma solicitud. |
| Dos cierres concurrentes de la misma apertura | Está definido: una sola sucesión por `predecessor_event_id`; uno compromete, el otro aborta/reintenta; decisión distinta entra en conflicto (v7 §4.3, L480). | Misma garantía estructural y transaccional. Además se reevalúa el conjunto de aperturas del scope. | Misma garantía; el agregado debe releer la apertura y el conjunto completo de casos. | Misma garantía; al ganador se libera el scope para un nuevo challenge secuencial. |
| Sucesión de una asociación mientras hay un challenge abierto | La anterior queda suspendida y la sucesora pendiente no proyecta. La regla de aceptación atómica de una sucesora no dice expresamente si debe esperar el cierre del challenge. | Propuesta conservadora: no aceptar/proyectar la sucesora hasta cerrar todas las aperturas; si se pretende que la sucesora resuelva el challenge, enlazarlo mediante una transición explícita aprobada. | No aceptar hasta el agregado; alternativamente, el agregado puede aprobar conjuntamente el cierre y la sucesora en una transición explícita. | No aceptar mientras el único challenge esté abierto, salvo una operación conjunta que cierre el challenge y cambie la asociación con decisión revisada. |

Las reglas en las columnas A/B/C describen las consecuencias conceptuales de cada alternativa, no hechos ya presentes en v7.

### 3.2 Alternativas comparadas

#### A. Permitir múltiples aperturas; suspender mientras haya alguna vigente

**Regla de proyección candidata:** si hay una decisión aceptante vigente y ninguna revocación/sucesión terminal, proyectar solo cuando el número de aperturas de challenge sin cierre sea cero. Si hay una o más abiertas, suspender. Como propuesta para agregar varios challenges, si alguno se sostiene, los cierres posteriores de otros challenges no restauran la asociación cuestionada. Esto no significa siempre “cero proyección”: v7 especifica que, sin sucesora aceptable, el sostenimiento revoca la asociación y deja cero proyección; cuando una sucesora es aceptada, v7 retira la anterior y proyecta solo la sucesora. La combinación de varios challenges con la aceptación de una sucesora requiere definición y no se resuelve aquí. Las decisiones revocadas o supersedidas no se restauran. Los challenges que ya estuvieran abiertos pueden cerrarse para completar su historial, pero esos cierres no revierten la revocación/supersesión. Si todos se rechazan y la asociación no fue revocada ni supersedida, reevaluar la decisión previa únicamente si sigue vigente.

- **Ventajas:** conserva el carácter independiente de cada `REVIEW_EVENT`; no agrega un objeto agregador; mantiene el historial append-only y la cardinalidad ya definida de una apertura a un solo cierre.
- **Riesgos:** requiere acordar si un sostenimiento en una apertura impide restaurar la asociación cuando otras siguen abiertas o se rechazan, y cómo se combina con una sucesora aceptada. La regla de v7 para el caso sin sucesora aceptable no define por sí sola el agregado de varias aperturas. Varias aperturas pueden suspender una asociación durante mucho tiempo.
- **Restricciones/transacciones:** mantener FKs compuestas al scope exacto; no añadir unicidad de aperturas por scope; serializar apertura, cierre, revocación y sucesión por `claim_scope_id`; cada cierre sigue serializándose por `predecessor_event_id`; la proyección debe derivarse del conjunto completo de aperturas/cierres, nunca del último timestamp.
- **Concurrencia:** aperturas simultáneas pueden confirmarse tras serialización y ambas suspenden. Un cierre de una apertura no libera el scope si queda otra abierta. Una apertura que aparece durante una transición obliga a releer/reintentar.
- **Compatibilidad:** es la extensión más próxima al diseño append-only actual, pero exige agregar explícitamente la regla agregada por existencia y el resultado para mezcla rechazo/sostenimiento.

#### B. Permitir múltiples aperturas y exigir una resolución agregada por scope

**Regla candidata:** los cierres individuales registran resultados, pero la asociación no se restaura ni se revoca en proyección hasta una decisión agregada que cite las aperturas y resultados que resuelve.

- **Ventajas:** una persona revisora puede considerar simultáneamente cuestionamientos contradictorios; hay un punto explícito de decisión del conjunto.
- **Riesgos:** la revisión agregada puede omitir una apertura concurrente o futura; amplía el modelo y puede mantener la suspensión aun con todos los casos cerrados.
- **Entidades/claves posibles, aún no existentes:** requeriría una entidad de resolución agregada con PK propia, FK a `claim_scope_id`, referencia exacta a cada apertura/cierre considerado y una decisión/revisión append-only. El nombre `CHALLENGE_SCOPE_RESOLUTION` sería ilustrativo, no una entidad aprobada. No debe reutilizarse `CLAIM_RESOLUTION` sin demostrar que sus semánticas y predicados coinciden.
- **Restricciones/transacciones:** el agregado debe cubrir el conjunto de aperturas terminales conocido; todos sus eventos deben pertenecer al mismo scope; como máximo una resolución agregada vigente por cabeza/conjunto; append-only y sin reactivar resoluciones revocadas. Antes del commit, serializar por scope y comprobar que no apareció una apertura/cierre nuevo.
- **Concurrencia:** una apertura o cierre concurrente cambia el conjunto agregado y obliga a abortar/reintentar la resolución con el conjunto actualizado.
- **Compatibilidad:** posible con el principio de decisiones append-only, pero requiere entidad, claves, reglas de sucesión y proyección nuevas. No es un parche editorial mínimo.

#### C. Impedir más de una apertura activa por scope

**Regla candidata:** permitir una nueva apertura activa en el mismo `claim_scope_id` después del cierre terminal de la anterior solo si la asociación sigue vigente. Un cierre `challenge_close_rejected` puede dejarla vigente. En v7, `challenge_close_sustained` sin sucesora aceptable revoca la asociación y deja cero proyección; si se acepta una sucesora, v7 retira la anterior y proyecta solo la sucesora. No se abre un challenge secuencial sobre la misma asociación revocada o supersedida. Si se cuestiona una asociación sucesora, el challenge corresponde al scope propio de la sucesora. La elegibilidad y los efectos de la combinación challenge/sucesión no están definidos más allá de esos casos y requieren decisión.

- **Ventajas:** elimina resultados simultáneos incompatibles y permite que un cierre individual determine el estado antes de otra apertura sobre la misma asociación cuando el challenge fue rechazado y la asociación sigue vigente. Un cierre sostenido la revoca; no habilita otra apertura sobre ella. Un challenge a una sucesora usa su propio scope.
- **Riesgos:** bloquea cuestionamientos independientes mientras uno sigue abierto; puede retrasar o impedir reportar observaciones concurrentes.
- **Restricciones/transacciones:** la unicidad actual de `predecessor_event_id` solo impide dos cierres de la misma apertura; no impide dos aperturas. La ausencia de sucesión en un evento determina si está abierto, por lo que un `UNIQUE` ordinario sobre `REVIEW_EVENT` no expresa por sí solo “a lo sumo una fila sin cierre”. Se necesitaría una reserva/relación activa por scope o una validación transaccional serializada por scope que consulte aperturas sin sucesor antes de insertar.
- **Concurrencia:** las aperturas concurrentes deben adquirir la misma serialización por scope; una compromete y la otra se rechaza/reintenta. Cierres y nuevas aperturas deben serializarse bajo la misma clave para evitar que ambas transacciones observen el scope libre.
- **Compatibilidad:** conserva eventos append-only, pero introduce la política más restrictiva. Requiere aprobación de que solo un challenge simultáneo es admisible.

### 3.3 Recomendación técnica sobre challenges (no decisión aprobada)

**Recomiendo evaluar A**, porque conserva la independencia de los eventos ya modelados, no añade una entidad agregadora y hace explícito el significado derivable de “una apertura sin cierre”. La recomendación depende de aprobación humana de reglas sustantivas: (1) si el resultado sostenido de una apertura impide restaurar la asociación aunque haya otros challenges abiertos o rechazados; (2) cómo se aplica la regla de v7 “sin sucesora aceptable” y qué ocurre si se acepta una sucesora mientras hay challenges abiertos; (3) si se bloquea aceptar sucesoras hasta resolver las aperturas.

Como contrato de seguridad propuesto: cualquier apertura abierta suspende; un challenge sostenido nunca permite restaurar la asociación anterior mediante el cierre de otro challenge; rechazar todos los challenges permite volver a derivar la proyección únicamente si la decisión original sigue vigente; ninguna operación usa el tiempo para escoger ganador. La revocación con cero proyección corresponde en v7 al caso sin sucesora aceptable; si una sucesora es aceptada, v7 proyecta solo esa sucesora. La combinación con varios challenges simultáneos sigue pendiente. La serialización de operaciones por scope sería una exigencia de la alternativa elegida, no una garantía general ya establecida por v7; cada cierre sí conserva el control existente por ID de apertura.

Para una asociación ya revocada o supersedida, recomiendo no admitir nuevas aperturas que pretendan afectar su vigencia, pero permitir que las aperturas ya existentes se cierren append-only para completar el historial. La proyección permanece nula para esa asociación; esto no implica proyección nula para una sucesora aceptada, que se evalúa por separado. Si el diseño prefiere impedir cierres posteriores, debe definir cómo termina cada apertura sin borrar ni alterar eventos. v7 no define la elegibilidad de nuevas aperturas sobre asociaciones históricas; la regla propuesta y el tratamiento de esos casos requieren aprobación.

## 4. Compatibilidad entre `event_kind` y `decision`

### 4.1 Inventario de valores

| Campo | Valores documentados | Alcance |
|---|---|---|
| `event_kind` en v7 | `challenge_open`, `challenge_close_rejected`, `challenge_close_sustained`, `other` | Enumerados expresamente en `modelo-datos-v7.md` §4.3, L435. |
| `decision` en v7 | **Sin dominio enumerado** | La fila de §4.3, L435, solo menciona “decisión”. v7 describe aceptación/rechazo/revocación en prosa, pero no los fija como valores de esa columna. |
| Antecedente `decision` en v5 | `accept`, `reject`, `revoke` | Enumerados en el modelo v5 recuperado, §4.9, L356. Son evidencia histórica, no contrato automáticamente vigente de v7. |
| `challenge_close` genérico | No documentado | v7 usa dos tipos terminales específicos. Un `challenge_close` genérico debe rechazarse como valor no definido, no completarse por inferencia. |

Para comparar combinaciones, la matriz siguiente usa **etiquetas semánticas analíticas**: `OPEN/NONTERMINAL`, `CHALLENGE_REJECTED`, `CHALLENGE_SUSTAINED`, `ACCEPT`, `REJECT`, `REVOKE` e `INFO` **no son valores literales autorizados para la columna `decision`**. No son un dominio de datos propuesto ni completo:

- `OPEN/NONTERMINAL`: representa abrir o mantener un cuestionamiento; no termina la decisión de fondo.
- `CHALLENGE_REJECTED`: el cuestionamiento fue desestimado.
- `CHALLENGE_SUSTAINED`: el cuestionamiento fue sostenido.
- `ACCEPT`, `REJECT`, `REVOKE`: etiquetas históricas de decisión (`accept`, `reject`, `revoke`), cuyo objeto de aplicación debe aclararse.
- `INFO`: evento sin efecto de aceptación/rechazo/revocación.

### 4.2 Matriz propuesta de combinaciones semánticas

Esta es una **matriz de compatibilidad para discusión bajo la alternativa C de autoridad conjunta de campos de §4.3**; no es la alternativa C de cardinalidad de challenges de §3.2. “Válida” significa semánticamente compatible si se aprueban los códigos y se satisfacen sujeto, resolución y apertura exactos. No afirma que los valores de la columna `decision` ya existan en v7.

| `event_kind` | OPEN/NONTERMINAL | CHALLENGE_REJECTED | CHALLENGE_SUSTAINED | ACCEPT / REJECT / REVOKE | INFO |
|---|---|---|---|---|---|
| `challenge_open` | Compatible: crea una apertura no terminal y debe apuntar al scope exacto. | Inválida: un evento de apertura no puede contener su propio resultado terminal. | Inválida por la misma razón. | Inválida: aceptación/rechazo/revocación terminal contradice la apertura; además requiere evento de cierre y supersesión exacta. | Compatible solo si INFO significa “apertura registrada sin decisión de fondo”; debe definirse expresamente, no tratarse como challenge resuelto. |
| `challenge_close_rejected` | Inválida: el tipo dice que el caso termina rechazado. | Compatible: solo si el evento sucede a una apertura exacta del mismo scope y no existe otro cierre. | Inválida: resultado contrario al tipo. | Ambigua hoy. Solo sería válida si el código se define expresamente como “rechazo del challenge”, no como rechazo de la asociación o claim. | Inválida: un cierre terminal no puede ser meramente informativo. |
| `challenge_close_sustained` | Inválida: el tipo dice que el caso termina sostenido. | Inválida: resultado contrario al tipo. | Compatible: solo si sucede a la apertura exacta del mismo scope y no existe otro cierre. | Ambigua hoy. Solo sería válida si el código se define expresamente como “aceptación/sostenimiento del challenge” y se distingue de aceptar la asociación. | Inválida: un cierre terminal no puede ser meramente informativo. |
| `other` | Inválida si pretende abrir un challenge, porque existe tipo explícito. | Inválida si pretende cerrar un challenge, porque existe tipo explícito y falta apertura enlazada. | Inválida por la misma razón. | Compatible solo para decisiones no-challenge cuyo sujeto/tipo/resolución corresponda exactamente; `REVIEW_EVENT` debe referir el objeto revisado y evento aceptante correctos. | Compatible como evento informativo sin efecto de proyección. |

No es posible producir una matriz de **códigos literales válidos e inválidos ya autorizados** para v7: el dominio de `decision` está ausente. La tabla identifica contradicciones semánticas y una propuesta de compatibilidad, pero los valores/códigos finales y el referente de accept/reject/revoke requieren aprobación.

### 4.3 Alternativas sobre autoridad semántica

#### A. `event_kind` determina semántica; `decision` es el resultado compatible

- `event_kind` manda sobre apertura/cierre/tipo de evento; `decision` solo confirma el resultado que ese tipo admite.
- `challenge_open` no puede llevar decisión terminal; cada cierre debe corresponder al resultado codificado en su `event_kind`.
- Accept/reject/revoke para otros sujetos solo se admiten con `event_kind=other` si se define la compatibilidad con el objeto revisado.
- **Restricciones:** dominio cerrado de `event_kind`; dominio de `decision`; validación de combinaciones; FKs compuestas y transacción de apertura/cierre intactas.
- **Riesgo:** el segundo campo duplica información; si se acepta una discordancia y se ignora `decision`, se conserva una fila engañosa. La regla de autoridad debe ser explícita.

#### B. `decision` determina semántica; `event_kind` clasifica

- El resultado de negocio se deriva de `decision`; `event_kind` no puede cambiar la decisión.
- Para ser consistente, debe definirse el dominio de `decision`, su sujeto válido y cómo `challenge_open` puede existir sin resultado terminal.
- **Restricciones:** decision no terminal para apertura; decision terminal para cierre; combinación válida con el subtipo de evento; cierre exacto por supersesión; asociación a scope idéntico.
- **Riesgo:** `challenge_open` con `decision=accept/reject/revoke` podría tratarse como terminal aunque estructuralmente no tenga cierre. Si se permite esta discrepancia, puede eludirse la apertura/cierre append-only. Por tanto, aun con decision autoritativa, las combinaciones incompatibles deben rechazarse.

#### C. Autoridad conjunta de `event_kind` y `decision` (alternativa de §4.3)

- El efecto se acepta solo cuando tipo, resultado, sujeto y relación de supersesión forman una combinación permitida.
- La matriz debe incluir los cuatro `event_kind`, valores literales de `decision`, tipo de objeto revisado, si el evento puede afectar proyección y si exige predecesor.
- **Restricciones:** dominios cerrados, incompatibilidades rechazadas, apertura sin outcome terminal, cierres con outcome único y vínculo a apertura exacta, accept/reject/revoke condicionados al objeto/resolución correcta, append-only.
- **Concurrencia:** los cierres se serializan por apertura; cualquier decisión que altere la asociación se serializa además por `claim_scope_id`; valores duplicados o contradictorios abortan/reintentan, no eligen por timestamp.
- **Ventaja/riesgo:** evita dos fuentes de verdad, pero exige acordar exhaustivamente el vocabulario y cada combinación. No debe codificarse una lista incompleta bajo `other`.

### 4.4 Recomendación técnica sobre campos de evento (no decisión aprobada)

**Recomiendo evaluar C**, con matriz cerrada por `event_kind`, clase de decisión y tipo de sujeto. Es la alternativa más auditable porque impide que un evento se interprete de dos maneras según el consumidor. La lista final no debe copiarse de v5 sin aprobar el significado de `accept`, `reject` y `revoke` en v7.

Como mínimo, el futuro contrato debe distinguir: abrir un challenge; desestimarlo; sostenerlo; aceptar/rechazar una claim o resolución; revocar una decisión; y un evento sin efecto de proyección. Para cada uno debe indicar el objeto tipado, el `event_kind`, el valor de `decision`, su relación con una apertura previa y el efecto permitido. Si se decide que `event_kind` basta para codificar los cierres, la columna `decision` no debe contener un valor contradictorio; también se debe decidir si se elimina, se hace nullable o se restringe a un valor compatible.

## 5. Consecuencias sobre claves, cardinalidades, transacciones y proyecciones

Para distinguir el contrato documentado de las opciones, cada punto queda clasificado expresamente:

### 5.1 Reglas o consecuencias respaldadas por v7

1. **[Respaldado por v7 — identidad y asociación tipada]** Cada challenge se identifica por su `review_event_id`; dos aperturas distintas no se colapsan por compartir `claim_scope_id`. La apertura y el cierre refieren al mismo objeto/scope mediante las claves tipadas y compuestas (§4.3, L435–478).
2. **[Respaldado por v7 — cardinalidad por apertura]** Una apertura tiene como máximo un cierre terminal; un evento de cierre tiene como máximo un predecesor. No se reabre ni se vuelve a cerrar el evento terminal (§4.3, L436, L474–480).
3. **[Respaldado por v7 — proyección]** Una apertura suspende la asociación cuestionada; rechazarla permite derivar de nuevo la proyección solo si la decisión original sigue vigente. Un cuestionamiento sostenido **sin sucesora aceptable** revoca la asociación y deja cero proyección. Una sucesora aceptada retira a la anterior y proyecta solo la sucesora (§6.1, L628–632).
4. **[Respaldado por v7 — append-only y concurrencia acotada]** Eventos y sucesiones son append-only. Los cierres concurrentes de una misma apertura se controlan por `predecessor_event_id`; la regla no establece por sí sola exclusividad de aperturas distintas por scope (§4.3, L474–480).

### 5.2 Consecuencias que requieren definición adicional

1. **[Requiere definición]** v7 no fija cuántas aperturas activas puede haber para un `claim_scope_id`, ni cómo se agregan sus resultados.
2. **[Requiere definición]** No determina si se permite abrir un challenge nuevo sobre una asociación histórica revocada o supersedida, ni cómo se tramita una controversia sobre una asociación sucesora, aparte de que esta tiene su propio scope.
3. **[Requiere definición]** No fija el resultado conjunto de varios challenges cuando uno se sostiene y otro sigue abierto o se rechaza; tampoco define la interacción transaccional entre ese conjunto y la aceptación de una sucesora.
4. **[Requiere definición]** El dominio literal de `decision` y la compatibilidad con `event_kind` no están enumerados en v7.

### 5.3 Alternativas y recomendaciones propuestas por B.2

1. **[Propuesta A — cardinalidad y proyección]** Generalizar que cualquier apertura vigente suspende la asociación hasta resolver el conjunto. Si todas se rechazan y la decisión original sigue vigente, podría derivarse de nuevo la proyección. Si alguna se sostiene, se propone que cierres posteriores no restauren la asociación cuestionada. Esto no equivale siempre a cero proyección: v7 reserva ese resultado para el caso sin sucesora aceptable; si se acepta una sucesora, v7 proyecta la sucesora. El efecto combinado de varias aperturas y una sucesora queda pendiente.
2. **[Propuesta B — resolución agregada]** Una entidad agregadora, sus claves, la enumeración de aperturas/cierres que cubre y sus reglas de concurrencia no existen en v7; son elementos posibles de una futura alternativa, sujetos a decisión.
3. **[Propuesta C — apertura activa única]** Limitar a una apertura activa por scope tampoco está impuesto por v7. La unicidad existente de `predecessor_event_id` evita dos cierres de la misma apertura, no dos aperturas para el mismo scope. Cualquier mecanismo estructural o transaccional para imponer ese límite sería una decisión de diseño posterior.
4. **[Recomendación transversal]** Serializar apertura, cierre, revocación y sucesión por `claim_scope_id`, revalidar el conjunto y abortar/reintentar ante cambios son recomendaciones para hacer cumplir una alternativa elegida; v7 no establece una garantía general de serialización por scope. La protección expresamente documentada para cierres de la misma apertura sigue siendo la de §5.1.
5. **[Recomendación de representación]** Derivar la proyección del historial append-only, en vez de tratar un estado mutable de challenge como fuente de verdad, es una recomendación conceptual. Si se eligiera una reserva para aplicar C, habría que definir cómo se reconcilia con ese historial.
6. **[Respaldado por v7]** La revisión y el cierre deben referir al objeto exacto; un cierre no puede cerrar una apertura distinta solo porque comparta scope. Esto se desprende del predecesor exacto y de las claves compuestas (§4.3, L474–480).

## 6. Revisión propuesta de R-20

El texto exacto de R-20 en v7 §10 es: **“La v7 declara límites documentales y queda para aceptación independiente; no se autodeclara aprobada.”** v7 §1 y §13 contienen las declaraciones correspondientes: se entrega para revisión independiente, no afirma que las reglas hayan sido probadas en una base implementada y explicita limitaciones de alcance (L7, L872–874). La fila R-20 no exige pruebas de runtime ni aprobación de la implementación.

La matriz B.1 registró R-20 como `INCORPORADO_NO_VERIFICADO`, pues la aceptación v7 recuperada no era independiente. B.1 aporta una revisión comparativa separada, evidencia citada y un dictamen propio; por tanto, **acredita que la v7 fue sometida a una evaluación documental independiente**, si se toma la separación declarada en el informe como suficiente. Sin embargo, B.1 no concede aceptación plena: su dictamen expresamente no certifica la aprobación plena ni la preparación para implementación. Esto no contradice que la v7 “queda para aceptación independiente”, pero tampoco permite describir el resultado como una aprobación afirmativa.

La propuesta de cierre es **condicional**, no un cambio aplicado: propongo `CERRADO_DOCUMENTALMENTE` solo bajo la lectura de que R-20 exige declarar límites, no autoaprobarse y someterse a evaluación independiente, sin exigir que el dictamen independiente sea favorable. Si “aceptación independiente” significa una aprobación afirmativa, esa condición no está satisfecha; si exige un revisor externo o una separación personal/organizacional verificable, B.1 no aporta evidencia suficiente para comprobarlo. v7 no define esos umbrales, así que corresponde al responsable decidir qué lectura aplica. La copia de B.1 examinada está fuera del repositorio, en `/tmp`; su persistencia es una cuestión de trazabilidad, no una condición literal expresada en R-20.

Si se aceptara el cierre documental bajo la primera lectura, este solo acreditaría el proceso de revisión independiente, no un resultado aprobatorio. **No aprueba v7**, no cierra los hallazgos de B.1, no acredita R-01–R-35 como implementados y no demuestra que P-01–P-61 hayan sido ejecutadas. La ausencia de pruebas de runtime no impide cumplir el texto de R-20, pero tampoco constituye aprobación de runtime o implementación. No se cambia el estado de R-20 en v7 ni en la matriz B.1, y no se propone cambiar los demás estados de esa matriz.

La fila R-20 de B.1 no se modifica en esta etapa; la actualización se aplicaría solo en una revisión futura autorizada de la matriz correspondiente.

## 7. Registro de correcciones documentales pendientes

### 7.1 Inventario

| Elemento | Ubicación actual | Corrección posible | Clasificación |
|---|---|---|---|
| Referencia relativa al plan v6 | `modelo-datos-v7.md` L5: `./plan-correcciones-modelo-v6.md`; esperado bajo `docs/auditoria/`, ausente. Reconstrucción disponible solo en `/tmp/mamba-doc-recovery-em3bl5ob/`. | Restaurar/publicar el documento en destino estable autorizado o actualizar la referencia a un destino documental estable existente. No dejar un enlace de entrega final apuntando a `/tmp`. | Reparación mecánica una vez aprobado el destino; publicar/recuperar histórico requiere autorización. |
| Referencia relativa al plan v5 | `modelo-datos-v7.md` L5: `./plan-correcciones-modelo-v5.md`; ausente del workspace, reconstrucción en `/tmp`. | Igual criterio: destino versionado estable o referencia a archivo disponible en la ubicación aprobada. | Reparación mecánica condicionada a autorización de publicación. |
| Referencia relativa al modelo v5 | `modelo-datos-v7.md` L5: `./modelo-datos-v5.md`; ausente del workspace, reconstrucción en `/tmp`. | Definir destino estable. No sustituir por una copia reconstruida sin conservar la nota de procedencia/hash. | Recuperación/publicación requiere autorización. |
| Referencia relativa a aceptación v7 | `modelo-datos-v7.md` L7 y L870, dos apariciones de `./aceptacion-modelo-datos-v7.md`; ausente del workspace, copia recuperada en `/tmp`. | Decidir si se publica la aceptación histórica, se enlaza a un informe independiente distinto o se elimina la afirmación de referencia. No presentarla como auditoría independiente por default. | La elección de artefacto y su condición de independencia requiere aprobación; luego el enlace se corrige mecánicamente. |
| B.1 y los seis históricos recuperados | `/tmp/mamba-doc-recovery-em3bl5ob/`; no son fuentes versionadas ni destinos permanentes del repositorio. | Si deben formar parte del expediente persistente, aprobar ubicación/publicación y conservar su procedencia como reconstrucciones desde eventos. | Decisión de persistencia/publicación humana; no copiar ahora. |
| Diferencia de YouTube | `estadisticas-auditoria.md`, `revision-critica-modelo.md`, `aceptacion-modelo-datos-v2.md`, `youtube-discrepancies.csv` y B.1. 24 apariciones extra JSONL; 23 pares archivo-URL ausentes; una aparición extra de un par que sí aparece una vez en la pestaña dedicada. | En una revisión futura, distinguir “apariciones” de “pares únicos” en texto y métricas. Mantener el JSONL y el CSV originales sin normalizar ni eliminar registros. | Ajuste editorial/métrico mecánico tras confirmación del responsable; no altera los datos musicales. |
| Fuentes v3/v4 y aceptaciones previas | No disponibles entre las fuentes autorizadas de B.1; v5 las cita como antecedentes. | Registrar la ausencia; recuperar solo desde una fuente autorizada si el responsable decide que se necesita completar la genealogía. No reconstruir por inferencia. | Requiere decisión y provisión humana de la fuente. |
| ZIP/HTML/JPG originales | No disponibles en el conjunto local examinado; informes antiguos describen procesamiento, pero los originales no están aquí para cotejo. | Proveer originales desde fuente autorizada y verificarlos por bytes/estructura antes de afirmar integridad. | Requiere que el responsable suministre o autorice acceso a la fuente; no se resuelve editando documentación. |

### 7.2 Separación de correcciones mecánicas y aprobaciones

**Mecánicas, una vez decidido el destino:** corregir rutas relativas; actualizar cifras y etiquetas de conteo; reflejar el estado R-20 en una nueva revisión de su matriz; añadir el dominio y tabla de compatibilidad acordados a una futura v7.

**Requieren aprobación humana:** publicar documentos reconstruidos; decidir qué aceptación se cita; seleccionar A/B/C; definir si revocación terminaliza challenges pendientes y si se admiten nuevas aperturas sobre asociaciones históricas; definir autoridad y valores literales de `decision`; elegir política de sucesora durante challenge abierto; recuperar originales o antecedentes; mantener o actualizar archivos históricos existentes.

No se ejecuta ninguna de estas correcciones en B.2.

## 8. Decisiones que requieren aprobación humana

1. A, B o C para múltiples challenges por scope.
2. Si un challenge sostenido revoca inmediatamente la asociación aunque queden otros abiertos, o si se espera a una resolución agregada.
3. Si una asociación revocada permite cerrar posteriormente challenges ya abiertos y cómo esos cierres afectan solo al historial.
4. Si se admiten nuevas aperturas sobre asociaciones ya revocadas o supersedidas, o solo anotaciones históricas sin efecto de proyección; el cuestionamiento de una sucesora debe usar el scope de esta.
5. Si la aceptación de una sucesora se bloquea durante cualquier challenge abierto o se permite una operación conjunta de cierre y sucesión.
6. Semántica exacta de `accept`, `reject`, `revoke` en el contexto de claim, resolución, asociación y challenge; códigos literales finales.
7. Si `other` cubre decisiones de aceptación/revocación de objetos no-challenge o si se necesitan tipos más específicos.
8. Ubicación persistente autorizada para B.1 y reconstrucciones; selección del destino para las referencias rotas.
9. Si se autoriza actualizar los informes existentes para corregir la descripción de 24 apariciones frente a 23 pares ausentes.
10. Si se recuperan/proveen v3/v4, aceptaciones faltantes y originales ZIP/HTML/JPG.
11. Qué estándar de independencia y de “aceptación independiente” aplica a R-20, y si B.1 satisface ese estándar. La evidencia disponible no acredita identidad o separación organizacional, ni constituye una aprobación afirmativa; el estado no se cambia aquí.

## 9. Criterios de aceptación para una futura modificación de v7

Una futura corrección documental de v7 no deberá aceptarse hasta cumplir todos estos criterios:

1. Declara si se adopta A, B o C, define “apertura activa” y fija cardinalidad por scope sin ambigüedad.
2. Enumera el dominio literal vigente de `decision`; distingue hechos heredados de v5 de valores nuevos o no adoptados.
3. Presenta una matriz cerrada `event_kind × decision × tipo de objeto revisado`, con cada par permitido/prohibido y su efecto de proyección.
4. Rechaza explícitamente `challenge_open` terminal, cierre genérico sin resultado, decisiones de aceptación/revocación en tipos incompatibles y `other` usado para eludir los tipos de challenge.
5. Mantiene el cierre exacto por `review_event_id`, el mismo objeto/scope, 0..1 sucesor por apertura, 0..1 predecesor por cierre, append-only y prohibición de ciclos/reapertura.
6. Define determinísticamente la proyección para: una apertura; varias; cierre parcial; resultados rechazo+sostenimiento; revocación concurrente; aperturas concurrentes; cierres concurrentes; sucesión durante apertura. No usa orden temporal para resolver conflictos.
7. Nombra las claves/restricciones estructurales y separa de ellas lo que requiere serialización transaccional por scope/apertura.
8. Si hay aggregate (B), identifica cómo el agregado enumera todas las aperturas/cierres cubiertos y cómo una nueva apertura invalida/reintenta el agregado. Si hay máximo una apertura activa (C), especifica el mecanismo concurrente que lo garantiza pese a ser un estado derivado.
9. Si una revocación ocurre con challenges abiertos, define cómo se terminalizan y asegura que un cierre rechazado nunca restaure una decisión revocada.
10. Alinea diagrama Mermaid, tablas, prosa, ejemplos, pruebas y matriz R-01–R-35; los enlaces relativos deben resolver en la ubicación aprobada.
11. Añade escenarios negativos y concurrentes con resultados esperados para cada caso de §3 y §4. Distingue cobertura documental de pruebas ejecutadas en una futura implementación.
12. Deja al responsable determinar si la revisión separada documentada en B.1 satisface el estándar de independencia de R-20. Solo si esa condición se aprueba expresamente podrá una futura revisión de la matriz cambiar el estado; deberá citar B.1 y aclarar que no aprueba implementación ni runtime. La sola existencia o cita de B.1 no cierra R-20.
13. Conserva sin cambios datos, claims, eventos, IDs y documentos históricos anteriores; ninguna corrección documental puede reinterpretar o borrar una decisión pasada.

## 10. Cierre de B.2

Esta nota recomienda, pero no aplica, una política de agregación por scope y una validación conjunta de `event_kind`/`decision`. La opción técnica preferida para evaluación es A para challenges y C para coherencia de campos; ambas quedan pendientes de aprobación y de definición exacta de resultados.

Sobre R-20, B.1 aporta evidencia de una revisión documental separada; queda pendiente determinar si satisface el estándar de independencia exigido. Una revisión independiente no equivale por sí sola a una aceptación afirmativa, y ninguna de las dos equivale a aprobación de v7 o de su implementación. La sola existencia o cita de B.1 no permite cerrar R-20. Esta nota no declara R-20 cerrado ni cambia su estado.

No se modificó ningún documento previo ni se habilita una etapa de implementación.
