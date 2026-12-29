import { parseChordPro } from "./parser.js";
import { transposeChord, preferFlatsForKey } from "./transposition.js";
import { chordDiagram } from "./chord-diagrams.js";

export function renderSongView(song, source, controls = {}) {
  const parsed = parseChordPro(source);
  const originalKey = parsed.metadata.key || song.key || "C";
  const currentOffset = controls.offset ?? 0;
  const preferFlats = preferFlatsForKey(originalKey);

  return {
    parsed,
    originalKey,
    html: `
      <div class="song-view" data-song-id="${escapeHTML(song.id)}">
        ${song.demo ? '<div class="demo-banner" role="note">Contenido de demostración. No corresponde a una canción real.</div>' : ""}
        <div class="song-header">
          <div>
            <span class="section-kicker">FICHA DE CANCIÓN</span>
            <h1>${escapeHTML(song.title)}</h1>
            <p class="song-artist">${escapeHTML(song.artist)}</p>
          </div>
          <button class="icon-button song-fullscreen" type="button" aria-label="Activar pantalla completa">⛶</button>
        </div>
        <div class="song-tools" aria-label="Herramientas musicales">
          <div class="tool-group">
            <span>Tonalidad</span>
            <button type="button" data-transpose="-1" aria-label="Bajar un semitono">−</button>
            <strong data-current-key>${escapeHTML(transposedKey(originalKey, currentOffset, preferFlats))}</strong>
            <button type="button" data-transpose="1" aria-label="Subir un semitono">+</button>
            <small>Original: ${escapeHTML(originalKey)}</small>
          </div>
          <div class="tool-group">
            <span>Texto</span>
            <button type="button" data-font="-1" aria-label="Reducir tamaño de letra">A−</button>
            <button type="button" data-font="1" aria-label="Aumentar tamaño de letra">A+</button>
          </div>
          <div class="tool-group">
            <button type="button" data-toggle-chords aria-pressed="true">Ocultar acordes</button>
            <button type="button" data-auto-scroll>Iniciar desplazamiento</button>
          </div>
        </div>
        <div class="song-meta">
          ${renderMeta("Afinación", parsed.metadata.tuning || song.tuning)}
          ${renderMeta("Capo", parsed.metadata.capo || song.capo || "Sin capo")}
          ${renderMeta("Género", parsed.metadata.genre || song.genre)}
          ${renderMeta("Categoría", parsed.metadata.category || song.category)}
        </div>
        ${renderUnknownDirectives(parsed.unknownDirectives)}
        <div class="song-layout">
          <article class="song-sheet" data-song-sheet data-font-size="18" data-chords-visible="true">
            ${renderSections(parsed.sections, currentOffset, preferFlats)}
          </article>
          <aside class="chord-diagrams">
            <h2>Diagramas</h2>
            ${renderDiagrams(parsed.sections, currentOffset, preferFlats)}
          </aside>
        </div>
      </div>
    `,
  };
}

export function renderSongPreview(song, sections, options = {}) {
  const title = song.title ? `<h1>${escapeHTML(song.title)}</h1>` : "";
  const artist = song.artist ? `<p>${escapeHTML(song.artist)}</p>` : "";
  const header = title || artist
    ? `<header class="editor-preview-header">${title}${artist}</header>`
    : "";
  return `${header}<article class="song-sheet editor-preview-sheet">${renderSections(sections, 0, false, options)}</article>`;
}

