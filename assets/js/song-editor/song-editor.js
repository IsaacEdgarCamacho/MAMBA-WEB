import { parseChordPro } from "../chordpro/parser.js";
import { renderSongPreview } from "../chordpro/song-view.js";
import {
  generateChordPro,
  insertChordAtOffset,
  lineWithChordPro,
  reconcileChordPositions,
  validateChord,
} from "../chordpro/chord-generator.js";
import { createSongRepository } from "../catalog/repository.factory.js";
import { cloneEditorState, createEditorHistory, getEditorHistoryAction } from "./editor-history.js";
import { parseChordProImport, parsePlainTextImport } from "./bulk-import.js";
import {
  applySectionChordEdit,
  findSectionChordRange,
  formatSectionChordText,
  moveChordToOffset,
  moveInstrumentalChord,
  moveInstrumentalChordToIndex,
  parseSectionChordText,
} from "./section-editor.js";

const draftKey = "mamba-song-editor-draft-v1";
let selectedEditor = null;
const sectionLabels = Object.freeze({
  introduction: "Introducción",
  pique: "Pique",
  guitar_solo: "Solo guitarra",
  fuga: "Fuga",
  final_fuga: "Fuga final",
  verse: "Verso",
  chorus: "Estribillo",
  bridge: "Puente",
  outro: "Outro",
  final: "Final",
  custom: "Personalizada",
});
const commonChords = Object.freeze([
  "C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B",
  "Cm", "Dm", "Em", "Fm", "Gm", "Am", "Bm",
  "C7", "D7", "E7", "F7", "G7", "A7", "B7",
  "Cmaj7", "Dmaj7", "Em7", "Am7",
  "Csus2", "Csus4", "Dsus2", "Dsus4", "Gsus4",
  "C/E", "G/B", "Am/C",
]);

export function createEmptyDraft() {
  return {
    title: "",
    artist: "",
    genre: "",
    category: "",
    key: "C",
    observations: "",
    tuning: "E A D G B E",
    capo: 0,
    status: "draft",
    existingId: null,
    sections: [
      {
        id: cryptoId(),
        type: "verse",
        lines: [{ id: cryptoId(), type: "lyric", text: "", chords: [] }],
      },
    ],
    preservedDirectives: [],
  };
}

export function normalizeCapo(value) {
  if (value === null || value === undefined) return 0;
  if (typeof value === "number") return value;
  const text = String(value);
  if (!/^\d+$/.test(text)) return text;
  const capo = Number(text);
  return Number.isSafeInteger(capo) ? capo : text;
}

function readDraft() {
  try {
    const draft = JSON.parse(sessionStorage.getItem(draftKey));
    if (draft?.sections?.length) return draft;
  } catch {
    // Si el borrador no es válido, se inicia uno nuevo.
  }
  return createEmptyDraft();
}

function saveDraft(draft) {
  sessionStorage.setItem(draftKey, JSON.stringify(draft));
}

export function createDraftFromExistingSong(song) {
  const imported = parseChordProImport(song.chordpro_content, cryptoId);
  return {
    ...imported.metadata,
    title: imported.metadata.title || song.title || "",
    artist: imported.metadata.artist || song.artist || "",
    genre: imported.metadata.genre || song.genre || "",
    category: imported.metadata.category || song.category || "",
    key: imported.metadata.key || song.key || "C",
    observations: "",
    tuning: imported.metadata.tuning || song.tuning || "E A D G B E",
    capo: normalizeCapo(imported.metadata.capo ?? song.capo ?? 0),
    status: song.status ?? "draft",
    is_demo: song.is_demo ?? song.demo ?? false,
    existingId: song.id,
    sections: imported.sections,
    preservedDirectives: imported.preservedDirectives,
  };
}

function cryptoId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function moveSection(sections, sectionId, direction) {
  if (!Array.isArray(sections) || !["up", "down"].includes(direction)) return false;
  const fromIndex = sections.findIndex((section) => section.id === sectionId);
  if (fromIndex < 0) return false;
  const toIndex = direction === "up" ? fromIndex - 1 : fromIndex + 1;
  if (toIndex < 0 || toIndex >= sections.length) return false;
  const [section] = sections.splice(fromIndex, 1);
  sections.splice(toIndex, 0, section);
  return true;
}

export function moveSectionTo(sections, sectionId, targetIndex) {
  if (!Array.isArray(sections)) return false;
  const fromIndex = sections.findIndex((section) => section.id === sectionId);
  if (fromIndex < 0) return false;
  const safeIndex = Math.max(0, Math.min(sections.length - 1, Number.isInteger(targetIndex) ? targetIndex : fromIndex));
  if (fromIndex === safeIndex) return false;
  const [section] = sections.splice(fromIndex, 1);
  sections.splice(safeIndex, 0, section);
  return true;
}

export function moveSectionToSlot(sections, sectionId, insertionIndex) {
  if (!Array.isArray(sections)) return false;
  const fromIndex = sections.findIndex((section) => section.id === sectionId);
  if (fromIndex < 0) return false;
  const slot = Math.max(0, Math.min(sections.length, Number.isInteger(insertionIndex) ? insertionIndex : fromIndex));
  const targetIndex = slot > fromIndex ? slot - 1 : slot;
  if (fromIndex === targetIndex) return false;
  const [section] = sections.splice(fromIndex, 1);
  sections.splice(targetIndex, 0, section);
  return true;
}

export function createOrderedSection(type, createId, label = null) {
  const defaultLabels = {
    introduction: "Introducción",
    pique: "Pique",
    guitar_solo: "Solo guitarra",
    fuga: "Fuga",
    final_fuga: "Fuga final",
    verse: "Verso",
    chorus: "Estribillo",
    bridge: "Puente",
    final: "Final",
    outro: "Outro",
    custom: "Sección personalizada",
  };
  return {
    id: createId(),
    type,
    label: label || defaultLabels[type] || "Sección",
    lines: [{ id: createId(), type: "lyric", text: "", chords: [] }],
  };
}

export function insertOrderedSection(sections, index, type, createId, label = null) {
  if (!Array.isArray(sections)) return false;
  const safeIndex = Math.max(0, Math.min(sections.length, Number.isInteger(index) ? index : sections.length));
  sections.splice(safeIndex, 0, createOrderedSection(type, createId, label));
  return true;
}

export function duplicateOrderedSection(sections, sectionId, createId) {
  if (!Array.isArray(sections)) return false;
  const sourceIndex = sections.findIndex((section) => section.id === sectionId);
  if (sourceIndex < 0) return false;
  const duplicate = cloneEditorState(sections[sourceIndex]);
  duplicate.id = createId();
  duplicate.lines = duplicate.lines.map((line) => ({
    ...line,
    id: createId(),
    chords: (line.chords ?? []).map((chord) => ({ ...chord, id: createId() })),
  }));
  sections.splice(sourceIndex + 1, 0, duplicate);
  return true;
}

function normalizeDraftLines(draft) {
  const defaultLabels = {
    introduction: "Introducción",
    pique: "Pique",
    guitar_solo: "Solo guitarra",
    fuga: "Fuga",
    final_fuga: "Fuga final",
    verse: "Verso",
    chorus: "Estribillo",
    bridge: "Puente",
    final: "Final",
    outro: "Outro",
    custom: "Sección personalizada",
  };
  for (const section of draft.sections ?? []) {
    if (!section.id) section.id = cryptoId();
    if (!section.label) section.label = defaultLabels[section.type] || "Sección";
    for (const line of section.lines ?? []) {
      if (line.type !== "instrumental") line.type = "lyric";
      if (!Array.isArray(line.chords)) line.chords = [];
      line.text = typeof line.text === "string" ? line.text : "";
      if (line.type === "instrumental") line.text = "";
      for (const chord of line.chords) {
        if (!chord.id) chord.id = cryptoId();
        if (typeof chord.offset !== "number") chord.offset = 0;
        if (typeof chord.needsReview !== "boolean") chord.needsReview = false;
      }
    }
  }
}

