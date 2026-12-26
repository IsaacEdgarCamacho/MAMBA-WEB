import { parseChordPro } from "../chordpro/parser.js";
import { renderSongPreview } from "../chordpro/song-view.js";
import {
  generateChordPro,
  insertChordAtOffset,
  reconcileChordPositions,
  validateChord,
} from "../chordpro/chord-generator.js";
import { createSongRepository } from "../catalog/repository.factory.js";
import { cloneEditorState, createEditorHistory, getEditorHistoryAction } from "./editor-history.js";
import { createLinesFromText, parseChordProImport, splitMarkedSections, splitPlainTextSections } from "./bulk-import.js";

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
    capo: null,
    status: "draft",
    existingId: null,
    sections: [
      {
        id: cryptoId(),
        type: "verse",
        lines: [{ id: cryptoId(), type: "lyric", text: "", chords: [] }],
      },
    ],
  };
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

function createDraftFromExistingSong(song) {
  try {
    const imported = parseChordProImport(song.chordpro_content, cryptoId);
    return {
      ...imported.metadata,
      observations: "",
      tuning: song.tuning ?? "E A D G B E",
      capo: song.capo ?? null,
      status: song.status ?? "draft",
      existingId: song.id,
      sections: imported.sections,
    };
  } catch {
    return {
      ...createEmptyDraft(),
      title: song.title ?? "",
      artist: song.artist ?? "",
      genre: song.genre ?? "",
      category: song.category ?? "",
      key: song.key ?? "C",
      tuning: song.tuning ?? "E A D G B E",
      capo: song.capo ?? null,
      status: song.status ?? "draft",
      existingId: song.id,
    };
  }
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
  let draft = options.existingSong
    ? createDraftFromExistingSong(options.existingSong)
    : readDraft();
  normalizeDraftLines(draft);
  if (!options.existingSong) draft.existingId = null;
  const repository = options.songRepository ?? createSongRepository();
  const history = createEditorHistory(draft);
  let textHistorySession = false;
  let textHistoryTimer = null;

  container.innerHTML = `
    <div class="song-editor-layout">
      <form class="song-editor-form" novalidate>
        <div class="editor-grid">
          ${renderField("title", "Título", "text", draft.title, true)}
          ${renderField("artist", "Artista", "text", draft.artist, true)}
          ${renderField("genre", "Género", "text", draft.genre)}
          ${renderField("category", "Categoría", "text", draft.category)}
          ${renderField("key", "Tonalidad original", "text", draft.key, true)}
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
        <div class="bulk-import-panel">
          <div class="bulk-import-heading">
            <div>
              <span class="section-kicker">CARGA RÁPIDA</span>
              <h2>Pegar canción completa</h2>
            </div>
            <label>
              <span>Modo</span>
              <select data-bulk-mode>
                <option value="text">Letra completa</option>
                <option value="chordpro">Importar ChordPro</option>
              </select>
            </label>
          </div>
          <textarea
            class="bulk-import-text"
            rows="7"
            data-bulk-text
            placeholder="Pegá aquí la letra completa o el contenido ChordPro..."
          ></textarea>
          <div class="bulk-import-actions" data-bulk-text-actions>
            <label>
              <span>Agregar como</span>
              <select data-bulk-section>
                ${Object.entries(sectionLabels).map(([value, label]) =>
                  `<option value="${value}"${value === "verse" ? " selected" : ""}>${label}</option>`,
                ).join("")}
              </select>
            </label>
            <button class="primary-button" type="button" data-bulk-import>Incorporar bloque</button>
          </div>
          <div class="editor-errors" data-bulk-errors role="alert" hidden></div>
        </div>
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
        <div class="editor-section-list" data-editor-sections></div>
        <div class="editor-actions">
          <button class="secondary-button" type="button" data-preview>Actualizar vista previa</button>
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

  const form = container.querySelector(".song-editor-form");
  bindMetadata(form, draft, container, history, recordTextMutation);
  renderSectionsEditor(container, draft);
  updatePreview(container, draft);
  updateHistoryButtons();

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
    for (const name of ["title", "artist", "genre", "category", "key", "observations", "status"]) {
      const field = form.elements[name];
      if (field) field.value = draft[name] ?? "";
    }
    saveDraft(draft);
    renderSectionsEditor(container, draft);
    updatePreview(container, draft);
    updateHistoryButtons();
  }

  function recordTextMutation() {
    if (!textHistorySession) {
      history.push(draft, selectedEditor);
      textHistorySession = true;
    }
    if (textHistoryTimer) window.clearTimeout(textHistoryTimer);
    textHistoryTimer = window.setTimeout(() => {
      textHistorySession = false;
      textHistoryTimer = null;
      updateHistoryButtons();
    }, 700);
  }

  function restoreHistory(direction) {
    const cursor = selectedEditor ? { ...selectedEditor } : null;
    const state = direction === "undo"
      ? history.undo(draft, cursor)
      : history.redo(draft, cursor);
    if (!state) return;
    replaceDraft(state.draft, state.cursor);
  }

  container.querySelector("[data-undo]").addEventListener("click", () => restoreHistory("undo"));
  container.querySelector("[data-redo]").addEventListener("click", () => restoreHistory("redo"));

  const bulkMode = container.querySelector("[data-bulk-mode]");
  const bulkText = container.querySelector("[data-bulk-text]");
  const bulkSection = container.querySelector("[data-bulk-section]");
  const bulkTextActions = container.querySelector("[data-bulk-text-actions]");
  const bulkImportButton = container.querySelector("[data-bulk-import]");
  const bulkErrors = container.querySelector("[data-bulk-errors]");

  bulkMode.addEventListener("change", () => {
    const chordProMode = bulkMode.value === "chordpro";
    bulkTextActions.hidden = chordProMode;
    bulkText.placeholder = chordProMode
      ? "Pegá aquí el contenido completo ChordPro..."
      : "Pegá aquí la letra completa...";
    bulkImportButton.textContent = chordProMode ? "Importar ChordPro" : "Incorporar bloque";
  });

  bulkImportButton.addEventListener("click", () => {
    const text = bulkText.value;
    if (!text.trim()) {
      bulkErrors.hidden = false;
      bulkErrors.innerHTML = "<strong>No hay contenido para incorporar.</strong>";
      return;
    }

    bulkErrors.hidden = true;
    if (bulkMode.value === "chordpro") {
      try {
        const imported = parseChordProImport(text, cryptoId);
        draft.title = imported.metadata.title;
        draft.artist = imported.metadata.artist;
        draft.genre = imported.metadata.genre;
        draft.category = imported.metadata.category;
        draft.key = imported.metadata.key;
        draft.observations = "";
        draft.sections = imported.sections;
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
      return;
    }

    const section = createOrderedSection("verse", cryptoId, "Letra");
    section.lines = createLinesFromText(text, cryptoId);
    draft.sections.push(section);

    history.push(draft, selectedEditor);
    saveDraft(draft);
    renderSectionsEditor(container, draft);
    updatePreview(container, draft);
    updateHistoryButtons();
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
    restoreHistory(action);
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

  container.querySelector("[data-preview]").addEventListener("click", () => updatePreview(container, draft));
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
      capo: draft.capo ?? null,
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
      successBox.innerHTML = `
        <strong>Canción guardada en Supabase.</strong>
        <p>El estado es <strong>${escapeHTML(saved.status)}</strong>. El contenido ChordPro completo quedó almacenado de forma permanente.</p>
        ${saved.status === "published"
          ? '<p>La canción ya puede consultarse en la biblioteca pública.</p>'
          : '<p>La canción permanece privada hasta que la publiques.</p>'}
      `;
    } catch (error) {
      errorBox.hidden = false;
      errorBox.innerHTML = `<strong>No se pudo guardar la canción.</strong><p>${escapeHTML(error.message)}</p>`;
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
      `${renderSectionCard(
        section,
        sectionIndex,
        sectionIndex === currentDraft.sections.length - 1,
      )}${renderInsertionSlot(sectionIndex + 1)}`,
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

    sectionList.querySelectorAll("[data-insert-section-at]").forEach((button) => {
      button.addEventListener("click", () => {
        const slot = button.closest("[data-insertion-slot]");
        const typeSelect = slot?.querySelector("[data-insert-section-type]");
        const labelInput = slot?.querySelector("[data-insert-section-label]");
        if (!typeSelect) return;
        const type = typeSelect.value;
        const label = labelInput?.value.trim();
        insertOrderedSection(
          currentDraft.sections,
          Number(button.dataset.insertSectionAt),
          type,
          cryptoId,
          label || null,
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

    sectionList.querySelectorAll("[data-section-card]").forEach((card) => {
      card.addEventListener("dragstart", (event) => {
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", card.dataset.sectionCard);
        card.classList.add("editor-section-dragging");
      });
      card.addEventListener("dragend", () => {
        card.classList.remove("editor-section-dragging");
        sectionList.querySelectorAll(".editor-section-drop-target").forEach((item) =>
          item.classList.remove("editor-section-drop-target")
        );
      });
    });

    sectionList.querySelectorAll("[data-section-card]").forEach((card) => {
      card.addEventListener("dragover", (event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        card.classList.add("editor-section-drop-target");
      });
      card.addEventListener("dragleave", () => {
        card.classList.remove("editor-section-drop-target");
      });
      card.addEventListener("drop", (event) => {
        event.preventDefault();
        const sectionId = event.dataTransfer.getData("text/plain");
        const targetId = card.dataset.sectionCard;
        if (!sectionId || sectionId === targetId) return;
        const targetIndex = currentDraft.sections.findIndex((section) => section.id === targetId);
        if (!moveSectionTo(currentDraft.sections, sectionId, targetIndex)) return;
        history.push(currentDraft, selectedEditor);
        saveDraft(currentDraft);
        renderSectionsEditor(editorContainer, currentDraft);
        updatePreview(editorContainer, currentDraft);
        updateHistoryButtons();
      });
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

function updatePreview(container, draft) {
  syncMetadata(container.querySelector(".song-editor-form"), draft);
  const song = { ...draft, key: draft.key || "C" };
  const source = generateChordPro(song);
  const parsed = parseChordPro(source);
  container.querySelector("[data-editor-preview]").innerHTML =
    renderSongPreview(song, parsed.sections);
}

function bindMetadata(form, draft, container, history, recordTextMutation) {
  syncMetadata(form, draft);
  form.querySelectorAll("input, textarea, select").forEach((field) => {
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
  for (const name of ["title", "artist", "genre", "category", "key", "observations"]) {
    const field = form.elements[name];
    if (field) draft[name] = field.value;
  }
  const statusField = form.elements.status;
  if (statusField) draft.status = statusField.value;
}

function validateSong(draft) {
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
  const typeOptions = Object.entries(sectionLabels).map(([value, label]) =>
    `<option value="${value}">${label}</option>`,
  ).join("");
  return `
    <div class="editor-section-insertion" data-insertion-slot>
      <button class="editor-section-insertion-toggle" type="button" data-toggle-insertion aria-expanded="false">
        + Insertar sección aquí
      </button>
      <div class="editor-section-insertion-form" hidden>
        <label>
          <span>Tipo</span>
          <select data-insert-section-type>${typeOptions}</select>
        </label>
        <label>
          <span>Nombre visible</span>
          <input type="text" data-insert-section-label placeholder="Ej.: Verso 2">
        </label>
        <button class="secondary-button" type="button" data-insert-section-at="${index}">
          Insertar
        </button>
      </div>
    </div>
  `;
}

function renderSectionCard(section, sectionIndex, isLastSection = false) {
  const typeOptions = Object.entries(sectionLabels).map(([value, label]) =>
    `<option value="${value}"${section.type === value ? " selected" : ""}>${label}</option>`,
  ).join("");

  const lines = section.lines.map((line, lineIndex) => `
    <div class="editor-line${line.type === "instrumental" ? " editor-line-instrumental" : ""}">
      <div class="editor-line-heading">
        <span>Línea ${lineIndex + 1}</span>
        <button class="text-button" type="button" data-remove-line data-section-id="${section.id}" data-line-id="${line.id}">Eliminar línea</button>
      </div>
      ${line.type === "instrumental"
        ? `<div class="editor-instrumental-label" aria-label="Línea instrumental">
            <span class="section-kicker">Línea instrumental</span>
            <span>Acordes sin letra</span>
          </div>`
        : `<textarea
          class="editor-line-text"
          rows="2"
          data-line-text
          data-section-id="${section.id}"
          data-line-id="${line.id}"
        >${escapeHTML(line.text)}</textarea>`}
      <button
        class="line-chord-toggle"
        type="button"
        data-open-line-chord
        data-section-id="${section.id}"
        data-line-id="${line.id}"
        aria-expanded="false"
      >+ Acorde</button>
      ${renderContextualChordInserter()}
      <div class="chord-chips" data-chord-chips="${line.id}">
        ${renderChordChips(section.id, line)}
      </div>
    </div>
  `).join("");

  const endInserter = isLastSection ? `
    <div class="chord-inserter song-end-inserter">
      <span class="section-kicker">AL FINAL DE LA CANCIÓN</span>
      <label>
        <span>Acorde habitual</span>
        <select data-chord-select>
          <option value="">Elegir…</option>
          ${commonChords.map((chord) => `<option value="${chord}">${chord}</option>`).join("")}
        </select>
      </label>
      <label>
        <span>Acorde personalizado</span>
        <input type="text" data-custom-chord placeholder="Ej.: Cmaj7, Bbm9, C/E" autocomplete="off">
      </label>
      <button class="primary-button" type="button" data-insert-chord data-end-insert="true">Insertar al final</button>
      <button class="secondary-button editor-add-end-line" type="button" data-add-end-line>
        Nueva línea al final
      </button>
    </div>
  ` : "";

  return `
    <article class="editor-section-card" data-section-card="${section.id}" data-section-id="${section.id}" draggable="true">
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
          <button class="text-button" type="button" data-move-section="up" data-section-id="${section.id}"${sectionIndex === 0 ? " disabled" : ""}>↑ Subir</button>
          <button class="text-button" type="button" data-move-section="down" data-section-id="${section.id}"${isLastSection ? " disabled" : ""}>↓ Bajar</button>
        </div>
        <button class="text-button" type="button" data-remove-section data-section-id="${section.id}">Eliminar sección</button>
      </div>
      <div class="editor-lines">${lines}</div>
      ${endInserter}
      <div class="editor-add-line-actions">
        <button class="secondary-button editor-add-line" type="button" data-add-line data-section-id="${section.id}">
          Nueva línea
        </button>
        <button class="secondary-button editor-add-instrumental-line" type="button" data-add-instrumental-line data-section-id="${section.id}">
          + Línea instrumental
        </button>
      </div>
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
