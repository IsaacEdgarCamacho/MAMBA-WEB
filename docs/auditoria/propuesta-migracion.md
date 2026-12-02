# Propuesta de migración (para revisión, no importación)

## Estado

Se procesaron 1166 bloques y se contrastaron con el XLSX. Cada aparición conserva `block_id`, `source_file`, `block_position`, `heading_candidate`, URLs y `full_original_text` en [clasificacion-bloques.jsonl](./clasificacion-bloques.jsonl). No se crearon entidades en `assets/js/data.js`, no se modificaron originales, interfaz ni Supabase.

## Mapeo candidato

| Destino | Evidencia fuente | Tratamiento antes de aprobar |
| --- | --- | --- |
| `sourceReferences` | Un bloque por ID/archivo/posición | Una referencia por aparición; conservar texto original, locator e ID fuente. No colapsar. |
| `songs` | Candidatos de título/cuerpo | Crear solo tras revisar identidad; compartir título no basta para fusionar. |
| `songVersions` | Variantes de contenido, tonalidad candidata o arreglo | Relacionar con `songId` solo si hay evidencia; preservar contenido literal y referencias propias. |
| `artists` | Etiquetas y créditos de página | No canonizar hasta resolver atribuciones dudosas. |
| `categories`, `genres` | Etiquetas de páginas temáticas | Mantener candidatas separadas; su significado no quedó confirmado. |
| `sets`, `setEntries` | Páginas `TANDA*` y posiciones originales | Confirmar contenedores/entradas; no inferir canciones de cada bloque. |
| `repertoires`, `repertoireEntries` | Páginas con agrupaciones | Determinar si son repertorios, páginas de artista, índices o categorías. |

## Ampliaciones necesarias antes de cambiar el modelo provisional

1. **Mixes/medleys:** el modelo no expresa de forma explícita un mix y sus componentes ordenados. Evaluar `mixes` + `mixComponents` con posición, o alternativa aprobada. No partir bloques automáticamente.
2. **Enlaces externos:** el XLSX registra 21 apariciones no YouTube. Revisar una representación general que conserve etiqueta, URL exacta y referencia; ver [enlaces-externos.csv](./enlaces-externos.csv).
3. **Imágenes/recursos:** el XLSX lista 116 rutas con MD5. Revisar campo/entidad de medios y no asignar imágenes a canciones por carpeta/hash; ver [inventario-imagenes.csv](./inventario-imagenes.csv).
4. **Trazabilidad:** asegurar que `sourceReferences` conserve ID de bloque, archivo, posición y texto completo aunque varias apariciones luego apunten a una entidad.

Estas necesidades se documentan sin modificar `docs/data-model.md` ni definir PostgreSQL. Los HTML y el ZIP originales no están entre los insumos locales inspeccionados; la revisión actual solo puede validar el JSONL contra el XLSX.

## Secuencia segura

1. Revisar candidatos con el cuerpo completo y los HTML originales.
2. Resolver cada aparición como canción, versión, mix/componente, índice, material didáctico o pendiente.
3. Aprobar las ampliaciones de modelo.
4. Preparar una correspondencia reversible y validar recuentos, referencias y textos antes de cualquier importación.
5. Mantener dudas como pendientes; no inferir por título, primer acorde, nombre de página o coincidencia textual.