export function setupSongEditor(container, options = {}) {
  if (options.authState && !options.authState.isAdmin) {
    container.innerHTML = '<div class="empty-state" role="alert"><h3>Acceso administrativo requerido</h3><p>Iniciá sesión para crear o editar canciones.</p></div>';
    return;
  }
  selectedEditor = null;
  let draft;
  try {
    draft = options.existingSong
      ? createDraftFromExistingSong(options.existingSong)
      : readDraft();
  } catch (error) {
    container.innerHTML = `<div class="empty-state" role="alert"><h3>No se puede editar esta canción sin riesgo</h3><p>${escapeHTML(error.message)}</p></div>`;
    return;
  }
  normalizeDraftLines(draft);
  if (!options.existingSong) draft.existingId = null;
  const repository = options.songRepository ?? createSongRepository();
  const history = createEditorHistory(draft);
  let textHistorySession = false;
  let textHistoryTimer = null;
  let activeSectionDrag = null;
  let plainTextDraft = null;
  let plainHistory = null;
  let plainPositionReviewCount = 0;
  let plainPositionConfirmed = false;

  container.innerHTML = `
    <div class="song-editor-layout">
      <form class="song-editor-form" novalidate>
        <div class="editor-appearance-entry">
          <button class="secondary-button" type="button" data-appearance-open>Personalizar colores</button>
          <small>Preferencia local de este navegador</small>
        </div>
        <div class="editor-grid">
          ${renderField("title", "Título", "text", draft.title, true)}
          ${renderField("artist", "Artista", "text", draft.artist, true)}
          ${renderField("genre", "Género", "text", draft.genre)}
          ${renderField("category", "Categoría", "text", draft.category)}
          ${renderField("key", "Tonalidad original", "text", draft.key, true)}
          ${renderField("tuning", "Afinación", "text", draft.tuning ?? "E A D G B E")}
          <label class="editor-field">
            <span>Capo (trastes)</span>
            <input
              name="capo"
              type="text"
              inputmode="numeric"
              pattern="[0-9]*"
              value="${escapeHTML(String(draft.capo ?? 0))}"
              autocomplete="off"
            >
          </label>
        </div>
        <label class="editor-field">
          <span>Estado de publicación</span>
          <select name="status" data-editor-status>
            <option value="draft"${draft.status === "draft" ? " selected" : ""}>Borrador</option>
            <option value="published"${draft.status === "published" ? " selected" : ""}>Publicado</option>
            <option value="archived"${draft.status === "archived" ? " selected" : ""}>Archivado</option>
          </select>
        </label>
        <label class="editor-field">
          <span>Observaciones opcionales</span>
          <textarea name="observations" rows="3">${escapeHTML(draft.observations)}</textarea>
        </label>
        <details class="bulk-import-panel">
          <summary class="bulk-import-heading">
            <div>
              <span class="section-kicker">OPCIONAL</span>
              <h2>Importar ChordPro existente</h2>
            </div>
            <span>Desplegar</span>
          </summary>
          <textarea
            class="bulk-import-text"
            rows="7"
            data-bulk-text
            placeholder="Pegá aquí el contenido ChordPro completo..."
          ></textarea>
          <div class="bulk-import-actions">
            <button class="secondary-button" type="button" data-bulk-import>Importar canción</button>
          </div>
          <div class="editor-errors" data-bulk-errors role="alert" hidden></div>
        </details>
        <details class="bulk-import-panel plain-text-import-panel">
          <summary class="bulk-import-heading">
            <div>
              <span class="section-kicker">BORRADOR LOCAL</span>
              <h2>Importar desde texto plano</h2>
            </div>
            <span>Desplegar</span>
          </summary>
          <p class="plain-import-help">Pegá letra, acordes y encabezados instrumentales. La conversión se revisa antes de incorporarla y no guarda en Supabase.</p>
          <textarea
            class="bulk-import-text"
            rows="9"
            data-plain-source
            placeholder="Pegá aquí el contenido original..."
          ></textarea>
          <div class="bulk-import-actions">
            <button class="secondary-button" type="button" data-plain-analyze>Analizar texto</button>
          </div>
          <div class="editor-errors" data-plain-errors role="alert" hidden></div>
          <section class="plain-import-review" data-plain-review hidden aria-live="polite">
            <h3>Revisá la conversión</h3>
            <div class="editor-grid plain-import-metadata">
              <label class="editor-field">
                <span>Título</span>
                <input type="text" data-plain-title autocomplete="off">
              </label>
              <label class="editor-field">
                <span>Artista</span>
                <input type="text" data-plain-artist autocomplete="off">
              </label>
            </div>
            <p class="plain-import-warning" data-plain-warning role="status" hidden></p>
            <div class="plain-import-sections" data-plain-sections></div>
            <div class="plain-import-preview">
              <h4>Vista previa interactiva</h4>
              <p>Arrastrá un acorde para corregir su posición; los cambios se reflejan en la notación y en ChordPro.</p>
              <div class="bulk-import-actions">
                <button class="text-button" type="button" data-plain-undo disabled>Deshacer</button>
                <button class="text-button" type="button" data-plain-redo disabled>Rehacer</button>
              </div>
              <div data-plain-preview></div>
            </div>
            <label class="plain-import-confirm" data-plain-confirm-wrap hidden>
              <input type="checkbox" data-plain-confirm>
              <span>Confirmo que revisé las posiciones de acordes señaladas.</span>
            </label>
            <p class="plain-import-status" data-plain-status role="status"></p>
            <div class="bulk-import-actions">
              <button class="primary-button" type="button" data-plain-accept disabled>Incorporar al editor</button>
              <button class="text-button" type="button" data-plain-cancel>Cancelar revisión</button>
            </div>
          </section>
        </details>
        <div class="editor-sections-header">
          <div>
            <span class="section-kicker">LETRA Y ACORDES</span>
            <h2>Secciones</h2>
          </div>
          <div class="editor-history-actions">
            <button class="text-button" type="button" data-undo title="Deshacer (Ctrl+Z)" disabled>Deshacer</button>
            <button class="text-button" type="button" data-redo title="Rehacer (Ctrl+Y o Ctrl+Shift+Z)" disabled>Rehacer</button>
            <button class="secondary-button" type="button" data-add-section>Agregar sección</button>
          </div>
        </div>
        <div class="editor-chord-toolbar" data-editor-chord-toolbar>
          <span class="editor-chord-status" data-editor-chord-status aria-live="polite">Elegí un acorde o una posición en la letra o en la vista previa.</span>
          <label>
            <span>Acorde habitual</span>
            <select data-editor-chord-select>
              <option value="">Seleccionar…</option>
              ${commonChords.map((chord) => `<option value="${chord}">${chord}</option>`).join("")}
            </select>
          </label>
          <label>
            <span>Otro acorde</span>
            <input type="text" data-editor-chord-custom placeholder="Ej.: E-, C/E" autocomplete="off">
          </label>
          <button class="secondary-button" type="button" data-editor-chord-apply>Insertar acorde</button>
          <button class="text-button" type="button" data-editor-chord-left aria-label="Mover acorde a la izquierda" title="Mover acorde a la izquierda" hidden>←</button>
          <button class="text-button" type="button" data-editor-chord-right aria-label="Mover acorde a la derecha" title="Mover acorde a la derecha" hidden>→</button>
          <button class="text-button" type="button" data-editor-chord-remove hidden>Eliminar acorde</button>
        </div>
        <div class="editor-section-list" data-editor-sections></div>
        <div class="editor-actions">
          <button class="primary-button" type="submit">${draft.existingId ? "Guardar cambios" : "Guardar canción"}</button>
        </div>
        <div class="editor-errors" data-editor-errors role="alert" hidden></div>
        <div class="editor-success" data-editor-success role="status" hidden></div>
      </form>
      <aside class="song-editor-preview">
        <h2>Vista previa</h2>
        <div data-editor-preview></div>
      </aside>
    </div>
  `;

  const editorPreview = container.querySelector("[data-editor-preview]");
  container.querySelector(".song-editor-layout").prepend(
    editorPreview.closest(".song-editor-preview"),
  );
  const form = container.querySelector(".song-editor-form");
  bindMetadata(form, draft, container, history, recordTextMutation);
  renderSectionsEditor(container, draft);
  updatePreview(container, draft);
  updateChordTools(container, draft);
  updateHistoryButtons();
  if (container.editorPreviewClickHandler) {
    container.removeEventListener("click", container.editorPreviewClickHandler);
    editorPreview.removeEventListener("click", container.editorPreviewClickHandler);
  }

  function selectPreviewChord(chordButton) {
    const section = findSection(draft, chordButton.dataset.sectionId);
    const line = section?.lines.find((item) => item.id === chordButton.dataset.lineId);
    if (!section || !line) return false;
    const chordIndex = Number(chordButton.dataset.chordIndex);
    const lineIndex = section.lines.indexOf(line);
    const lineStart = section.lines.slice(0, lineIndex).reduce(
      (offset, item) => offset + lineWithChordPro(item).length + 1,
      0,
    );
    const chordMatch = [...lineWithChordPro(line).matchAll(/\[([^\]]+)\]/g)][chordIndex];
    const chord = [...line.chords].sort((a, b) => a.offset - b.offset)[chordIndex];
    if (!chordMatch || !chord) return false;
    selectedEditor = {
      sectionId: section.id,
      lineId: line.id,
      chordId: chord.id,
      offset: lineStart + chordMatch.index,
    };
    editorPreview.querySelectorAll("[data-preview-chord]").forEach((button) => {
      const selected = button.dataset.sectionId === section.id
        && button.dataset.lineId === line.id
        && Number(button.dataset.chordIndex) === chordIndex;
      button.classList.toggle("is-selected", selected);
      button.setAttribute("aria-pressed", String(selected));
    });
    updateChordTools(container, draft);
    return true;
  }

  container.editorPreviewClickHandler = (event) => {
    const chordButton = event.target.closest("[data-preview-chord]");
    if (chordButton) {
      event.preventDefault();
      event.stopPropagation();
      selectPreviewChord(chordButton);
      return;
    }

    const previewLine = event.target.closest("[data-preview-line]");
    if (!previewLine) return;
    const section = findSection(draft, previewLine.dataset.sectionId);
    const line = section?.lines.find((item) => item.id === previewLine.dataset.lineId);
    const textarea = container.querySelector(
      `[data-section-text][data-section-id="${CSS.escape(previewLine.dataset.sectionId)}"]`,
    );
    if (!section || !line || !textarea) return;

    const lineIndex = section.lines.indexOf(line);
    const lineStart = section.lines.slice(0, lineIndex).reduce(
      (offset, item) => offset + lineWithChordPro(item).length + 1,
      0,
    );
    const textTarget = event.target.closest("[data-preview-text]");
    const visibleOffset = line.type === "instrumental"
      ? lineWithChordPro(line).length
      : getPreviewCaretOffset(textTarget, event);
    const markupOffset = getMarkupOffsetForText(line, visibleOffset);
    textarea.focus();
    textarea.setSelectionRange(lineStart + markupOffset, lineStart + markupOffset);
    selectedEditor = {
      sectionId: section.id,
      lineId: line.id,
      chordId: null,
      offset: lineStart + markupOffset,
    };
    updateChordTools(container, draft);
  };
  editorPreview.addEventListener("click", container.editorPreviewClickHandler);

  const commitChordDrop = (drag) => {
    const section = findSection(draft, drag.sectionId);
    const line = section?.lines.find((item) => item.id === drag.lineId);
    const chord = line?.chords.find((item) => item.id === drag.chordId);
    if (!section || !line || !chord || drag.targetOffset === null) return false;
    const moved = line.type === "instrumental"
      ? moveInstrumentalChordToIndex(line, chord.id, drag.targetOffset)
      : moveChordToOffset(line, chord.id, drag.targetOffset);
    if (!moved) return false;
    selectedEditor = {
      sectionId: section.id,
      lineId: line.id,
      chordId: chord.id,
      offset: findSectionChordRange(section, chord.id)?.start ?? 0,
    };
    const textarea = container.querySelector(
      `[data-section-text][data-section-id="${CSS.escape(section.id)}"]`,
    );
    if (textarea) textarea.value = formatSectionChordText(section);
    history.push(draft, selectedEditor);
    saveDraft(draft);
    updatePreview(container, draft);
    updateChordTools(container, draft);
    updateHistoryButtons();
    return true;
  };

  if (container.editorChordPointerController) {
    container.editorChordPointerController.destroy();
  }
  container.editorChordPointerController = createChordPreviewDragController(
    editorPreview,
    (button) => {
      const section = findSection(draft, button.dataset.sectionId);
      const line = section?.lines.find((item) => item.id === button.dataset.lineId);
      const chord = [...(line?.chords ?? [])].sort((a, b) => a.offset - b.offset)[
        Number(button.dataset.chordIndex)
      ];
      return section && line && chord
        ? { sectionId: section.id, lineId: line.id, chordId: chord.id, section, line, chord }
        : null;
    },
    commitChordDrop,
    selectPreviewChord,
  );
  container.editorChordPointerController.bind();

  const chordSelect = container.querySelector("[data-editor-chord-select]");
  const chordInput = container.querySelector("[data-editor-chord-custom]");
  const applyChordButton = container.querySelector("[data-editor-chord-apply]");
  const removeChordButton = container.querySelector("[data-editor-chord-remove]");
  const moveChordLeftButton = container.querySelector("[data-editor-chord-left]");
  const moveChordRightButton = container.querySelector("[data-editor-chord-right]");

  chordSelect.addEventListener("change", () => {
    if (chordSelect.value) applyChordAction(chordSelect.value);
  });
  chordInput.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    applyChordAction(chordInput.value);
  });
  applyChordButton.addEventListener("click", () => {
    applyChordAction(chordInput.value.trim() || chordSelect.value);
  });
  removeChordButton.addEventListener("click", () => applyChordAction(null));
  moveChordLeftButton.addEventListener("click", () => moveSelectedChord("left"));
  moveChordRightButton.addEventListener("click", () => moveSelectedChord("right"));

  function applyChordAction(name) {
    if (name !== null && !validateChord(name.trim())) {
      showEditorError(container, "Ingresá un acorde válido, por ejemplo C, Am, G7, Cmaj7, Csus4 o C/E.");
      return;
    }
    const section = selectedEditor && findSection(draft, selectedEditor.sectionId);
    const textarea = section && container.querySelector(
      `[data-section-text][data-section-id="${CSS.escape(section.id)}"]`,
    );
    if (!section || !textarea) {
      showEditorError(container, "Seleccioná una posición en la letra o en la vista previa.");
      return;
    }

    if (name === null && !findSectionChordRange(section, selectedEditor.chordId)) {
      showEditorError(container, "Seleccioná un acorde para eliminarlo.");
      return;
    }

    const hasTextareaFocus = textarea === document.activeElement;
    const offset = selectedEditor.chordId
      ? 0
      : (hasTextareaFocus ? textarea.selectionStart : selectedEditor.offset)
      ?? Number(textarea.dataset.cursorOffset ?? 0);
    const edit = applySectionChordEdit(
      section,
      { chordId: selectedEditor.chordId, offset },
      name === null ? null : name.trim(),
      cryptoId,
    );
    if (!edit) {
      showEditorError(container, "No se pudo aplicar el cambio al acorde seleccionado.");
      return;
    }
    Object.assign(section, edit.section);
    textarea.value = formatSectionChordText(section);
    textarea.setSelectionRange(edit.selectionStart, edit.selectionEnd);
    textarea.dispatchEvent(new Event("input", { bubbles: true }));
    textarea.focus();
    hideEditorError(container);
  }

  function moveSelectedChord(direction) {
    const section = selectedEditor && findSection(draft, selectedEditor.sectionId);
    const line = section?.lines.find((item) => item.id === selectedEditor.lineId);
    const chord = line?.chords.find((item) => item.id === selectedEditor.chordId);
    if (!section || !line || !chord) return;
    const moved = line.type === "instrumental"
      ? moveInstrumentalChord(line, chord.id, direction)
      : moveChordToOffset(line, chord.id, chord.offset + (direction === "left" ? -1 : 1));
    if (!moved) return;
    selectedEditor.offset = findSectionChordRange(section, chord.id)?.start ?? 0;
    const textarea = container.querySelector(
      `[data-section-text][data-section-id="${CSS.escape(section.id)}"]`,
    );
    if (textarea) textarea.value = formatSectionChordText(section);
    history.push(draft, selectedEditor);
    saveDraft(draft);
    updatePreview(container, draft);
    updateChordTools(container, draft);
    updateHistoryButtons();
  }

  function updateHistoryButtons() {
    const undoButton = container.querySelector("[data-undo]");
    const redoButton = container.querySelector("[data-redo]");
    if (undoButton) undoButton.disabled = !history.canUndo();
    if (redoButton) redoButton.disabled = !history.canRedo();
  }

  function replaceDraft(restoredDraft, cursor = null) {
    const restored = cloneEditorState(restoredDraft);
    for (const key of Object.keys(draft)) delete draft[key];
    Object.assign(draft, restored);
    selectedEditor = cursor ? { ...cursor } : null;
    for (const name of ["title", "artist", "genre", "category", "key", "tuning", "observations", "status"]) {
      const field = form.elements[name];
      if (field) field.value = draft[name] ?? "";
    }
    if (form.elements.capo) form.elements.capo.value = String(draft.capo ?? 0);
    saveDraft(draft);
    renderSectionsEditor(container, draft);
    updatePreview(container, draft);
    updateHistoryButtons();
  }

  function recordTextMutation() {
    if (!textHistorySession) {
      history.push(draft, selectedEditor);
      textHistorySession = true;
    } else {
      history.updateCurrent(draft);
    }
    updateHistoryButtons();
    if (textHistoryTimer) window.clearTimeout(textHistoryTimer);
    textHistoryTimer = window.setTimeout(() => {
      textHistorySession = false;
      textHistoryTimer = null;
      updateHistoryButtons();
    }, 700);
  }

  function restoreHistory(direction) {
    textHistorySession = false;
    if (textHistoryTimer) {
      window.clearTimeout(textHistoryTimer);
      textHistoryTimer = null;
    }
    const cursor = selectedEditor ? { ...selectedEditor } : null;
    const state = direction === "undo"
      ? history.undo(draft, cursor)
      : history.redo(draft, cursor);
    if (!state) return;
    replaceDraft(state.draft, state.cursor);
  }

  container.querySelector("[data-undo]").addEventListener("click", () => restoreHistory("undo"));
  container.querySelector("[data-redo]").addEventListener("click", () => restoreHistory("redo"));

  const bulkText = container.querySelector("[data-bulk-text]");
  const bulkImportButton = container.querySelector("[data-bulk-import]");
  const bulkErrors = container.querySelector("[data-bulk-errors]");

  bulkImportButton.addEventListener("click", () => {
    const text = bulkText.value;
    if (!text.trim()) {
      bulkErrors.hidden = false;
      bulkErrors.innerHTML = "<strong>No hay contenido para incorporar.</strong>";
      return;
    }

    bulkErrors.hidden = true;
    try {
      const imported = parseChordProImport(text, cryptoId);
      draft.title = imported.metadata.title;
      draft.artist = imported.metadata.artist;
      draft.genre = imported.metadata.genre;
      draft.category = imported.metadata.category;
      draft.key = imported.metadata.key;
      draft.tuning = imported.metadata.tuning || "E A D G B E";
      draft.capo = normalizeCapo(imported.metadata.capo);
      draft.observations = "";
      draft.sections = imported.sections;
      draft.preservedDirectives = imported.preservedDirectives;
      history.push(draft, selectedEditor);
      saveDraft(draft);
      replaceDraft(draft);
      bulkText.value = "";
      bulkErrors.hidden = true;
    } catch (error) {
      bulkErrors.hidden = false;
      bulkErrors.innerHTML = `<strong>No se pudo importar.</strong><p>${escapeHTML(error.message)}</p>`;
      bulkText.focus();
    }
  });

  const plainSource = container.querySelector("[data-plain-source]");
  const plainAnalyzeButton = container.querySelector("[data-plain-analyze]");
  const plainErrors = container.querySelector("[data-plain-errors]");
  const plainReview = container.querySelector("[data-plain-review]");
  const plainTitle = container.querySelector("[data-plain-title]");
  const plainArtist = container.querySelector("[data-plain-artist]");
  const plainSections = container.querySelector("[data-plain-sections]");
  const plainPreview = container.querySelector("[data-plain-preview]");
  const plainWarning = container.querySelector("[data-plain-warning]");
  const plainConfirmWrap = container.querySelector("[data-plain-confirm-wrap]");
  const plainConfirm = container.querySelector("[data-plain-confirm]");
  const plainStatus = container.querySelector("[data-plain-status]");
  const plainAcceptButton = container.querySelector("[data-plain-accept]");
  const plainUndoButton = container.querySelector("[data-plain-undo]");
  const plainRedoButton = container.querySelector("[data-plain-redo]");

  plainAnalyzeButton.addEventListener("click", () => {
    try {
      const imported = parsePlainTextImport(plainSource.value, cryptoId);
      plainTextDraft = {
        ...cloneEditorState(draft),
        title: imported.metadata.title || draft.title,
        artist: imported.metadata.artist || draft.artist,
        sections: imported.sections,
      };
      plainHistory = createEditorHistory(plainTextDraft);
      plainPositionReviewCount = imported.sections
        .flatMap((section) => section.lines)
        .flatMap((line) => line.chords)
        .filter((chord) => chord.needsReview).length;
      plainPositionConfirmed = false;
      plainTitle.value = plainTextDraft.title ?? "";
      plainArtist.value = plainTextDraft.artist ?? "";
      plainConfirm.checked = false;
      plainConfirmWrap.hidden = plainPositionReviewCount === 0;
      plainWarning.hidden = plainPositionReviewCount === 0;
      plainWarning.textContent = plainPositionReviewCount > 0
        ? `${plainPositionReviewCount} posiciones se estimaron a partir del espaciado. Revisalas en la vista previa y en la notación editable.`
        : "";
      plainErrors.hidden = true;
      plainReview.hidden = false;
      renderPlainTextSections();
      renderPlainTextPreview();
      updatePlainHistoryButtons();
      updatePlainImportStatus();
    } catch (error) {
      plainTextDraft = null;
      plainHistory = null;
      plainReview.hidden = true;
      plainErrors.hidden = false;
      plainErrors.innerHTML = `<strong>No se pudo analizar.</strong><p>${escapeHTML(error.message)}</p>`;
      plainSource.focus();
    }
  });

  function renderPlainTextSections() {
    if (!plainTextDraft) return;
    plainSections.innerHTML = plainTextDraft.sections.map((section, index) => {
      const options = Object.entries(sectionLabels).map(([type, label]) =>
        `<option value="${type}"${section.type === type ? " selected" : ""}>${escapeHTML(label)}</option>`
      ).join("");
      return `
        <article class="editor-section-card plain-import-section-card">
          <div class="plain-import-section-heading">
            <h4>Sección ${index + 1}</h4>
            <label class="editor-field">
              <span>Tipo</span>
              <select data-plain-section-type data-section-id="${escapeHTML(section.id)}">${options}</select>
            </label>
            <label class="editor-field">
              <span>Nombre</span>
              <input type="text" data-plain-section-label data-section-id="${escapeHTML(section.id)}" value="${escapeHTML(section.label ?? "")}" autocomplete="off">
            </label>
          </div>
          <label class="editor-field plain-import-section-content">
            <span>Letra y acordes (editá [acorde] para corregir su posición)</span>
            <textarea class="editor-section-text" rows="4" data-plain-section-text data-section-id="${escapeHTML(section.id)}">${escapeHTML(formatSectionChordText(section))}</textarea>
          </label>
        </article>
      `;
    }).join("");

    plainSections.querySelectorAll("[data-plain-section-type]").forEach((select) => {
      select.addEventListener("change", () => {
        const section = findSection(plainTextDraft, select.dataset.sectionId);
        if (!section) return;
        section.type = select.value;
        if (section.type !== "custom") {
          section.label = sectionLabels[section.type] ?? section.label;
          const labelInput = plainSections.querySelector(
            `[data-plain-section-label][data-section-id="${CSS.escape(section.id)}"]`,
          );
          if (labelInput) labelInput.value = section.label;
        }
        plainHistory?.updateCurrent(plainTextDraft);
        renderPlainTextPreview();
      });
    });

    plainSections.querySelectorAll("[data-plain-section-label]").forEach((input) => {
      input.addEventListener("input", () => {
        const section = findSection(plainTextDraft, input.dataset.sectionId);
        if (!section) return;
        section.label = input.value;
        plainHistory?.updateCurrent(plainTextDraft);
        renderPlainTextPreview();
      });
    });

    plainSections.querySelectorAll("[data-plain-section-text]").forEach((textarea) => {
      textarea.addEventListener("input", () => {
        const section = findSection(plainTextDraft, textarea.dataset.sectionId);
        if (!section) return;
        Object.assign(section, parseSectionChordText(section, textarea.value, cryptoId));
        plainHistory?.updateCurrent(plainTextDraft);
        refreshPlainPositionReviewCount();
        renderPlainTextPreview();
      });
    });
  }

  function renderPlainTextPreview() {
    if (!plainTextDraft) return;
    const source = generateChordPro(plainTextDraft);
    plainPreview.innerHTML = renderSongPreview(
      plainTextDraft,
      parseChordPro(source).sections,
      { interactive: true },
    );
    plainChordDragController?.bind();
  }

  function updatePlainImportStatus() {
    if (!plainTextDraft) return;
    plainTextDraft.title = plainTitle.value;
    plainTextDraft.artist = plainArtist.value;
    plainHistory?.updateCurrent(plainTextDraft);
    const missingMetadata = !plainTitle.value.trim() || !plainArtist.value.trim();
    const requiresConfirmation = plainPositionReviewCount > 0 && !plainPositionConfirmed;
    plainStatus.textContent = missingMetadata
      ? "Completá el título y el artista para incorporar el borrador."
      : requiresConfirmation
        ? "Revisá las posiciones estimadas y confirmá la revisión."
        : "Listo para incorporar al editor. El guardado definitivo sigue siendo manual.";
    plainAcceptButton.disabled = missingMetadata || requiresConfirmation;
    renderPlainTextPreview();
  }

  plainTitle.addEventListener("input", updatePlainImportStatus);
  plainArtist.addEventListener("input", updatePlainImportStatus);
  plainConfirm.addEventListener("change", () => {
    plainPositionConfirmed = plainConfirm.checked;
    updatePlainImportStatus();
  });
  plainUndoButton.addEventListener("click", () => restorePlainHistory("undo"));
  plainRedoButton.addEventListener("click", () => restorePlainHistory("redo"));

  function refreshPlainPositionReviewCount() {
    plainPositionReviewCount = plainTextDraft.sections
      .flatMap((section) => section.lines)
      .flatMap((line) => line.chords)
      .filter((chord) => chord.needsReview).length;
    plainConfirmWrap.hidden = plainPositionReviewCount === 0;
    plainWarning.hidden = plainPositionReviewCount === 0;
    if (plainPositionReviewCount === 0) {
      plainPositionConfirmed = false;
      plainConfirm.checked = false;
      plainWarning.textContent = "";
    } else {
      plainWarning.textContent = `${plainPositionReviewCount} posiciones se estimaron a partir del espaciado. Revisalas en la vista previa y en la notación editable.`;
    }
  }

  function updatePlainHistoryButtons() {
    plainUndoButton.disabled = !plainHistory?.canUndo();
    plainRedoButton.disabled = !plainHistory?.canRedo();
  }

  function restorePlainHistory(direction) {
    if (!plainHistory) return;
    const state = direction === "undo"
      ? plainHistory.undo(plainTextDraft)
      : plainHistory.redo(plainTextDraft);
    if (!state) return;
    plainTextDraft = state.draft;
    plainTitle.value = plainTextDraft.title ?? "";
    plainArtist.value = plainTextDraft.artist ?? "";
    plainPositionConfirmed = false;
    plainConfirm.checked = false;
    refreshPlainPositionReviewCount();
    renderPlainTextSections();
    renderPlainTextPreview();
    updatePlainImportStatus();
    updatePlainHistoryButtons();
  }

  function commitPlainChordDrop(drag) {
    const section = findSection(plainTextDraft, drag.sectionId);
    const line = section?.lines.find((item) => item.id === drag.lineId);
    const chord = line?.chords.find((item) => item.id === drag.chordId);
    if (!section || !line || !chord || drag.targetOffset === null) return false;
    const moved = line.type === "instrumental"
      ? moveInstrumentalChordToIndex(line, chord.id, drag.targetOffset)
      : moveChordToOffset(line, chord.id, drag.targetOffset);
    if (!moved) return false;

    const textarea = plainSections.querySelector(
      `[data-plain-section-text][data-section-id="${CSS.escape(section.id)}"]`,
    );
    if (textarea) textarea.value = formatSectionChordText(section);
    plainHistory.push(plainTextDraft);
    refreshPlainPositionReviewCount();
    renderPlainTextPreview();
    updatePlainImportStatus();
    updatePlainHistoryButtons();
    return true;
  }

  function selectPlainPreviewChord(button) {
    plainPreview.querySelectorAll("[data-preview-chord]").forEach((item) => {
      const selected = item.dataset.sectionId === button.dataset.sectionId
        && item.dataset.lineId === button.dataset.lineId
        && item.dataset.chordIndex === button.dataset.chordIndex;
      item.classList.toggle("is-selected", selected);
      item.setAttribute("aria-pressed", String(selected));
    });
  }

  let plainChordDragController = null;
  plainChordDragController = createChordPreviewDragController(
    plainPreview,
    (button) => {
      const section = findSection(plainTextDraft, button.dataset.sectionId);
      const line = section?.lines.find((item) => item.id === button.dataset.lineId);
      const chord = [...(line?.chords ?? [])].sort((a, b) => a.offset - b.offset)[
        Number(button.dataset.chordIndex)
      ];
      return section && line && chord
        ? { sectionId: section.id, lineId: line.id, chordId: chord.id, section, line, chord }
        : null;
    },
    commitPlainChordDrop,
    selectPlainPreviewChord,
  );

  plainReview.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && event.target.matches("input")) event.preventDefault();
  });

  plainReview.addEventListener("click", (event) => {
    if (!plainTextDraft) return;
    const target = event.target;
    const chordButton = target.closest("[data-preview-chord]");
    const previewLine = target.closest("[data-preview-line]");
    if (!chordButton && !previewLine) return;
    event.preventDefault();
    event.stopPropagation();

    const section = findSection(
      plainTextDraft,
      (chordButton ?? previewLine).dataset.sectionId,
    );
    const line = section?.lines.find((item) =>
      item.id === (chordButton ?? previewLine).dataset.lineId
    );
    const textarea = section && plainSections.querySelector(
      `[data-plain-section-text][data-section-id="${CSS.escape(section.id)}"]`,
    );
    if (!section || !line || !textarea) return;

    if (chordButton) {
      selectPlainPreviewChord(chordButton);
      return;
    }

    const lineIndex = section.lines.indexOf(line);
    const lineStart = section.lines.slice(0, lineIndex).reduce(
      (offset, item) => offset + lineWithChordPro(item).length + 1,
      0,
    );
    const textTarget = target.closest("[data-preview-text]");
    const visibleOffset = line.type === "instrumental"
      ? lineWithChordPro(line).length
      : getPreviewCaretOffset(textTarget, event);
    const markupOffset = getMarkupOffsetForText(line, visibleOffset);
    const cursor = lineStart + markupOffset;
    textarea.focus();
    textarea.setSelectionRange(cursor, cursor);
  });

  container.querySelector("[data-plain-cancel]").addEventListener("click", () => {
    plainTextDraft = null;
    plainHistory = null;
    plainReview.hidden = true;
  });

  plainAcceptButton.addEventListener("click", () => {
    if (!plainTextDraft || plainAcceptButton.disabled) return;
    const acceptedDraft = cloneEditorState(plainTextDraft);
    history.push(acceptedDraft, selectedEditor);
    replaceDraft(acceptedDraft);
    updateChordTools(container, draft);
    plainTextDraft = null;
    plainHistory = null;
    plainReview.hidden = true;
  });

  if (container.editorHistoryKeydown) {
    window.removeEventListener("keydown", container.editorHistoryKeydown, true);
  }
  container.editorHistoryKeydown = (event) => {
    const activeView = document.querySelector('[data-view="agregar-cancion"]');
    if (!activeView || activeView.hidden) return;
    const target = event.target;
    if (target !== document.body && !container.contains(target)) return;

    const isMac = navigator.platform.toLowerCase().includes("mac");
    const action = getEditorHistoryAction(event, isMac);
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    if (!plainReview.hidden && plainHistory) restorePlainHistory(action);
    else restoreHistory(action);
  };
  window.addEventListener("keydown", container.editorHistoryKeydown, true);

  container.querySelector("[data-add-section]").addEventListener("click", () => {
    draft.sections.push(createOrderedSection("verse", cryptoId));
    history.push(draft, selectedEditor);
    saveDraft(draft);
    renderSectionsEditor(container, draft);
    updatePreview(container, draft);
    updateHistoryButtons();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    syncMetadata(form, draft);

    const errors = validateSong(draft);
    const errorBox = container.querySelector("[data-editor-errors]");
    const successBox = container.querySelector("[data-editor-success]");
    successBox.hidden = true;

    if (errors.length) {
      errorBox.hidden = false;
      errorBox.innerHTML = `<strong>Revisá estos datos:</strong><ul>${errors.map((error) => `<li>${escapeHTML(error)}</li>`).join("")}</ul>`;
      return;
    }

    errorBox.hidden = true;
    const song = {
      ...draft,
      tuning: draft.tuning ?? "E A D G B E",
      capo: draft.capo ?? 0,
    };
    const chordProSource = generateChordPro(song);
    const submitButton = form.querySelector('[type="submit"]');
    if (submitButton.disabled) return;
    submitButton.disabled = true;

    try {
      const saved = draft.existingId
        ? await repository.updateSong(draft.existingId, {
            ...song,
            chordpro_content: chordProSource,
            status: draft.status,
          })
        : await repository.createSong({
            ...song,
            chordpro_content: chordProSource,
            status: draft.status,
          });

      draft.existingId = saved.id;
      draft.status = saved.status;
      const statusSelect = form.elements.status;
      if (statusSelect) statusSelect.value = saved.status;
      saveDraft(draft);
      sessionStorage.removeItem("mamba-editing-song");

      successBox.hidden = false;
      const persistenceMode = repository.persistenceMode;
      const confirmation = persistenceMode === "supabase"
        ? "Guardado confirmado en Supabase."
        : persistenceMode === "local"
          ? "Guardado localmente."
          : persistenceMode === "simulated"
            ? "Operación simulada confirmada."
            : "Guardado confirmado por el repositorio.";
      const persistenceDetail = persistenceMode === "simulated"
        ? "<p>No se escribió en Supabase; el registro existe solo en la simulación.</p>"
        : persistenceMode === "local"
          ? "<p>El contenido quedó guardado en el repositorio local.</p>"
          : persistenceMode === "supabase"
            ? "<p>El contenido ChordPro quedó almacenado en Supabase.</p>"
            : "<p>El repositorio devolvió la canción guardada.</p>";
      successBox.innerHTML = `
        <strong>${confirmation}</strong>
        <p>El estado es <strong>${escapeHTML(saved.status)}</strong>.</p>
        ${persistenceDetail}
        ${saved.status === "published"
          ? '<p>La canción ya puede consultarse en la biblioteca pública.</p>'
          : '<p>La canción permanece privada hasta que la publiques.</p>'}
      `;
    } catch (error) {
      errorBox.hidden = false;
      const persistenceMode = repository.persistenceMode;
      const failure = persistenceMode === "supabase"
        ? "No se pudo guardar en Supabase."
        : persistenceMode === "local"
          ? "No se pudo guardar localmente."
          : persistenceMode === "simulated"
            ? "Falló la operación simulada."
            : "El repositorio no confirmó el guardado.";
      errorBox.innerHTML = `<strong>${failure}</strong><p>${escapeHTML(error.message)}</p>`;
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = draft.existingId ? "Guardar cambios" : "Guardar canción";
    }
  });

  function renderSectionsEditor(editorContainer, currentDraft) {
    const sectionList = editorContainer.querySelector("[data-editor-sections]");
    sectionList.innerHTML = `
      ${renderInsertionSlot(0)}
      ${currentDraft.sections.map((section, sectionIndex) =>
      `${renderSectionCard(section, sectionIndex, currentDraft.sections.length)}${renderInsertionSlot(sectionIndex + 1)}`,
    ).join("")}`;

    if (selectedEditor) {
      const selectedLine = sectionList.querySelector(
        `[data-line-text][data-section-id="${CSS.escape(selectedEditor.sectionId)}"][data-line-id="${CSS.escape(selectedEditor.lineId)}"]`,
      );
      if (selectedLine) {
        selectedLine.dataset.cursorOffset = String(selectedEditor.offset);
        const activeLine = selectedLine.closest(".editor-line");
        activeLine?.classList.add("editor-line-selected");
        activeLine?.setAttribute("data-line-active", "true");
        sectionList.querySelectorAll(".editor-line-selected").forEach((line) => {
          if (!line.contains(selectedLine)) line.classList.remove("editor-line-selected");
        });
        sectionList.querySelectorAll("[data-line-active='true']").forEach((line) => {
          if (!line.contains(selectedLine)) line.setAttribute("data-line-active", "false");
        });
      }
    }

    sectionList.querySelectorAll("[data-section-type]").forEach((select) => {
      select.addEventListener("change", () => {
        const section = findSection(currentDraft, select.dataset.sectionId);
        const defaultLabels = {
          introduction: "Introducción",
          pique: "Pique",
          guitar_solo: "Solo guitarra",
          fuga: "Fuga",
          final_fuga: "Fuga final",
          verse: "Verso",
          chorus: "Estribillo",
          bridge: "Puente",
          final: "Final",
          outro: "Outro",
          custom: "Sección personalizada",
        };
        section.type = select.value;
        section.label = defaultLabels[section.type] || "Sección";
        history.push(currentDraft, selectedEditor);
        saveDraft(currentDraft);
        if (section.type === "custom") renderSectionsEditor(editorContainer, currentDraft);
        updatePreview(editorContainer, currentDraft);
        updateHistoryButtons();
      });
    });

    sectionList.querySelectorAll("[data-custom-section-label]").forEach((input) => {
      input.addEventListener("input", () => {
        const section = findSection(currentDraft, input.dataset.sectionId);
        section.label = input.value;
        history.push(currentDraft, selectedEditor);
        saveDraft(currentDraft);
        updatePreview(editorContainer, currentDraft);
        updateHistoryButtons();
      });
    });

    sectionList.querySelectorAll("[data-move-section]").forEach((button) => {
      button.addEventListener("click", () => {
        if (!moveSection(currentDraft.sections, button.dataset.sectionId, button.dataset.moveSection)) return;
        history.push(currentDraft, selectedEditor);
        saveDraft(currentDraft);
        renderSectionsEditor(editorContainer, currentDraft);
        updatePreview(editorContainer, currentDraft);
        updateHistoryButtons();
      });
    });

    sectionList.querySelectorAll("[data-duplicate-section]").forEach((button) => {
      button.addEventListener("click", () => {
        if (!duplicateOrderedSection(currentDraft.sections, button.dataset.sectionId, cryptoId)) return;
        history.push(currentDraft, selectedEditor);
        saveDraft(currentDraft);
        renderSectionsEditor(editorContainer, currentDraft);
        updatePreview(editorContainer, currentDraft);
        updateHistoryButtons();
      });
    });

    sectionList.querySelectorAll("[data-insert-section-at]").forEach((button) => {
      button.addEventListener("click", () => {
        insertOrderedSection(
          currentDraft.sections,
          Number(button.dataset.insertSectionAt),
          "verse",
          cryptoId,
        );
        history.push(currentDraft, selectedEditor);
        saveDraft(currentDraft);
        renderSectionsEditor(editorContainer, currentDraft);
        updatePreview(editorContainer, currentDraft);
        updateHistoryButtons();
      });
    });

    sectionList.querySelectorAll("[data-toggle-insertion]").forEach((button) => {
      button.addEventListener("click", () => {
        const slot = button.closest("[data-insertion-slot]");
        const form = slot?.querySelector(".editor-section-insertion-form");
        if (!form) return;
        form.hidden = !form.hidden;
        button.setAttribute("aria-expanded", String(!form.hidden));
      });
    });

    sectionList.querySelectorAll("[data-drag-section]").forEach((handle) => {
      handle.addEventListener("pointerdown", (event) => {
        if (!event.isPrimary || event.button !== 0) return;
        activeSectionDrag = {
          sectionId: handle.dataset.dragSection,
          pointerId: event.pointerId,
          handle,
          startX: event.clientX,
          startY: event.clientY,
          started: false,
        };
        handle.focus({ preventScroll: true });
        handle.setPointerCapture(event.pointerId);
      });

      handle.addEventListener("pointermove", (event) => {
        const drag = activeSectionDrag;
        if (!drag || drag.pointerId !== event.pointerId) return;
        if (!drag.started && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 6) return;

        event.preventDefault();
        drag.started = true;
        drag.handle.closest("[data-section-card]")?.classList.add("editor-section-dragging");
        sectionList.querySelectorAll(".editor-section-insertion-drop-target").forEach((slot) => {
          slot.classList.remove("editor-section-insertion-drop-target");
        });
        document.elementFromPoint(event.clientX, event.clientY)
          ?.closest("[data-insertion-slot]")
          ?.classList.add("editor-section-insertion-drop-target");
      });

      const finishPointerDrag = (event, shouldMove) => {
        const drag = activeSectionDrag;
        if (!drag || drag.pointerId !== event.pointerId) return;
        const targetSlot = drag.started && shouldMove
          ? document.elementFromPoint(event.clientX, event.clientY)?.closest("[data-insertion-slot]")
          : null;
        const insertionIndex = targetSlot ? Number(targetSlot.dataset.insertionSlot) : null;

        if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
        drag.handle.closest("[data-section-card]")?.classList.remove("editor-section-dragging");
        sectionList.querySelectorAll(".editor-section-insertion-drop-target").forEach((slot) => {
          slot.classList.remove("editor-section-insertion-drop-target");
        });
        activeSectionDrag = null;

        if (
          insertionIndex !== null
          && moveSectionToSlot(currentDraft.sections, drag.sectionId, insertionIndex)
        ) {
          history.push(currentDraft, selectedEditor);
          saveDraft(currentDraft);
          renderSectionsEditor(editorContainer, currentDraft);
          updatePreview(editorContainer, currentDraft);
          updateHistoryButtons();
        }
      };

      handle.addEventListener("pointerup", (event) => finishPointerDrag(event, true));
      handle.addEventListener("pointercancel", (event) => finishPointerDrag(event, false));
    });

    sectionList.querySelectorAll("[data-remove-section]").forEach((button) => {
      button.addEventListener("click", () => {
        currentDraft.sections = currentDraft.sections.filter((section) => section.id !== button.dataset.sectionId);
        if (currentDraft.sections.length === 0) {
          currentDraft.sections.push({
            id: cryptoId(),
            type: "verse",
            lines: [{ id: cryptoId(), type: "lyric", text: "", chords: [] }],
          });
        }
        history.push(currentDraft, selectedEditor);
        saveDraft(currentDraft);
        renderSectionsEditor(editorContainer, currentDraft);
        updatePreview(editorContainer, currentDraft);
        updateHistoryButtons();
      });
    });

    sectionList.querySelectorAll("[data-add-line]").forEach((button) => {
      button.addEventListener("click", () => {
        const section = findSection(currentDraft, button.dataset.sectionId);
        const line = { id: cryptoId(), type: "lyric", text: "", chords: [] };
        section.lines.push(line);
        selectedEditor = {
          sectionId: section.id,
          lineId: line.id,
          offset: 0,
        };
        history.push(currentDraft, selectedEditor);
        saveDraft(currentDraft);
        renderSectionsEditor(editorContainer, currentDraft);
        updatePreview(editorContainer, currentDraft);
        updateHistoryButtons();
        editorContainer.querySelector(
          `[data-line-text][data-section-id="${CSS.escape(section.id)}"][data-line-id="${CSS.escape(line.id)}"]`,
        )?.focus();
      });
    });

    sectionList.querySelectorAll("[data-add-instrumental-line]").forEach((button) => {
      button.addEventListener("click", () => {
        const section = findSection(currentDraft, button.dataset.sectionId);
        const line = { id: cryptoId(), type: "instrumental", text: "", chords: [] };
        section.lines.push(line);
        selectedEditor = {
          sectionId: section.id,
          lineId: line.id,
          offset: 0,
        };
        history.push(currentDraft, selectedEditor);
        saveDraft(currentDraft);
        renderSectionsEditor(editorContainer, currentDraft);
        updatePreview(editorContainer, currentDraft);
        updateHistoryButtons();
      });
    });

    sectionList.querySelectorAll("[data-add-end-line]").forEach((button) => {
      button.addEventListener("click", () => {
        const lastSection = currentDraft.sections.at(-1);
        if (!lastSection) return;
        const line = { id: cryptoId(), type: "lyric", text: "", chords: [] };
        lastSection.lines.push(line);
        selectedEditor = {
          sectionId: lastSection.id,
          lineId: line.id,
          offset: 0,
        };
        history.push(currentDraft, selectedEditor);
        saveDraft(currentDraft);
        renderSectionsEditor(editorContainer, currentDraft);
        updatePreview(editorContainer, currentDraft);
        updateHistoryButtons();
        const textarea = editorContainer.querySelector(
          `[data-line-text][data-section-id="${CSS.escape(lastSection.id)}"][data-line-id="${CSS.escape(line.id)}"]`,
        );
        textarea?.focus();
        textarea?.setSelectionRange(0, 0);
      });
    });

    sectionList.querySelectorAll("[data-remove-line]").forEach((button) => {
      button.addEventListener("click", () => {
        const section = findSection(currentDraft, button.dataset.sectionId);
        section.lines = section.lines.filter((line) => line.id !== button.dataset.lineId);
        if (section.lines.length === 0) section.lines.push({ id: cryptoId(), type: "lyric", text: "", chords: [] });
        history.push(currentDraft, selectedEditor);
        saveDraft(currentDraft);
        renderSectionsEditor(editorContainer, currentDraft);
        updatePreview(editorContainer, currentDraft);
        updateHistoryButtons();
      });
    });

    sectionList.querySelectorAll("[data-line-text]").forEach((textarea) => {
      const rememberCursor = () => {
        const cursorOffset = Number.isInteger(textarea.selectionStart)
          ? textarea.selectionStart
          : Number(textarea.dataset.cursorOffset ?? 0);
        textarea.dataset.cursorOffset = String(cursorOffset);
        selectedEditor = {
          sectionId: textarea.dataset.sectionId,
          lineId: textarea.dataset.lineId,
          offset: cursorOffset,
        };
        const activeLine = textarea.closest(".editor-line");
        activeLine?.classList.add("editor-line-selected");
        activeLine?.setAttribute("data-line-active", "true");
        sectionList.querySelectorAll(".editor-line-selected").forEach((line) => {
          if (!line.contains(textarea)) line.classList.remove("editor-line-selected");
        });
        sectionList.querySelectorAll("[data-line-active='true']").forEach((line) => {
          if (!line.contains(textarea)) line.setAttribute("data-line-active", "false");
        });
      };

      textarea.addEventListener("input", () => {
        const section = findSection(currentDraft, textarea.dataset.sectionId);
        const line = section.lines.find((item) => item.id === textarea.dataset.lineId);
        const oldText = line.text;
        line.type = "lyric";
        line.text = textarea.value;
        line.chords = reconcileChordPositions(line.chords, oldText, textarea.value);
        saveDraft(currentDraft);
        rememberCursor();
        recordTextMutation();
        refreshChordChips(editorContainer, currentDraft, section.id, line.id);
        updatePreview(editorContainer, currentDraft);
      });
      textarea.addEventListener("focus", rememberCursor);
      textarea.addEventListener("click", rememberCursor);
      textarea.addEventListener("keyup", rememberCursor);
      textarea.addEventListener("select", rememberCursor);
      textarea.addEventListener("beforeinput", (event) => {
        if (event.inputType === "historyUndo" || event.inputType === "historyRedo") {
          event.preventDefault();
        }
      });
    });

    sectionList.querySelectorAll("[data-section-text]").forEach((textarea) => {
      const rememberSectionCursor = () => {
        const section = findSection(currentDraft, textarea.dataset.sectionId);
        if (!section) return;
        const start = textarea.selectionStart ?? 0;
        const end = textarea.selectionEnd ?? start;
        const selectedChord = findSectionChordAtRange(section, start, end);
        textarea.dataset.cursorOffset = String(start);
        selectedEditor = {
          sectionId: section.id,
          lineId: selectedChord?.lineId ?? null,
          chordId: selectedChord?.chord.id ?? null,
          offset: start,
        };
        updateChordTools(editorContainer, currentDraft);
      };
      textarea.addEventListener("input", () => {
        const section = findSection(currentDraft, textarea.dataset.sectionId);
        if (!section) return;
        const updated = parseSectionChordText(section, textarea.value, cryptoId);
        Object.assign(section, updated);
        saveDraft(currentDraft);
        rememberSectionCursor();
        recordTextMutation();
        updatePreview(editorContainer, currentDraft);
        updateChordTools(editorContainer, currentDraft);
      });
      textarea.addEventListener("focus", rememberSectionCursor);
      textarea.addEventListener("click", rememberSectionCursor);
      textarea.addEventListener("keyup", rememberSectionCursor);
      textarea.addEventListener("select", rememberSectionCursor);
      textarea.addEventListener("beforeinput", (event) => {
        if (event.inputType === "historyUndo" || event.inputType === "historyRedo") {
          event.preventDefault();
        }
      });
    });

    updateChordTools(editorContainer, currentDraft);

    sectionList.querySelectorAll("[data-insert-section-chord]").forEach((button) => {
      button.addEventListener("click", () => {
        const card = button.closest("[data-section-card]");
        const textarea = card?.querySelector("[data-section-text]");
        const custom = card?.querySelector("[data-custom-chord]");
        const name = custom?.value.trim() ?? "";
        if (!textarea || !validateChord(name)) {
          showEditorError(editorContainer, "Ingresá un acorde válido, por ejemplo C, Am, G7, Cmaj7, Csus4 o C/E.");
          return;
        }
        const start = textarea.selectionStart ?? Number(textarea.dataset.cursorOffset ?? 0);
        const end = textarea.selectionEnd ?? start;
        const token = `[${name}]`;
        textarea.setRangeText(token, start, end, "end");
        textarea.dispatchEvent(new Event("input", { bubbles: true }));
        textarea.focus();
        hideEditorError(editorContainer);
      });
    });

    sectionList.querySelectorAll(".contextual-chord-inserter").forEach((inserter) => {
      inserter.addEventListener("mousedown", () => {
        if (!selectedEditor) return;
        const textarea = sectionList.querySelector(
          `[data-line-text][data-section-id="${CSS.escape(selectedEditor.sectionId)}"][data-line-id="${CSS.escape(selectedEditor.lineId)}"]`,
        );
        if (!textarea) return;
        const cursorOffset = Number.isInteger(textarea.selectionStart)
          ? textarea.selectionStart
          : Number(textarea.dataset.cursorOffset ?? selectedEditor.offset);
        textarea.dataset.cursorOffset = String(cursorOffset);
        selectedEditor.offset = cursorOffset;
      });
    });

    sectionList.querySelectorAll("[data-open-line-chord]").forEach((button) => {
      button.addEventListener("click", () => {
        const section = findSection(currentDraft, button.dataset.sectionId);
        const line = section?.lines.find((item) => item.id === button.dataset.lineId);
        const lineElement = button.closest(".editor-line");
        const textarea = lineElement?.querySelector("[data-line-text]");

        sectionList.querySelectorAll(".editor-line[data-chord-open='true']").forEach((openLine) => {
          openLine.setAttribute("data-chord-open", "false");
          openLine.querySelector("[data-open-line-chord]")?.setAttribute("aria-expanded", "false");
        });

        sectionList.querySelectorAll(".editor-line-selected").forEach((selectedLine) => {
          selectedLine.classList.remove("editor-line-selected");
          selectedLine.setAttribute("data-line-active", "false");
        });

        if (!section || !line || !lineElement) return;
        const cursorOffset = line.type === "instrumental"
          ? line.chords.length * 2
          : Number.isInteger(textarea?.selectionStart)
            ? textarea.selectionStart
            : Number(textarea?.dataset.cursorOffset ?? line.text.length);
        const validOffset = line.type === "instrumental"
          ? cursorOffset
          : Number.isInteger(cursorOffset)
            ? Math.max(0, Math.min(line.text.length, cursorOffset))
            : line.text.length;

        selectedEditor = {
          sectionId: section.id,
          lineId: line.id,
          offset: validOffset,
          chordId: undefined,
        };
        if (textarea) textarea.dataset.cursorOffset = String(validOffset);
        lineElement.classList.add("editor-line-selected");
        lineElement.setAttribute("data-line-active", "true");
        lineElement.setAttribute("data-chord-open", "true");
        button.setAttribute("aria-expanded", "true");
      });
    });

    sectionList.querySelectorAll("[data-chord-select]").forEach((select) => {
      select.addEventListener("change", () => {
        const custom = select.closest(".chord-inserter")?.querySelector("[data-custom-chord]");
        if (!custom) return;
        if (select.value) custom.value = select.value;
      });
    });

    sectionList.querySelectorAll("[data-insert-chord]").forEach((button) => {
      button.addEventListener("click", () => {
        const inserter = button.closest(".chord-inserter");
        const custom = inserter?.querySelector("[data-custom-chord]");
        if (!custom) return;
        const name = custom.value.trim();
        if (!validateChord(name)) {
          showEditorError(editorContainer, "Ingresá un acorde válido, por ejemplo C, Am, G7, Cmaj7, Csus4 o C/E.");
          return;
        }

        if (button.dataset.endInsert === "true") {
          const target = getSongEndInsertionTarget(currentDraft, selectedEditor);
          if (!target) return;
          selectedEditor = {
            sectionId: target.sectionId,
            lineId: target.lineId,
            offset: target.offset,
            chordId: undefined,
          };
        } else if (!selectedEditor) {
          showEditorError(editorContainer, "Hacé clic en una línea de letra y ubicá el cursor donde quieras colocar el acorde.");
          return;
        }

        const section = findSection(currentDraft, selectedEditor.sectionId);
        const line = section.lines.find((item) => item.id === selectedEditor.lineId);
        if (!line) return;
        const textarea = sectionList.querySelector(
          `[data-line-text][data-section-id="${CSS.escape(section.id)}"][data-line-id="${CSS.escape(line.id)}"]`,
        );
        if (textarea && button.dataset.endInsert !== "true") {
          selectedEditor.offset = Number(textarea.dataset.cursorOffset ?? selectedEditor.offset);
        }
        if (line.type === "instrumental") {
          if (!selectedEditor.chordId) selectedEditor.offset = line.chords.length * 2;
        } else if (selectedEditor.offset > line.text.length) {
          selectedEditor.offset = line.text.length;
        }
        if (selectedEditor.chordId) {
          const existing = line.chords.find((chord) => chord.id === selectedEditor.chordId);
          if (existing) {
            existing.name = name;
            existing.offset = selectedEditor.offset;
            existing.needsReview = false;
          }
        } else {
          line.chords = insertChordAtOffset(
            line.chords,
            name,
            selectedEditor.offset,
            line.type === "instrumental" ? Number.MAX_SAFE_INTEGER : line.text.length,
          );
        }
        line.chords.sort((a, b) => a.offset - b.offset);
        history.push(currentDraft, selectedEditor);
        saveDraft(currentDraft);
        hideEditorError(editorContainer);
        refreshChordChips(editorContainer, currentDraft, section.id, line.id);
        updatePreview(editorContainer, currentDraft);
        updateHistoryButtons();

        selectedEditor.chordId = undefined;
        if (textarea) {
          const nextOffset = selectedEditor.offset;
          textarea.dataset.cursorOffset = String(nextOffset);
          textarea.focus();
          textarea.setSelectionRange(nextOffset, nextOffset);
        }

        if (!button.dataset.endInsert) {
          const lineElement = button.closest(".editor-line");
          lineElement?.setAttribute("data-chord-open", "false");
          lineElement?.querySelector("[data-open-line-chord]")?.setAttribute("aria-expanded", "false");
        }
      });
    });

    sectionList.querySelectorAll("[data-remove-chord]").forEach((button) => {
      button.addEventListener("click", () => {
        const section = findSection(currentDraft, button.dataset.sectionId);
        const line = section.lines.find((item) => item.id === button.dataset.lineId);
        line.chords = line.chords.filter((chord) => chord.id !== button.dataset.chordId);
        const textarea = sectionList.querySelector(
          `[data-line-text][data-line-id="${CSS.escape(line.id)}"]`,
        );
        selectedEditor = {
          sectionId: section.id,
          lineId: line.id,
          offset: Number(textarea?.dataset.cursorOffset ?? textarea?.selectionStart ?? 0),
        };
        history.push(currentDraft, selectedEditor);
        saveDraft(currentDraft);
        refreshChordChips(editorContainer, currentDraft, section.id, line.id);
        updatePreview(editorContainer, currentDraft);
        updateHistoryButtons();
      });
    });

    sectionList.querySelectorAll("[data-edit-chord]").forEach((button) => {
      button.addEventListener("click", () => {
        const section = findSection(currentDraft, button.dataset.sectionId);
        const line = section.lines.find((item) => item.id === button.dataset.lineId);
        const chord = line.chords.find((item) => item.id === button.dataset.chordId);
        const lineElement = button.closest(".editor-line");
        const custom = lineElement?.querySelector("[data-custom-chord]");
        if (!custom) return;
        custom.value = chord.name;
        lineElement?.classList.add("editor-line-selected");
        lineElement?.setAttribute("data-line-active", "true");
        lineElement?.setAttribute("data-chord-open", "true");
        sectionList.querySelectorAll(".editor-line-selected").forEach((item) => {
          if (item !== lineElement) item.classList.remove("editor-line-selected");
        });
        sectionList.querySelectorAll("[data-chord-open='true']").forEach((item) => {
          if (item !== lineElement) item.setAttribute("data-chord-open", "false");
        });
        selectedEditor = {
          sectionId: section.id,
          lineId: line.id,
          offset: chord.offset,
          chordId: chord.id,
        };
      });
    });
  }

  container.__renderSectionsEditor = () => renderSectionsEditor(container, draft);
  container.__editorHistory = history;
  container.__updateHistoryButtons = updateHistoryButtons;
}