export function renderSections(sections, offset = 0, preferFlats = false, options = {}) {
  const interactive = options.interactive === true;
  let previousSection = null;
  let previousSectionInstance = null;
  let output = "";

  for (const section of sections) {
    const repeatedInstance = section.sectionInstance != null
      && section.sectionInstance !== previousSectionInstance;
    if (section.section && (repeatedInstance || (section.sectionInstance == null && section.section !== previousSection))) {
      output += `<h2 class="song-section">${escapeHTML(section.section)}</h2>`;
      previousSection = section.section;
      previousSectionInstance = section.sectionInstance;
    }

    if (section.lineType === "instrumental" || section.type === "instrumental") {
      const chords = (section.chords ?? [])
        .map((item, index) => interactive
          ? renderPreviewChordButton(
            section,
            index,
            item.chord ?? item.name,
            transposeChord(item.chord ?? item.name, offset, preferFlats),
            options,
          )
          : `<span class="song-chord">${escapeHTML(transposeChord(item.chord ?? item.name, offset, preferFlats))}</span>`);
      if (chords.length === 0) continue;
      output += `
        <div class="instrumental-song-line"${interactive ? previewLineAttributes(section) : ""} aria-label="Línea instrumental">
          <pre class="instrumental-chords">${chords.join("  ")}</pre>
        </div>
      `;
      continue;
    }

    if (section.text === "") {
      output += `<div class="song-spacer"${interactive ? previewLineAttributes(section) : ""}></div>`;
      continue;
    }

    const matches = [...section.text.matchAll(/\[([^\]]+)\]/g)];
    if (matches.length === 0) {
      output += `<div class="plain-song-line"${interactive ? previewLineAttributes(section, true) : ""}>${escapeHTML(section.text)}</div>`;
      continue;
    }

    let lyric = "";
    let cursor = 0;
    const chordPositions = [];
    for (const [chordIndex, match] of matches.entries()) {
      lyric += section.text.slice(cursor, match.index);
      chordPositions.push({
        position: lyric.length,
        chord: transposeChord(match[1], offset, preferFlats),
        originalChord: match[1],
        chordIndex,
      });
      cursor = match.index + match[0].length;
    }
    lyric += section.text.slice(cursor);

    let chordLine = "";
    let lastPosition = 0;
    for (const item of chordPositions) {
      if (item.position <= lastPosition) {
        if (chordLine && !chordLine.endsWith(" ")) chordLine += " ";
      } else {
        chordLine += " ".repeat(item.position - lastPosition);
      }
      chordLine += interactive
        ? renderPreviewChordButton(
          section,
          item.chordIndex,
          item.originalChord,
          item.chord,
          options,
          item.position,
        )
        : `<span class="song-chord">${escapeHTML(item.chord)}</span>`;
      lastPosition = item.position + item.chord.length;
    }

    output += `
      <div class="aligned-song-line"${interactive ? previewLineAttributes(section) : ""} aria-label="${escapeHTML(stripChords(section.text))}">
        <pre class="aligned-chords">${chordLine}</pre>
        <pre class="aligned-lyrics"${interactive ? ' data-preview-text' : ""}>${escapeHTML(lyric)}</pre>
      </div>
    `;
  }

  function previewLineAttributes(section, textTarget = false) {
    return ` data-preview-line data-section-id="${escapeHTML(section.sectionId ?? "")}" data-line-id="${escapeHTML(section.lineId ?? "")}"${textTarget ? " data-preview-text" : ""}`;
  }
  return output;
}

function renderPreviewChordButton(
  section,
  chordIndex,
  originalChord,
  visibleChord,
  options,
  textOffset = null,
) {
  const selectedChord = options.selectedChord;
  const selected = selectedChord?.sectionId === section.sectionId
    && selectedChord?.lineId === section.lineId
    && selectedChord?.chordIndex === chordIndex;
  const selectedClass = selected ? " is-selected" : "";
  const offsetAttribute = Number.isInteger(textOffset)
    ? ` data-preview-offset="${textOffset}"`
    : "";
  return `<button class="preview-chord song-chord${selectedClass}" type="button" draggable="false" data-preview-chord${offsetAttribute} data-section-id="${escapeHTML(section.sectionId ?? "")}" data-line-id="${escapeHTML(section.lineId ?? "")}" data-chord-index="${chordIndex}" aria-pressed="${selected}" title="Seleccionar acorde ${escapeHTML(originalChord)}">${escapeHTML(visibleChord)}</button>`;
}

function renderDiagrams(sections, offset, preferFlats) {
  const chords = new Set();
  for (const section of sections) {
    for (const item of section.chords ?? []) {
      chords.add(transposeChord(item.chord ?? item.name, offset, preferFlats));
    }
    for (const match of section.text.matchAll(/\[([^\]]+)\]/g)) {
      chords.add(transposeChord(match[1], offset, preferFlats));
    }
  }
  if (chords.size === 0) return '<p class="diagram-empty">No hay acordes en esta sección.</p>';
  return [...chords].map(chordDiagram).join("");
}

function transposedKey(key, offset, preferFlats) {
  return transposeChord(key, offset, preferFlats);
}

function renderMeta(label, value) {
  if (!value) return "";
  return `<div><span>${escapeHTML(label)}</span><strong>${escapeHTML(value)}</strong></div>`;
}

function renderUnknownDirectives(directives) {
  if (!directives?.length) return "";
  const items = directives.map((directive) =>
    `<li><code>${escapeHTML(directive.original)}</code></li>`,
  ).join("");
  return `<details class="unknown-directives"><summary>Directivas adicionales</summary><ul>${items}</ul></details>`;
}

function stripChords(line) {
  return line.replace(/\[([^\]]+)\]/g, "");
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}
