# MAMBA — Auditoría integral del Google Takeout

## Alcance
Se procesó el ZIP `takeout-20261130T234319Z-1-001(1).zip`, sin modificarlo. Se verificó la integridad CRC del ZIP y se extrajeron los bloques de contenido de las páginas HTML de Google Sites.

## Resultado técnico
- 232 archivos en el ZIP.
- 116 páginas HTML.
- 116 imágenes JPG.
- 1.166 bloques de contenido extraídos desde los contenedores de contenido de Google Sites (`.mYVXT`), conservando el texto completo y la posición de cada bloque dentro de su página.
- 1.251 ocurrencias de enlaces YouTube; 743 URLs exactas únicas.
- 21 enlaces externos no YouTube detectados en el contenido.
- 26 grupos de imágenes por hash MD5; hay imágenes repetidas entre carpetas. El hash permite detectar copias idénticas, no determinar por sí solo a qué canción corresponde una imagen.

## Archivos de auditoría
- `Auditoria_Integral_MAMBA_Takeout.xlsx`: resumen, páginas, bloques de texto originales, enlaces YouTube, otros enlaces, imágenes con MD5 y coincidencias exactas de encabezados normalizados.
- `Contenido_Original_MAMBA_por_bloque.jsonl`: una línea JSON por bloque, con archivo fuente, posición, encabezado candidato, texto completo y URLs.

## Interpretación y límites
- El bloque extraído no equivale necesariamente a una canción: puede ser encabezado de artista, título de repertorio, mix, introducción, canción, material didáctico u otro contenido.
- La columna heurística “Posible canción” sirve para priorizar revisión; no es una clasificación musical definitiva.
- Las coincidencias de encabezado son candidatos de repetición, no deduplicaciones. No se fusionaron canciones ni versiones.
- No se normalizaron tonalidades, letras, acordes, nombres de artistas ni títulos.
- Los enlaces YouTube se conservaron por aparición y URL; los 743 enlaces únicos no equivalen a 743 canciones ni a 743 videos necesariamente distintos en términos musicales.
- Las imágenes se inventariaron por ruta y MD5. No se asignaron automáticamente a canciones.
- No se modificó MAMBA-WEB ni se importó contenido al catálogo.

## Próximo paso recomendado
Copilot debe inspeccionar ambos archivos, construir una matriz de clasificación revisable (artista, canción, mix/tanda, contenido formativo, navegación, dudoso), mantener cada aparición vinculada a su archivo y posición, y proponer un mapeo al modelo provisional (`songs`, `songVersions`, `sourceReferences`, `repertoires`, `repertoireEntries`, `sets`, `setEntries`). No debe poblar todavía el catálogo de producción ni fusionar registros dudosos.