function refreshChordChips(container, draft, sectionId, lineId) {
  const section = findSection(draft, sectionId);
  const line = section?.lines.find((item) => item.id === lineId);
  if (!line) return;
  const host = container.querySelector(`[data-chord-chips="${CSS.escape(lineId)}"]`);
  if (!host) return;
  host.innerHTML = line.chords.length
    ? line.chords.map((chord) =>
      `<span class="chord-chip">
        <button type="button" data-edit-chord data-section-id="${sectionId}" data-line-id="${lineId}" data-chord-id="${chord.id}" title="Editar acorde">${escapeHTML(chord.name)} · pos. ${chord.offset}${chord.needsReview ? " · revisar" : ""}</button>
        <button type="button" data-remove-chord data-section-id="${sectionId}" data-line-id="${lineId}" data-chord-id="${chord.id}" aria-label="Eliminar ${escapeHTML(chord.name)}">×</button>
      </span>`,
    ).join("")
    : line.type === "instrumental"
      ? "<span class=\"chord-chip-empty\">Sin acordes instrumentales</span>"
      : "<span class=\"chord-chip-empty\">Sin acordes en esta línea</span>";

  host.querySelectorAll("[data-remove-chord]").forEach((button) => {
    button.addEventListener("click", () => {
      line.chords = line.chords.filter((chord) => chord.id !== button.dataset.chordId);
      selectedEditor = {
        sectionId,
        lineId,
        offset: 0,
        chordId: undefined,
      };
      const textarea = container.querySelector(
        `[data-line-text][data-line-id="${CSS.escape(lineId)}"]`,
      );
      if (textarea) {
        selectedEditor.offset = Number(textarea.dataset.cursorOffset ?? textarea.selectionStart ?? 0);
      }
      const historyEvent = container.__editorHistory;
      if (historyEvent) historyEvent.push(draft, selectedEditor);
      saveDraft(draft);
      refreshChordChips(container, draft, sectionId, lineId);
      updatePreview(container, draft);
      container.__updateHistoryButtons?.();
    });
  });
  host.querySelectorAll("[data-edit-chord]").forEach((button) => {
    button.addEventListener("click", () => {
      const chord = line.chords.find((item) => item.id === button.dataset.chordId);
      const lineElement = button.closest(".editor-line");
      const custom = lineElement?.querySelector("[data-custom-chord]");
      if (custom) custom.value = chord.name;
      lineElement?.classList.add("editor-line-selected");
      lineElement?.setAttribute("data-line-active", "true");
      lineElement?.setAttribute("data-chord-open", "true");
      const sectionList = container.querySelector("[data-editor-sections]");
      sectionList?.querySelectorAll("[data-chord-open='true']").forEach((item) => {
        if (item !== lineElement) item.setAttribute("data-chord-open", "false");
      });
      selectedEditor = {
        sectionId,
        lineId,
        offset: chord.offset,
        chordId: chord.id,
      };
    });
  });
}

