# Estadísticas de la auditoría semántica

## Cobertura y trazabilidad

| Métrica | Resultado |
| --- | ---: |
| Bloques en JSONL de entrada | 1166 |
| Filas de bloques en XLSX | 1166 |
| Coincidencia exacta JSONL/XLSX (ID, archivo, posición, encabezado y texto) | 1166 / 1166 |
| Archivos HTML fuente nombrados | 116 |
| ZIP/HTML/JPG originales presentes en los insumos locales | No |
| Caracteres de texto original | 646063 |
| Bloques vacíos | 16 |
| Referencias por bloque | OK |
| Apariciones YouTube en hoja XLSX | 1251 |
| URLs YouTube únicas en hoja XLSX | 743 |
| Apariciones en campo `youtube_urls` del JSONL | 1275 |
| URLs únicas en campo `youtube_urls` del JSONL | 760 |
| Pares archivo/URL adicionales JSONL frente a XLSX | 24 |
| Pares archivo/URL del XLSX ausentes en JSONL | 0 |
| URLs exactas totales | 1296 |
| URLs distintas totales | 771 |
| Enlaces externos según XLSX | 21 |
| Imágenes listadas según XLSX | 116 |

SHA-256 del texto concatenado en orden JSONL (LF entre bloques): `572cadda9132c732f1b3623f52d14d2d66d1e81f3062445cea53cbed105d4334`. La validación posterior compara además cada texto campo a campo.

## Clases primarias provisionales

Todas las filas reciben una clase candidata o estado pendiente; ninguna clasificación automática queda aprobada para importar.

| Clase primaria | Bloques |
| --- | --- |
| didactic_material_or_extraction_gap | 19 |
| heading_or_entity_candidate | 118 |
| index_or_link_list_candidate | 16 |
| mix_or_medley_candidate | 89 |
| navigation_placeholder | 1 |
| set_or_sequence_heading_candidate | 10 |
| song_or_version_content_candidate | 910 |
| unclassified_text_pending | 3 |

## Estado de clasificación

| Estado | Bloques |
| --- | --- |
| pending_classification | 121 |
| pending_source_content | 16 |
| provisional_classification | 1029 |

`provisional_classification` indica señales suficientes para proponer una clase, no una entidad confirmada. Los encabezados breves, texto no resuelto y extracción vacía quedan pendientes.

## Heurística heredada del XLSX

| Valor original de “Posible canción” | Bloques |
| --- | --- |
| Revisar | 128 |
| Sí | 1038 |

La columna “Sí” es heurística, no confirmación semántica.

## Señales literales de cuerpos

| Señal | Bloques | Ocurrencias/líneas |
| --- | --- | --- |
| intro | 576 | 692 |
| progression | 0 | 0 |
| keyboard | 353 | 430 |
| cut | 89 | 103 |
| pique | 276 | 440 |
| fuga | 179 | 198 |
| solo | 249 | 475 |
| observation | 0 | 0 |
| líneas con forma de acorde | 930 | 27994 |

Encabezados repetidos por clave comparativa: **220 grupos / 593 apariciones**. Textos completos exactamente coincidentes: **159 grupos / 353 apariciones**. No se fusionó ninguno.

## Validación de salida

- Filas procesadas: 1166 de 1166.
- Referencia fuente presente por bloque: OK.
- Textos originales fuente contra Excel: 1166 coincidencias exactas.
- La generación mantiene cada campo original del JSONL; se validará texto y URLs tras la escritura.
- La discrepancia entre hojas de enlaces YouTube se documenta sin descartar ni normalizar URLs.