function createChordPreviewDragController(preview, resolveChord, commit, select) {
  let activeDrag = null;
  let boundButtons = [];

  function clearDrag() {
    if (!activeDrag) return;
    activeDrag.guide?.remove();
    activeDrag.ghost?.remove();
    activeDrag.button.classList.remove("preview-chord-dragging");
    activeDrag.button.removeEventListener("pointermove", onPointerMove);
    activeDrag.button.removeEventListener("pointerup", onPointerUp);
    activeDrag.button.removeEventListener("pointercancel", onPointerCancel);
    if (activeDrag.button.hasPointerCapture?.(activeDrag.pointerId)) {
      activeDrag.button.releasePointerCapture(activeDrag.pointerId);
    }
    document.body.classList.remove("chord-pointer-dragging");
    activeDrag = null;
  }

  function updateGhost(event) {
    let ghost = activeDrag.ghost;
    if (!ghost?.isConnected) {
      ghost = document.createElement("span");
      ghost.className = "preview-chord song-chord chord-drag-ghost";
      ghost.setAttribute("aria-hidden", "true");
      ghost.textContent = activeDrag.button.textContent;
      document.body.append(ghost);
      activeDrag.ghost = ghost;
    }
    ghost.style.left = `${event.clientX}px`;
    ghost.style.top = `${event.clientY}px`;
  }

  function updateDropGuide(event) {
    const drag = activeDrag;
    const hovered = document.elementFromPoint(event.clientX, event.clientY);
    const previewLine = hovered?.closest("[data-preview-line]");
    if (
      !previewLine
      || previewLine.dataset.sectionId !== drag.sectionId
      || previewLine.dataset.lineId !== drag.lineId
    ) {
      drag.targetOffset = null;
      drag.guide?.remove();
      drag.guide = null;
      return;
    }

    const instrumental = drag.line.type === "instrumental";
    const textTarget = previewLine.querySelector(
      instrumental ? ".instrumental-chords" : "[data-preview-text]",
    );
    if (!textTarget) return;
    const targetRect = textTarget.getBoundingClientRect();
    let targetOffset;
    let guideLeft;
    if (instrumental) {
      const remainingChords = [...previewLine.querySelectorAll("[data-preview-chord]")]
        .filter((button) => button !== drag.button);
      targetOffset = remainingChords.filter((button) => {
        const rect = button.getBoundingClientRect();
        return event.clientX >= rect.left + rect.width / 2;
      }).length;
      guideLeft = Math.max(
        0,
        Math.min(targetRect.width, event.clientX - targetRect.left),
      );
    } else {
      targetOffset = Math.max(0, Math.min(
        drag.line.text.length,
        getPreviewCaretOffset(textTarget, {
          clientX: event.clientX,
          clientY: targetRect.top + targetRect.height / 2,
        }),
      ));
      guideLeft = getTextCaretOffsetX(textTarget, targetOffset);
    }

    if (!drag.guide?.isConnected || drag.guide.parentElement !== textTarget) {
      drag.guide?.remove();
      drag.guide = document.createElement("span");
      drag.guide.className = "chord-drop-guide";
      drag.guide.setAttribute("aria-hidden", "true");
      textTarget.append(drag.guide);
    }
    drag.guide.style.left = `${guideLeft}px`;
    drag.targetOffset = targetOffset;
  }

  function onPointerDown(event) {
    const button = event.currentTarget;
    if (
      activeDrag
      || event.button !== 0
      || event.isPrimary === false
    ) return;
    const chord = resolveChord(button);
    if (!chord) return;

    event.preventDefault();
    event.stopPropagation();
    activeDrag = {
      ...chord,
      button,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
      targetOffset: null,
      guide: null,
      ghost: null,
    };
    button.addEventListener("pointermove", onPointerMove);
    button.addEventListener("pointerup", onPointerUp);
    button.addEventListener("pointercancel", onPointerCancel);
    button.setPointerCapture(event.pointerId);
  }

  function onPointerMove(event) {
    if (!activeDrag || event.pointerId !== activeDrag.pointerId) return;
    if (
      !activeDrag.moved
      && Math.hypot(
        event.clientX - activeDrag.startX,
        event.clientY - activeDrag.startY,
      ) >= 4
    ) {
      activeDrag.moved = true;
      activeDrag.button.classList.add("preview-chord-dragging");
      document.body.classList.add("chord-pointer-dragging");
    }
    if (!activeDrag.moved) return;
    event.preventDefault();
    event.stopPropagation();
    updateGhost(event);
    updateDropGuide(event);
  }

  function onPointerUp(event) {
    if (!activeDrag || event.pointerId !== activeDrag.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    if (activeDrag.moved) updateDropGuide(event);
    const drag = activeDrag;
    clearDrag();
    if (!drag.moved || !commit(drag)) select(drag.button);
  }

  function onPointerCancel(event) {
    if (!activeDrag || event.pointerId !== activeDrag.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    clearDrag();
  }

  function unbind() {
    for (const button of boundButtons) {
      button.removeEventListener("pointerdown", onPointerDown);
    }
    boundButtons = [];
  }

  return {
    bind() {
      unbind();
      alignPreviewChordButtons(preview);
      boundButtons = [...preview.querySelectorAll("[data-preview-chord]")];
      boundButtons.forEach((button) => {
        button.addEventListener("pointerdown", onPointerDown);
      });
    },
    destroy() {
      clearDrag();
      unbind();
    },
  };
}

function alignPreviewChordButtons(preview) {
  for (const line of preview.querySelectorAll(".aligned-song-line")) {
    const textTarget = line.querySelector("[data-preview-text]");
    const textNode = getPreviewTextNode(textTarget);
    if (!textNode) continue;

    const textRect = textTarget.getBoundingClientRect();
    for (const button of line.querySelectorAll(
      ".aligned-chords [data-preview-chord][data-preview-offset]",
    )) {
      const offset = Number(button.dataset.previewOffset);
      if (!Number.isInteger(offset)) continue;
      const expectedLeft = textRect.left + getTextCaretOffsetX(textTarget, offset);
      const currentLeft = button.getBoundingClientRect().left;
      button.style.transform = `translateX(${expectedLeft - currentLeft}px)`;
    }
  }
}

function updatePreview(container, draft) {
  syncMetadata(container.querySelector(".song-editor-form"), draft);
  const song = { ...draft, key: draft.key || "C" };
  const source = generateChordPro(song);
  const parsed = parseChordPro(source);
  const selectedChord = getSelectedPreviewChord(draft, selectedEditor);
  container.querySelector("[data-editor-preview]").innerHTML =
    renderSongPreview(song, parsed.sections, { interactive: true, selectedChord });
  container.editorChordPointerController?.bind();
}

function getSelectedPreviewChord(draft, selection) {
  if (!selection?.chordId) return null;
  const section = findSection(draft, selection.sectionId);
  const line = section?.lines.find((item) => item.id === selection.lineId);
  if (!section || !line) return null;
  const chordIndex = [...line.chords]
    .sort((left, right) => left.offset - right.offset)
    .findIndex((chord) => chord.id === selection.chordId);
  if (chordIndex < 0) return null;
  return { sectionId: section.id, lineId: line.id, chordIndex };
}

function getPreviewCaretOffset(target, event) {
  const textNode = getPreviewTextNode(target);
  if (!textNode) return 0;
  const position = document.caretPositionFromPoint?.(event.clientX, event.clientY);
  if (position?.offsetNode === textNode) {
    return Math.max(0, Math.min(textNode.length, position.offset));
  }
  const range = document.caretRangeFromPoint?.(event.clientX, event.clientY);
  if (range?.startContainer === textNode) {
    return Math.max(0, Math.min(textNode.length, range.startOffset));
  }
  return getTextOffsetAtX(textNode, event.clientX);
}

function getPreviewTextNode(target) {
  return [...(target?.childNodes ?? [])]
    .find((node) => node.nodeType === Node.TEXT_NODE) ?? null;
}

function getTextOffsetAtX(textNode, clientX) {
  const offsets = [0];
  let offset = 0;
  for (const character of textNode.textContent ?? "") {
    offset += character.length;
    offsets.push(offset);
  }

  const range = document.createRange();
  let closestOffset = 0;
  let closestDistance = Infinity;
  for (const candidate of offsets) {
    range.setStart(textNode, candidate);
    range.collapse(true);
    const distance = Math.abs(range.getBoundingClientRect().left - clientX);
    if (distance < closestDistance) {
      closestDistance = distance;
      closestOffset = candidate;
    }
  }
  return closestOffset;
}

function getTextCaretOffsetX(target, offset) {
  const textNode = getPreviewTextNode(target);
  if (!textNode) return 0;
  const range = document.createRange();
  range.setStart(textNode, Math.max(0, Math.min(textNode.length, offset)));
  range.collapse(true);
  const caret = range.getBoundingClientRect();
  const targetRect = target.getBoundingClientRect();
  return caret.left - targetRect.left;
}

function getMarkupOffsetForText(line, visibleOffset) {
  if (line.type === "instrumental") return lineWithChordPro(line).length;
  let sourceOffset = 0;
  let textOffset = 0;
  for (const chord of [...line.chords].sort((a, b) => a.offset - b.offset)) {
    const chordOffset = Math.max(textOffset, Math.min(line.text.length, chord.offset));
    const lyricLength = chordOffset - textOffset;
    if (visibleOffset <= textOffset + lyricLength) {
      return sourceOffset + Math.max(0, visibleOffset - textOffset);
    }
    sourceOffset += lyricLength + `[${chord.name}]`.length;
    textOffset = chordOffset;
  }
  return sourceOffset + Math.max(0, Math.min(line.text.length, visibleOffset) - textOffset);
}

function findSectionChordAtRange(section, start, end) {
  let lineStart = 0;
  for (const line of section.lines ?? []) {
    const source = lineWithChordPro(line);
    const chords = [...(line.chords ?? [])].sort((a, b) => a.offset - b.offset);
    const matches = [...source.matchAll(/\[([^\]]+)\]/g)];
    for (const [index, chord] of chords.entries()) {
      const match = matches[index];
      if (
        match
        && lineStart + match.index === start
        && lineStart + match.index + match[0].length === end
      ) {
        return { lineId: line.id, chord };
      }
    }
    lineStart += source.length + 1;
  }
  return null;
}

function updateChordTools(container, draft) {
  const status = container.querySelector("[data-editor-chord-status]");
  const select = container.querySelector("[data-editor-chord-select]");
  const input = container.querySelector("[data-editor-chord-custom]");
  const applyButton = container.querySelector("[data-editor-chord-apply]");
  const removeButton = container.querySelector("[data-editor-chord-remove]");
  const moveLeftButton = container.querySelector("[data-editor-chord-left]");
  const moveRightButton = container.querySelector("[data-editor-chord-right]");
  if (!status || !select || !input || !applyButton || !removeButton) return;

  const section = selectedEditor && findSection(draft, selectedEditor.sectionId);
  const line = section?.lines.find((item) => item.id === selectedEditor.lineId);
  const chord = line?.chords.find((item) => item.id === selectedEditor.chordId);
  if (selectedEditor?.chordId && !chord) selectedEditor.chordId = null;
  status.textContent = chord
    ? `Acorde seleccionado: ${chord.name}.`
    : "Elegí un acorde o una posición en la letra o en la vista previa.";
  select.value = chord && commonChords.includes(chord.name) ? chord.name : "";
  if (chord) input.value = commonChords.includes(chord.name) ? "" : chord.name;
  applyButton.textContent = chord ? "Cambiar acorde" : "Insertar acorde";
  removeButton.hidden = !chord;
  if (moveLeftButton) moveLeftButton.hidden = !chord;
  if (moveRightButton) moveRightButton.hidden = !chord;
}

function bindMetadata(form, draft, container, history, recordTextMutation) {
  syncMetadata(form, draft);
  form.querySelectorAll("input[name], textarea[name], select[name]").forEach((field) => {
    field.addEventListener("input", () => {
      syncMetadata(form, draft);
      saveDraft(draft);
      updatePreview(container, draft);
      recordTextMutation();
    });
  });
}

function syncMetadata(form, draft) {
  if (!form) return;
  for (const name of ["title", "artist", "genre", "category", "key", "tuning", "observations"]) {
    const field = form.elements[name];
    if (field) draft[name] = field.value;
  }
  const capoField = form.elements.capo;
  if (capoField) draft.capo = normalizeCapo(capoField.value);
  const statusField = form.elements.status;
  if (statusField) draft.status = statusField.value;
}

export function validateSong(draft) {
  const errors = [];
  if (!draft.title.trim()) errors.push("El título es obligatorio.");
  if (!draft.artist.trim()) errors.push("El artista es obligatorio.");
  if (!draft.key.trim()) errors.push("La tonalidad original es obligatoria.");
  if (!draft.sections.some((section) => section.lines.some((line) =>
    line.type === "instrumental"
      ? (line.chords ?? []).length > 0
      : String(line.text ?? "").trim().length > 0
  ))) {
    errors.push("Agregá al menos una línea de letra o una línea instrumental con acordes.");
  }
  if (draft.key.trim() && !validateChord(draft.key.trim())) {
    errors.push("La tonalidad original no parece un acorde válido.");
  }
  const tuning = String(draft.tuning ?? "");
  if (!tuning.trim()) errors.push("La afinación es obligatoria.");
  if (/[\r\n{}]/.test(tuning)) {
    errors.push("La afinación debe ocupar una sola línea y no contener llaves.");
  }
  if (!Number.isSafeInteger(draft.capo) || draft.capo < 0) {
    errors.push("El capo debe ser un número entero igual o mayor que 0.");
  }
  return errors;
}

function renderField(name, label, type, value, required = false) {
  return `
    <label class="editor-field">
      <span>${escapeHTML(label)}${required ? ' <small>(obligatorio)</small>' : ""}</span>
      <input name="${name}" type="${type}" value="${escapeHTML(value)}"${required ? " required" : ""}>
    </label>
  `;
}

function renderInsertionSlot(index) {
  return `
    <div class="editor-section-insertion" data-insertion-slot="${index}">
      <button class="editor-section-insertion-toggle" type="button" data-insert-section-at="${index}" aria-label="Agregar sección en posición ${index + 1}" title="Agregar sección aquí">
        +
      </button>
    </div>
  `;
}

function renderSectionCard(section, sectionIndex, sectionCount) {
  const typeOptions = Object.entries(sectionLabels).map(([value, label]) =>
    `<option value="${value}"${section.type === value ? " selected" : ""}>${label}</option>`,
  ).join("");
  const text = formatSectionChordText(section);

  return `
    <article class="editor-section-card" data-section-card="${section.id}" data-section-id="${section.id}">
      <div class="editor-section-toolbar">
        <label>
          <span>Sección ${sectionIndex + 1}</span>
          <select data-section-type data-section-id="${section.id}">${typeOptions}</select>
        </label>
        <label class="custom-section-label">
          <span>Nombre visible</span>
          <input type="text" data-custom-section-label data-section-id="${section.id}" value="${escapeHTML(section.label ?? "Sección")}" placeholder="Ej.: Verso 2">
        </label>
        <div class="editor-section-order-actions">
          <button class="editor-section-drag-handle" type="button" data-drag-section="${section.id}" aria-label="Arrastrar para reordenar sección ${sectionIndex + 1}" title="Arrastrar para reordenar">⠿</button>
          <button class="editor-section-move" type="button" data-move-section="up" data-section-id="${section.id}" aria-label="Mover sección ${sectionIndex + 1} hacia arriba" title="Mover arriba"${sectionIndex === 0 ? " disabled" : ""}>↑</button>
          <button class="editor-section-move" type="button" data-move-section="down" data-section-id="${section.id}" aria-label="Mover sección ${sectionIndex + 1} hacia abajo" title="Mover abajo"${sectionIndex === sectionCount - 1 ? " disabled" : ""}>↓</button>
          <button class="text-button" type="button" data-duplicate-section data-section-id="${section.id}">Duplicar</button>
          <button class="text-button" type="button" data-remove-section data-section-id="${section.id}">Eliminar</button>
        </div>
      </div>
      <label class="editor-section-content">
        <span>Letra y acordes</span>
        <textarea
          class="editor-section-text"
          rows="8"
          data-section-text
          data-section-id="${section.id}"
          spellcheck="false"
          aria-label="Letra y acordes de la sección ${sectionIndex + 1}"
        >${escapeHTML(text)}</textarea>
      </label>
    </article>
  `;
}

function renderContextualChordInserter() {
  return `
    <div class="chord-inserter contextual-chord-inserter">
      <label>
        <span>Acorde habitual</span>
        <select data-chord-select>
          <option value="">Elegir…</option>
          ${commonChords.map((chord) => `<option value="${chord}">${chord}</option>`).join("")}
        </select>
      </label>
      <label>
        <span>Acorde personalizado</span>
        <input type="text" data-custom-chord placeholder="Ej.: C, Am, G7, C/E" autocomplete="off">
      </label>
      <button class="primary-button" type="button" data-insert-chord>Insertar</button>
    </div>
  `;
}

function renderChordChips(sectionId, line) {
  if (!line.chords.length) {
    return line.type === "instrumental"
      ? '<span class="chord-chip-empty">Sin acordes instrumentales</span>'
      : '<span class="chord-chip-empty">Sin acordes en esta línea</span>';
  }
  return line.chords.map((chord) => `
    <span class="chord-chip">
      <button type="button" data-edit-chord data-section-id="${sectionId}" data-line-id="${line.id}" data-chord-id="${chord.id}" title="Editar acorde">${escapeHTML(chord.name)} · pos. ${chord.offset}${chord.needsReview ? " · revisar" : ""}</button>
      <button type="button" data-remove-chord data-section-id="${sectionId}" data-line-id="${line.id}" data-chord-id="${chord.id}" aria-label="Eliminar ${escapeHTML(chord.name)}">×</button>
    </span>
  `).join("");
}

function findSection(draft, sectionId) {
  return draft.sections.find((section) => section.id === sectionId);
}

export function getSongEndInsertionTarget(draft, activeSelection = null) {
  const lastSection = draft.sections?.at(-1);
  const lastLine = lastSection?.lines?.at(-1);
  if (!lastSection || !lastLine) return null;

  const activeOffset = activeSelection?.sectionId === lastSection.id
    && activeSelection?.lineId === lastLine.id
    ? Number(activeSelection.offset)
    : lastLine.text.length;

  return {
    sectionId: lastSection.id,
    lineId: lastLine.id,
    offset: Math.max(0, Math.min(lastLine.text.length,
      Number.isInteger(activeOffset) ? activeOffset : lastLine.text.length)),
  };
}

function showEditorError(container, message) {
  const errorBox = container.querySelector("[data-editor-errors]");
  if (!errorBox) return;
  errorBox.hidden = false;
  errorBox.innerHTML = `<strong>No se pudo completar la acción:</strong><p>${escapeHTML(message)}</p>`;
}

function hideEditorError(container) {
  const errorBox = container.querySelector("[data-editor-errors]");
  if (errorBox) errorBox.hidden = true;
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
