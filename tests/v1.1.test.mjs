import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

import {
  createSafeSongId,
  generateChordPro,
  insertChordAtOffset,
  lineWithChordPro,
  reconcileChordPositions,
  validateChord,
} from "../assets/js/chordpro/chord-generator.js";
import { parseChordPro } from "../assets/js/chordpro/parser.js";
import { transposeChord } from "../assets/js/chordpro/transposition.js";
import { renderSections, renderSongPreview } from "../assets/js/chordpro/song-view.js";
import { selectPublicSongs } from "../assets/js/data.js";
import { canAccessRoute } from "../assets/js/auth/access-control.js";
import {
  APPEARANCE_DEFAULTS,
  APPEARANCE_STORAGE_KEY,
  createAppearancePreferences,
  isValidHexColor,
  normalizeAppearancePreferences,
} from "../assets/js/appearance-preferences.js";
import { createEditorHistory, cloneEditorState, getEditorHistoryAction } from "../assets/js/song-editor/editor-history.js";
import {
  createLinesFromText,
  parsePlainTextImport,
  parseChordProImport,
  splitMarkedSections,
  splitPlainTextSections,
} from "../assets/js/song-editor/bulk-import.js";
import {
  applySectionChordEdit,
  findSectionChordRange,
  formatSectionChordText,
  moveChordToOffset,
  moveInstrumentalChord,
  moveInstrumentalChordToIndex,
  parseSectionChordText,
} from "../assets/js/song-editor/section-editor.js";
import {
  createDraftFromExistingSong,
  createEmptyDraft,
  getSongEndInsertionTarget,
  normalizeCapo,
  duplicateOrderedSection,
  moveSection,
  moveSectionTo,
  moveSectionToSlot,
  insertOrderedSection,
  createOrderedSection,
  validateSong,
} from "../assets/js/song-editor/song-editor.js";
import {
  createExportMetadata,
  validateChordProExport,
  validateExportMetadata,
  validateUniqueCatalogId,
} from "../assets/js/catalog/local-export-repository.js";

function testIdFactory() {
  let id = 0;
  return () => `plain-import-${++id}`;
}

test("editor export metadata matches the local catalog contract", () => {
  const metadata = createExportMetadata({
    id: "prueba-editor",
    title: "Prueba del editor",
    artist: "MAMBA",
    genre: "Demostración",
    category: "Ejemplo",
    key: "C",
    tuning: "E A D G B E",
    capo: null,
  });

  assert.deepEqual(validateExportMetadata(metadata), []);
  assert.equal(metadata.file, "./assets/songs/prueba-editor.cho");
  assert.equal(metadata.demo, false);
});

test("export rejects invalid ids, metadata and ChordPro references", () => {
  const metadata = createExportMetadata({
    id: "Prueba inválida",
    title: "",
    artist: "",
    key: "Texto",
  });
  const errors = validateExportMetadata(metadata);
  assert.ok(errors.some((error) => error.includes("identificador")));
  assert.ok(errors.some((error) => error.includes("título")));
  assert.ok(errors.some((error) => error.includes("artista")));
  assert.ok(errors.some((error) => error.includes("tonalidad")));
});

test("ChordPro export preserves title, artist, key and chord positions", () => {
  const metadata = createExportMetadata({
    id: "prueba-integracion",
    title: "Prueba integración",
    artist: "MAMBA",
    key: "C",
  });
  const source = [
    "{title: Prueba integración}",
    "{artist: MAMBA}",
    "{key: C}",
    "{start_of_verse}",
    "[C]Línea exacta [G]con acordes",
    "{end_of_verse}",
  ].join("\n");

  assert.deepEqual(validateChordProExport(source, metadata), []);
  assert.equal(source.includes("[C]Línea exacta [G]con acordes"), true);
});

test("catalog duplicate validation rejects an existing identifier", () => {
  const catalog = {
    songs: [{ id: "prueba-integracion", title: "Ya existente" }],
  };
  assert.throws(
    () => validateUniqueCatalogId(catalog, "prueba-integracion"),
    /ya existe/,
  );
  assert.equal(validateUniqueCatalogId({ songs: [] }, "prueba-nueva"), true);
});

test("safe song id uses a catalog-compatible filename", () => {
  assert.equal(createSafeSongId("  Canción Ñandú / Live  "), "cancion-nandu-live");
});

test("chord validation accepts common and custom supported forms", () => {
  for (const chord of [
    "C", "Am", "G7", "Cmaj7", "Dsus2", "Csus4", "Caug", "Cdim",
    "C/E", "Am/C", "G/B", "Bb/D",
  ]) {
    assert.equal(validateChord(chord), true, chord);
  }
  assert.equal(validateChord("Texto"), false);
});

test("line generation preserves exact chord offsets", () => {
  const line = {
    text: "Hola mundo",
    chords: [
      { name: "C/E", offset: 5 },
      { name: "G7", offset: 0 },
    ],
  };
  assert.equal(lineWithChordPro(line), "[G7]Hola [C/E]mundo");
});

test("ChordPro generation preserves metadata, sections and positions", () => {
  const source = generateChordPro({
    title: "Canción demo",
    artist: "Artista",
    genre: "Rock",
    category: "Ensayo",
    key: "C",
    observations: "Entrada suave",
    sections: [{
      type: "chorus",
      lines: [{ text: "Hola mundo", chords: [{ name: "C", offset: 0 }] }],
    }],
  });

  assert.match(source, /\{title: Canción demo\}/);
  assert.match(source, /\{start_of_chorus\}/);
  assert.match(source, /\{end_of_chorus\}/);
  assert.match(source, /\[C\]Hola mundo/);
});

test("required example round-trips through ChordPro and parser", () => {
  const source = generateChordPro({
    title: "Prueba",
    artist: "Artista",
    key: "C",
    sections: [{
      type: "verse",
      lines: [
        { text: "Cuando llega la mañana", chords: [{ name: "C", offset: 0 }] },
        {
          text: "comienza una nueva canción",
          chords: [
            { name: "G", offset: 0 },
            { name: "Am", offset: 19 },
          ],
        },
        { text: "y seguimos adelante", chords: [{ name: "F", offset: 0 }] },
        {
          text: "con música en el corazón",
          chords: [
            { name: "C", offset: 0 },
            { name: "G", offset: 17 },
          ],
        },
      ],
    }],
  });

  assert.match(source, /\[C\]Cuando llega la mañana/);
  assert.match(source, /\[G\]comienza una nueva \[Am\]canción/);
  assert.match(source, /\[F\]y seguimos adelante/);
  assert.match(source, /\[C\]con música en el \[G\]corazón/);

  const parsed = parseChordPro(source);
  const lyricLines = parsed.sections.filter((line) => line.text !== "");
  assert.equal(lyricLines[0].text, "[C]Cuando llega la mañana");
  assert.equal(lyricLines[1].text, "[G]comienza una nueva [Am]canción");
  assert.equal(lyricLines[2].text, "[F]y seguimos adelante");
  assert.equal(lyricLines[3].text, "[C]con música en el [G]corazón");
});

test("short section directives match full directives", () => {
  const pairs = [
    ["sov", "start_of_verse"],
    ["eov", "end_of_verse"],
    ["soc", "start_of_chorus"],
    ["eoc", "end_of_chorus"],
    ["sob", "start_of_bridge"],
    ["eob", "end_of_bridge"],
    ["soi", "start_of_intro"],
    ["eoi", "end_of_intro"],
  ];

  for (const [shortName, fullName] of pairs) {
    const shortParsed = parseChordPro(`{${shortName}}\nLinea`);
    const fullParsed = parseChordPro(`{${fullName}}\nLinea`);
    assert.equal(
      shortParsed.sections.find((line) => line.text === "Linea")?.section,
      fullParsed.sections.find((line) => line.text === "Linea")?.section,
      shortName,
    );
  }
});

test("unknown directives are preserved and comments stay hidden", () => {
  const parsed = parseChordPro([
    "{custom_directive: Nota editorial}",
    "{comment: Texto interno}",
    "Letra",
  ].join("\n"));

  assert.equal(parsed.unknownDirectives.length, 1);
  assert.equal(parsed.unknownDirectives[0].original, "{custom_directive: Nota editorial}");
  assert.equal(parsed.sections.some((line) => line.text.includes("Texto interno")), false);
});

test("slash chord transposition preserves the alternate bass", () => {
  assert.equal(transposeChord("C/E", 2, false), "D/F#");
  assert.equal(transposeChord("Am/C", 3, false), "Cm/D#");
  assert.equal(transposeChord("G/B", -2, false), "F/A");
});

test("chord positions are reconciled when line text changes", () => {
  const chords = [{ name: "C", offset: 5 }];

  assert.equal(reconcileChordPositions(chords, "Hola mundo", "Hola hermoso mundo")[0].offset, 13);
  const deleted = reconcileChordPositions(chords, "Hola mundo", "Hola");
  assert.equal(deleted[0].offset, 4);
  assert.equal(deleted[0].needsReview, true);
});

test("generation does not duplicate identical chord positions", () => {
  const line = {
    text: "Canción",
    chords: [
      { name: "C", offset: 0 },
      { name: "C", offset: 0 },
    ],
  };
  assert.equal(lineWithChordPro(line), "[C]Canción");
});

test("insertChordAtOffset preserves text and supports beginning, middle and end", () => {
  const text = "Cuando llega";
  const beginning = insertChordAtOffset([], "C", 0, text.length);
  const middle = insertChordAtOffset(beginning, "G", 6, text.length);
  const end = insertChordAtOffset(middle, "Am", text.length, text.length);

  assert.equal(beginning[0].offset, 0);
  assert.equal(middle[1].offset, 6);
  assert.equal(end[2].offset, text.length);
  assert.equal(lineWithChordPro({ text, chords: end }), "[C]Cuando[G] llega[Am]");
  assert.equal(insertChordAtOffset(end, "Am", text.length, text.length).length, 3);
});

test("cursor offsets clamp to UTF-16 line bounds", () => {
  const text = "Corazón";
  assert.equal(insertChordAtOffset([], "C", -4, text.length)[0].offset, 0);
  assert.equal(insertChordAtOffset([], "G", 200, text.length)[0].offset, text.length);
});

test("final insertion targets the existing last line without creating a section", () => {
  const draft = {
    sections: [{
      id: "section-1",
      type: "verse",
      lines: [
        { id: "line-1", text: "Primera línea", chords: [] },
        { id: "line-2", text: "Última línea", chords: [] },
      ],
    }],
  };

  assert.deepEqual(
    getSongEndInsertionTarget(draft, { sectionId: "section-1", lineId: "line-2", offset: 7 }),
    { sectionId: "section-1", lineId: "line-2", offset: 7 },
  );
  assert.deepEqual(
    getSongEndInsertionTarget(draft, { sectionId: "section-1", lineId: "line-1", offset: 3 }),
    { sectionId: "section-1", lineId: "line-2", offset: 12 },
  );
  assert.equal(draft.sections.length, 1);
  assert.equal(draft.sections[0].lines.length, 2);
});

test("export without chords preserves every original character and space", () => {
  const lines = [
    "Cuando llega la mañana",
    "comienza una nueva canción",
    "y seguimos adelante",
    "con música en el corazón",
  ];
  const source = generateChordPro({
    title: "Sin acordes",
    artist: "Artista",
    key: "C",
    sections: [{
      type: "verse",
      lines: lines.map((text) => ({ text, chords: [] })),
    }],
  });

  for (const line of lines) assert.ok(source.includes(line));
  const parsed = parseChordPro(source);
  const exportedLines = parsed.sections
    .filter((line) => line.text !== "" && line.section === "Verso")
    .map((line) => line.text);
  assert.deepEqual(exportedLines, lines);
});

test("reported line export keeps all original letters and exact offsets", () => {
  const lines = [
    { text: "Cuando llega la mañana", chords: [{ name: "C", offset: 7 }] },
    { text: "comienza una nueva canción", chords: [{ name: "G", offset: 0 }, { name: "Am", offset: 19 }] },
    { text: "y seguimos adelante", chords: [{ name: "Em", offset: 14 }] },
    { text: "con música en el corazón", chords: [{ name: "C", offset: 0 }, { name: "G", offset: 17 }] },
  ];
  const source = generateChordPro({
    title: "Prueba real",
    artist: "Artista",
    key: "C",
    sections: [{ type: "verse", lines }],
  });

  assert.match(source, /Cuando \[C\]llega la mañana/);
  assert.match(source, /\[G\]comienza una nueva \[Am\]canción/);
  assert.match(source, /y seguimos ade\[Em\]lante/);
  assert.match(source, /\[C\]con música en el \[G\]corazón/);

  const parsed = parseChordPro(source);
  const lyricLines = parsed.sections.filter((line) => line.text !== "" && !line.section?.startsWith("{"));
  assert.equal(lyricLines.map((line) => line.text.replace(/\[[^\]]+\]/g, "")).join("\n"),
    lines.map((line) => line.text).join("\n"));
  assert.equal(parsed.sections.filter((line) => line.text === "Cuando [C]llega la mañana").length, 1);
});

test("empty and whitespace-only sections are not exported", () => {
  const source = generateChordPro({
    title: "Prueba",
    artist: "Artista",
    key: "C",
    sections: [
      { type: "verse", lines: [{ text: "", chords: [] }] },
      { type: "chorus", lines: [{ text: "", chords: [] }] },
      { type: "bridge", lines: [{ text: "Letra", chords: [] }] },
    ],
  });

  assert.doesNotMatch(source, /\{start_of_verse\}[\s\S]*?\{end_of_verse\}/);
  assert.doesNotMatch(source, /\{start_of_chorus\}[\s\S]*?\{end_of_chorus\}/);
  assert.match(source, /\{start_of_bridge\}\nLetra\n\{end_of_bridge\}/);
});

test("UTF-8 characters and empty lines keep their structure", () => {
  const source = generateChordPro({
    title: "Corazón",
    artist: "Ártista",
    key: "Am",
    sections: [{
      type: "verse",
      lines: [
        { text: "", chords: [] },
        { text: "mañana ñandú", chords: [{ name: "Am", offset: 7 }] },
      ],
    }],
  });
  assert.match(source, /\n\n\{start_of_verse\}\n\nmañana \[Am\]ñandú\n\{end_of_verse\}/);

  const parsed = parseChordPro(source);
  assert.equal(parsed.metadata.title, "Corazón");
  assert.ok(parsed.sections.some((line) => line.text === ""));
  assert.ok(parsed.sections.some((line) => line.text === "mañana [Am]ñandú"));
});

test("preview alignment covers beginning, middle of word, and multiple chords", () => {
  const source = generateChordPro({
    title: "Alineación",
    artist: "Música & Voz",
    key: "C",
    sections: [{
      type: "verse",
      lines: [
        { text: "mañana", chords: [{ name: "C", offset: 0 }] },
        { text: "cora corazón", chords: [{ name: "G", offset: 4 }, { name: "Am", offset: 10 }] },
        { text: "", chords: [] },
        { text: "sin acordes", chords: [] },
      ],
    }],
  });

  const parsed = parseChordPro(source);
  const html = renderSections(parsed.sections, 0, false);

  assert.match(html, /<pre class="aligned-chords"><span class="song-chord">C<\/span><\/pre>/);
  assert.match(html, /<pre class="aligned-chords">    <span class="song-chord">G<\/span>     <span class="song-chord">Am<\/span><\/pre>/);
  assert.match(html, /cora corazón/);
  assert.match(html, /song-spacer/);
  assert.match(html, /plain-song-line.*sin acordes/);
});

test("interactive preview exposes chord selection and clickable line targets", () => {
  const parsed = parseChordPro([
    "{mamba_section_id: section-1}",
    "{start_of_verse}",
    "{mamba_line_id: line-1}",
    "[C]Letra [G]aquí",
    "{end_of_verse}",
  ].join("\n"));
  const html = renderSections(parsed.sections, 0, false, { interactive: true });

  assert.match(html, /data-preview-chord[^>]+data-section-id="section-1"[^>]+data-line-id="line-1"/);
  assert.match(html, /draggable="false"[^>]+data-preview-chord/);
  assert.match(html, /data-preview-line[^>]+data-section-id="section-1"[^>]+data-line-id="line-1"/);

  const selectedHtml = renderSections(parsed.sections, 0, false, {
    interactive: true,
    selectedChord: { sectionId: "section-1", lineId: "line-1", chordIndex: 1 },
  });
  assert.match(selectedHtml, /class="preview-chord song-chord is-selected"[^>]+aria-pressed="true"/);
  assert.equal((selectedHtml.match(/aria-pressed="true"/g) ?? []).length, 1);
});

test("interactive preview exposes exact UTF-16 chord offsets with tabs and Unicode", () => {
  const parsed = parseChordPro([
    "{start_of_verse}",
    "Este\t  dolor [C]ñ 😀 y  café [G] fin",
    "{end_of_verse}",
  ].join("\n"));
  const line = parsed.sections.find((section) => section.lineType === "lyric");
  const html = renderSections(parsed.sections, 0, false, { interactive: true });
  const offsets = [...html.matchAll(/data-preview-offset="(\d+)"/g)]
    .map((match) => Number(match[1]));

  assert.deepEqual(line.chords.map((chord) => chord.position), [
    "Este\t  dolor ".length,
    "Este\t  dolor ñ 😀 y  café ".length,
  ]);
  assert.deepEqual(offsets, line.chords.map((chord) => chord.position));
});

test("preview header and lyric share public representation", () => {
  const source = generateChordPro({
    title: "Mi canción",
    artist: "Artista Ñ",
    key: "Am",
    sections: [{
      type: "outro",
      lines: [
        { text: "Corazón!", chords: [{ name: "Am", offset: 0 }] },
        { text: "", chords: [] },
      ],
    }],
  });
  const parsed = parseChordPro(source);
  const preview = renderSongPreview(
    { title: "Mi canción", artist: "Artista Ñ" },
    parsed.sections,
  );

  assert.match(preview, /<h1>Mi canción<\/h1>/);
  assert.match(preview, /<p>Artista Ñ<\/p>/);
  assert.match(preview, /<h2 class="song-section">Outro<\/h2>/);
  assert.match(preview, /<pre class="aligned-chords"><span class="song-chord">Am<\/span><\/pre>/);
  assert.doesNotMatch(preview, /\{(?:comment|start_of_|end_of_|title|artist)/);
});

test("technical directives never leak into preview text", () => {
  const parsed = parseChordPro([
    "{title: Visible}",
    "{comment: Técnica}",
    "{start_of_bridge}",
    "[C]Letra visible",
    "{end_of_bridge}",
  ].join("\n"));
  const preview = renderSongPreview(
    { title: parsed.metadata.title },
    parsed.sections,
  );

  assert.match(preview, /<h2 class="song-section">Puente<\/h2>/);
  assert.match(preview, /Letra visible/);
  assert.doesNotMatch(preview, /Técnica|start_of_bridge|end_of_bridge|comment/);
});

test("remove then reinsert a chord in the same line keeps the text and offset", () => {
  let draft = {
    title: "Prueba",
    artist: "Artista",
    key: "C",
    sections: [{
      type: "verse",
      lines: [{ text: "Corazón del sur", chords: [{ id: "chord-1", name: "C", offset: 0 }] }],
    }],
  };
  draft.sections[0].lines[0].chords = [];
  draft.sections[0].lines[0].chords = insertChordAtOffset(
    draft.sections[0].lines[0].chords,
    "G",
    8,
    draft.sections[0].lines[0].text.length,
  );

  assert.equal(draft.sections[0].lines[0].text, "Corazón del sur");
  assert.equal(draft.sections[0].lines[0].chords[0].name, "G");
  assert.equal(draft.sections[0].lines[0].chords[0].offset, 8);
  assert.equal(lineWithChordPro(draft.sections[0].lines[0]), "Corazón [G]del sur");
});

test("history undoes and redoes insert, remove and text edits coherently", () => {
  const initial = {
    title: "Corazón",
    artist: "Artista",
    key: "C",
    sections: [{ type: "verse", lines: [{ text: "Una canción", chords: [] }] }],
  };
  const history = createEditorHistory(initial);

  const withChord = cloneEditorState(initial);
  withChord.sections[0].lines[0].chords = [{ id: "1", name: "C", offset: 0 }];
  history.push(withChord);

  const withoutChord = cloneEditorState(withChord);
  withoutChord.sections[0].lines[0].chords = [];
  history.push(withoutChord);

  assert.equal(history.canUndo(), true);
  const restoredWithChord = history.undo(withoutChord);
  assert.deepEqual(restoredWithChord.draft.sections[0].lines[0].chords, withChord.sections[0].lines[0].chords);

  const restoredInitial = history.undo(withChord);
  assert.deepEqual(restoredInitial.draft.sections[0].lines[0].chords, []);

  const redoneChord = history.redo(initial);
  assert.deepEqual(redoneChord.draft.sections[0].lines[0].chords, withChord.sections[0].lines[0].chords);
  const redoneRemoved = history.redo(withChord);
  assert.deepEqual(redoneRemoved.draft.sections[0].lines[0].chords, withoutChord.sections[0].lines[0].chords);
});

test("history restores text, offsets, preview and export together", () => {
  const initial = {
    title: "Prueba",
    artist: "Artista",
    key: "C",
    sections: [{ type: "verse", lines: [{ text: "mañana ñandú", chords: [{ id: "1", name: "Am", offset: 7 }] }] }],
  };
  const history = createEditorHistory(initial);

  const edited = cloneEditorState(initial);
  edited.sections[0].lines[0].text = "mañana nueva ñandú";
  edited.sections[0].lines[0].chords = [{ id: "1", name: "Am", offset: 14 }];
  history.push(edited);

  const restored = history.undo(edited);
  assert.equal(restored.draft.sections[0].lines[0].text, "mañana ñandú");
  assert.equal(restored.draft.sections[0].lines[0].chords[0].offset, 7);

  const source = generateChordPro(restored.draft);
  assert.match(source, /mañana \[Am\]ñandú/);
  const parsed = parseChordPro(source);
  const preview = renderSongPreview(restored.draft, parsed.sections);
  assert.match(preview, /mañana <span|mañana \u0026nbsp|mañana/);
  assert.doesNotMatch(preview, /start_of_verse|end_of_verse/);
});

test("history limits snapshots and ignores unchanged states", () => {
  const initial = { title: "", artist: "", key: "C", sections: [] };
  const history = createEditorHistory(initial, 3);

  assert.equal(history.push(initial), false);
  for (let index = 1; index <= 5; index += 1) {
    history.push({ ...initial, title: `Estado ${index}`, sections: [] });
  }

  assert.equal(history.canUndo(), true);
  let state = { title: "Estado 5", artist: "", key: "C", sections: [] };
  for (let index = 0; index < 3; index += 1) {
    state = history.undo(state)?.draft ?? state;
  }
  assert.ok(state.title);
});

test("grouped text history restores the latest edit on undo and redo", () => {
  const initial = { title: "", sections: [] };
  const history = createEditorHistory(initial);
  history.push({ title: "A", sections: [] });
  history.updateCurrent({ title: "ABC", sections: [] });

  assert.deepEqual(history.undo({ title: "ABC", sections: [] })?.draft, initial);
  assert.deepEqual(history.redo(initial)?.draft, { title: "ABC", sections: [] });
});

test("history shortcuts recognize Ctrl and Cmd combinations", () => {
  assert.equal(getEditorHistoryAction({ ctrlKey: true, metaKey: false, key: "z", shiftKey: false }, false), "undo");
  assert.equal(getEditorHistoryAction({ ctrlKey: true, metaKey: false, key: "y", shiftKey: false }, false), "redo");
  assert.equal(getEditorHistoryAction({ ctrlKey: true, metaKey: false, key: "z", shiftKey: true }, false), "redo");
  assert.equal(getEditorHistoryAction({ ctrlKey: false, metaKey: true, key: "z", shiftKey: false }, true), "undo");
  assert.equal(getEditorHistoryAction({ ctrlKey: false, metaKey: true, key: "z", shiftKey: true }, true), "redo");
  assert.equal(getEditorHistoryAction({ ctrlKey: false, metaKey: true, key: "y", shiftKey: false }, true), null);
});

test("bulk text creates four preserved lines", () => {
  let id = 0;
  const lines = createLinesFromText(
    "Cuando llega la mañana\ncomienza una nueva canción\ny seguimos adelante\ncon música en el corazón",
    () => String(++id),
  );
  assert.deepEqual(lines.map((line) => line.text), [
    "Cuando llega la mañana",
    "comienza una nueva canción",
    "y seguimos adelante",
    "con música en el corazón",
  ]);
});

test("bulk imported lines accept multiple exact-offset chords and export them", () => {
  let id = 0;
  const lines = createLinesFromText(
    "Primera línea\nSegunda línea para acordes\nTercera línea\nSexta línea\nSéptima línea",
    () => `line-${++id}`,
  );

  lines[1].chords = insertChordAtOffset(lines[1].chords, "G", 0, lines[1].text.length);
  lines[1].chords = insertChordAtOffset(lines[1].chords, "Am", 8, lines[1].text.length);
  lines[4].chords = insertChordAtOffset(lines[4].chords, "C", 3, lines[4].text.length);

  assert.equal(lines[1].text, "Segunda línea para acordes");
  assert.deepEqual(lines[1].chords.map(({ name, offset }) => ({ name, offset })), [
    { name: "G", offset: 0 },
    { name: "Am", offset: 8 },
  ]);
  assert.equal(lines[4].text, "Séptima línea");
  assert.equal(lines[4].chords[0].name, "C");
  assert.equal(lines[4].chords[0].offset, 3);

  const source = generateChordPro({
    title: "Carga rápida",
    artist: "Prueba",
    key: "C",
    sections: [{ type: "verse", lines }],
  });
  assert.match(source, /\[G\]Segunda \[Am\]línea para acordes/);
  assert.doesNotMatch(source, /Segunda línea [G]/);
  assert.match(source, /Sép\[C\]tima línea/);

  const preview = renderSongPreview(
    { title: "Carga rápida", artist: "Prueba" },
    parseChordPro(source).sections,
  );
  assert.match(preview, /G/);
  assert.match(preview, /Am/);
  assert.match(preview, /C/);
});

test("bulk text preserves blank lines and accents", () => {
  let id = 0;
  const lines = createLinesFromText("mañana ñandú\n\nCorazón y canción!", () => String(++id));
  assert.equal(lines.length, 3);
  assert.equal(lines[0].text, "mañana ñandú");
  assert.equal(lines[1].text, "");
  assert.equal(lines[2].text, "Corazón y canción!");
});

test("marked headings create conservative sections", () => {
  const blocks = splitMarkedSections(
    "[INTRODUCCIÓN]\nEntrada suave\n\n[ESTRIBILLO]\nEstribillo uno\nEstribillo dos",
  );
  assert.deepEqual(blocks, [
    { type: "introduction", text: "Entrada suave\n" },
    { type: "chorus", text: "Estribillo uno\nEstribillo dos" },
  ]);
});

test("plain marked text does not remove unknown heading-like text", () => {
  const blocks = splitMarkedSections("La palabra [VERSO] sigue siendo letra");
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].type, null);
  assert.equal(blocks[0].text, "La palabra [VERSO] sigue siendo letra");
});

test("marked sections can create introduction and chorus blocks", () => {
  const blocks = splitMarkedSections("[INTRODUCCIÓN]\nDo Re Mi\n[ESTRIBILLO]\nUna línea");
  assert.deepEqual(blocks.map((block) => block.type), ["introduction", "chorus"]);
  assert.equal(blocks[0].text, "Do Re Mi");
  assert.equal(blocks[1].text, "Una línea");
});

test("bulk operation history undoes and redoes the complete block", () => {
  const initial = {
    title: "",
    artist: "",
    key: "C",
    sections: [{ id: "verse", type: "verse", lines: [{ id: "empty", text: "", chords: [] }] }],
  };
  const history = createEditorHistory(initial);
  const imported = cloneEditorState(initial);
  imported.sections[0].lines = createLinesFromText(
    "Una\nDos\nTres\nCuatro",
    () => `line-${Math.random()}`,
  );
  assert.equal(history.push(imported), true);
  const undone = history.undo(imported);
  assert.equal(undone.draft.sections[0].lines[0].text, "");
  const redone = history.redo(initial);
  assert.deepEqual(redone.draft.sections[0].lines.map((line) => line.text), ["Una", "Dos", "Tres", "Cuatro"]);
});

test("imported metadata remains compatible with catalog JSON shape", () => {
  let id = 0;
  const imported = parseChordProImport([
    "{title: Canción}",
    "{artist: Artista}",
    "{genre: Pop}",
    "{category: Ensayo}",
    "{key: G}",
    "{start_of_verse}",
    "Letra",
    "{end_of_verse}",
  ].join("\n"), () => String(++id));

  const metadata = {
    id: "cancion",
    title: imported.metadata.title,
    artist: imported.metadata.artist,
    genre: imported.metadata.genre,
    category: imported.metadata.category,
    key: imported.metadata.key,
    tuning: "E A D G B E",
    capo: null,
    file: "./assets/songs/cancion.cho",
    demo: false,
  };
  assert.equal(metadata.title, "Canción");
  assert.equal(metadata.key, "G");
  assert.equal(metadata.file, "./assets/songs/cancion.cho");
  assert.equal(metadata.demo, false);
});

test("valid ChordPro imports metadata, sections and exact offsets", () => {
  let id = 0;
  const imported = parseChordProImport([
    "{title: Mi canción}",
    "{artist: Mi artista}",
    "{key: C}",
    "{start_of_verse}",
    "[C]Cuando llega la mañana",
    "[G]comienza una nueva [Am]canción",
    "{end_of_verse}",
  ].join("\n"), () => String(++id));

  assert.equal(imported.metadata.title, "Mi canción");
  assert.equal(imported.metadata.artist, "Mi artista");
  assert.equal(imported.sections.length, 1);
  assert.equal(imported.sections[0].type, "verse");
  assert.equal(imported.sections[0].lines[0].text, "Cuando llega la mañana");
  assert.deepEqual(imported.sections[0].lines[0].chords.map((chord) => [chord.name, chord.offset]), [["C", 0]]);
  assert.deepEqual(imported.sections[0].lines[1].chords.map((chord) => [chord.name, chord.offset]), [["G", 0], ["Am", 19]]);
});

test("continuous section text preserves pasted lines, Unicode, spaces and chord positions", () => {
  const section = {
    id: "section-1",
    type: "verse",
    lines: [],
  };
  const source = "¡Corazón! [C]\n\n[E-]";
  const parsed = parseSectionChordText(section, source, () => "generated");

  assert.equal(formatSectionChordText(parsed), source);
  assert.equal(parsed.lines.length, 3);
  assert.equal(parsed.lines[0].text, "¡Corazón! ");
  assert.equal(parsed.lines[0].chords[0].offset, "¡Corazón! ".length);
  assert.equal(parsed.lines[1].text, "");
  assert.equal(parsed.lines[2].type, "instrumental");
  assert.equal(parsed.lines[2].chords[0].name, "E-");
});

test("shared chord actions insert, replace and delete without losing section structure", () => {
  const section = {
    id: "section-1",
    type: "verse",
    lines: [
      {
        id: "line-1",
        type: "lyric",
        text: "Hola mundo",
        chords: [{ id: "chord-c", name: "C", offset: 0 }],
      },
      { id: "line-2", type: "lyric", text: "", chords: [] },
      {
        id: "line-3",
        type: "instrumental",
        text: "",
        chords: [{ id: "chord-e", name: "E-", offset: 0 }],
      },
    ],
  };
  const createId = () => "chord-generated";
  const inserted = applySectionChordEdit(section, { offset: 8 }, "G", createId);

  assert.equal(formatSectionChordText(inserted.section), "[C]Hola [G]mundo\n\n[E-]");
  assert.equal(inserted.section.lines[1].id, "line-2");
  assert.equal(inserted.section.lines[2].chords[0].id, "chord-e");
  const insertedChord = inserted.section.lines[0].chords.find((chord) => chord.name === "G");
  assert.deepEqual(findSectionChordRange(inserted.section, insertedChord.id), {
    start: 8,
    end: 11,
  });

  const replaced = applySectionChordEdit(
    inserted.section,
    { chordId: insertedChord.id },
    "Am",
    createId,
  );
  assert.equal(replaced.section.lines[0].chords[1].id, insertedChord.id);
  assert.equal(replaced.section.lines[0].chords[1].name, "Am");
  const removed = applySectionChordEdit(
    replaced.section,
    { chordId: insertedChord.id },
    null,
    createId,
  );
  assert.equal(formatSectionChordText(removed.section), "[C]Hola mundo\n\n[E-]");
  assert.equal(removed.section.lines[0].chords[0].id, "chord-c");
});

test("moving a lyric chord changes only its offset and prevents a duplicate", () => {
  const line = {
    id: "line",
    type: "lyric",
    text: "Cantar sin parar",
    chords: [
      { id: "chord-a", name: "Am", offset: 0, needsReview: true },
      { id: "chord-b", name: "G", offset: 9, needsReview: false },
      { id: "chord-c", name: "Am", offset: 9, needsReview: false },
    ],
  };
  const originalText = line.text;

  assert.equal(moveChordToOffset(line, "chord-a", 5), true);
  assert.equal(moveChordToOffset(line, "chord-a", 8), true);
  assert.equal(line.text, originalText);
  assert.deepEqual(line.chords.map(({ id, name, offset }) => ({ id, name, offset })), [
    { id: "chord-a", name: "Am", offset: 8 },
    { id: "chord-b", name: "G", offset: 9 },
    { id: "chord-c", name: "Am", offset: 9 },
  ]);
  assert.equal(moveChordToOffset(line, "chord-a", 9), false);
  assert.equal(line.chords.length, 3);
});

test("moving a lyric chord onto another chord position preserves text and round-trips both chords", () => {
  const text = " Este dolor  me hace sufrir ";
  const line = {
    id: "line",
    type: "lyric",
    text,
    chords: [
      { id: "c", name: "C", offset: 0 },
      { id: "g", name: "G", offset: 12 },
      { id: "am", name: "Am", offset: text.length },
    ],
  };
  assert.equal(moveChordToOffset(line, "g", text.length), true);

  const source = lineWithChordPro(line);
  const imported = parseChordProImport(
    `{start_of_verse}\n${source}\n{end_of_verse}`,
    () => "reimported-id",
  );
  assert.equal(line.text, text);
  assert.equal(imported.sections[0].lines[0].text, text);
  assert.deepEqual(
    imported.sections[0].lines[0].chords.map(({ name, offset }) => ({ name, offset })),
    [
      { name: "C", offset: 0 },
      { name: "G", offset: text.length },
      { name: "Am", offset: text.length },
    ],
  );
});

test("lyric chord moves keep exact offsets for whitespace, tabs and UTF-16 text", () => {
  const cases = [
    { text: "Este dolor me hace sufrir,", middle: "Este dolor me hace sufrir,".indexOf("me") },
    { text: "Este   dolor  me   hace sufrir,", middle: "Este   dolor  me   hace sufrir,".indexOf("me") },
    { text: "Este\tdolor\tme hace sufrir,", middle: "Este\tdolor\tme hace sufrir,".indexOf("me") },
    {
      text: "Corazón\t  café ñ 😀 y  más",
      middle: "Corazón\t  café ñ 😀 y  más".indexOf("😀") + "😀".length,
    },
  ];

  for (const [index, item] of cases.entries()) {
    const line = {
      id: `line-${index}`,
      type: "lyric",
      text: item.text,
      chords: [
        { id: `anchor-${index}`, name: "C", offset: 0 },
        { id: `drag-${index}`, name: "Am", offset: item.text.length },
      ],
    };

    for (const offset of [0, item.middle, item.text.length]) {
      assert.equal(moveChordToOffset(line, `drag-${index}`, offset), true);
      assert.equal(
        line.chords.find((chord) => chord.id === `drag-${index}`).offset,
        offset,
      );
    }

    const source = lineWithChordPro(line);
    const imported = parseChordProImport(
      `{start_of_verse}\n${source}\n{end_of_verse}`,
      () => `imported-${index}`,
    );
    assert.ok(source.includes("\t") === item.text.includes("\t"));
    assert.equal(imported.sections[0].lines[0].text, item.text);
    assert.deepEqual(
      imported.sections[0].lines[0].chords.map(({ name, offset }) => ({ name, offset })),
      line.chords.map(({ name, offset }) => ({ name, offset })),
    );
  }
});

test("chord moves are one-step undoable and redoable in editor history", () => {
  const draft = {
    sections: [{
      id: "section",
      lines: [{
        id: "line",
        type: "lyric",
        text: "A frase musical",
        chords: [{ id: "chord", name: "C", offset: 0, needsReview: false }],
      }],
    }],
  };
  const history = createEditorHistory(draft);
  const line = draft.sections[0].lines[0];

  assert.equal(moveChordToOffset(line, "chord", 3), true);
  assert.equal(history.push(draft), true);
  assert.equal(moveChordToOffset(line, "chord", 7), true);
  assert.equal(history.push(draft), true);
  assert.equal(history.undo(draft).draft.sections[0].lines[0].chords[0].offset, 3);
  assert.equal(history.redo(draft).draft.sections[0].lines[0].chords[0].offset, 7);
});

test("undo and redo restore an exact moved UTF-16 offset in tabbed text", () => {
  const text = "Corazón\t  café ñ 😀 y  más";
  const targetOffset = text.indexOf("😀") + "😀".length;
  const draft = {
    sections: [{
      id: "section",
      lines: [{
        id: "line",
        type: "lyric",
        text,
        chords: [{ id: "chord", name: "C", offset: 0, needsReview: false }],
      }],
    }],
  };
  const history = createEditorHistory(draft);
  const line = draft.sections[0].lines[0];

  assert.equal(moveChordToOffset(line, "chord", targetOffset), true);
  assert.equal(history.push(draft), true);
  assert.equal(history.undo(draft).draft.sections[0].lines[0].chords[0].offset, 0);
  assert.equal(history.redo(draft).draft.sections[0].lines[0].chords[0].offset, targetOffset);
  assert.equal(line.text, text);
});

test("instrumental chord movement alternative changes order without losing chords", () => {
  const line = {
    type: "instrumental",
    text: "",
    chords: [
      { id: "c", name: "C", offset: 0 },
      { id: "g", name: "G", offset: 2 },
      { id: "am", name: "Am", offset: 4 },
    ],
  };

  assert.equal(moveInstrumentalChord(line, "am", "left"), true);
  assert.deepEqual(line.chords.map((chord) => chord.name), ["C", "Am", "G"]);
  assert.equal(line.chords.length, 3);
});

test("instrumental chord drag reorders to the released slot while preserving identities and spacing", () => {
  const line = {
    type: "instrumental",
    text: "",
    chords: [
      { id: "c", name: "C", offset: 0 },
      { id: "g", name: "G", offset: 3 },
      { id: "am", name: "Am", offset: 6 },
    ],
  };

  assert.equal(moveInstrumentalChordToIndex(line, "g", 2), true);
  assert.deepEqual(
    line.chords.map(({ id, name, offset }) => ({ id, name, offset })),
    [
      { id: "c", name: "C", offset: 0 },
      { id: "am", name: "Am", offset: 3 },
      { id: "g", name: "G", offset: 6 },
    ],
  );
  assert.equal(lineWithChordPro(line), "[C]   [Am]   [G]");
  assert.equal(moveInstrumentalChordToIndex(line, "g", 2), false);
});

test("appearance colors validate hex values and persist locally across reloads", () => {
  assert.equal(isValidHexColor("#a1B2c3"), true);
  assert.equal(isValidHexColor("#abc"), false);
  assert.throws(
    () => normalizeAppearancePreferences({ lyrics: "red" }),
    /formato hexadecimal/,
  );

  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  const cssValues = new Map();
  const rootElement = { style: { setProperty: (key, value) => cssValues.set(key, value) } };
  const preferences = createAppearancePreferences({ storage, rootElement });
  assert.deepEqual(preferences.load(), APPEARANCE_DEFAULTS);

  const changed = { ...APPEARANCE_DEFAULTS, lyrics: "#123abc", background: "#010203" };
  preferences.save(changed);
  assert.equal(values.has(APPEARANCE_STORAGE_KEY), true);
  assert.equal(cssValues.get("--song-lyrics-color"), "#123abc");
  assert.equal(cssValues.get("--song-background-color"), "#010203");

  const afterReload = createAppearancePreferences({ storage, rootElement }).load();
  assert.deepEqual(afterReload, changed);
  assert.deepEqual(
    createAppearancePreferences({ storage, rootElement }).save(APPEARANCE_DEFAULTS),
    APPEARANCE_DEFAULTS,
  );
});

test("appearance preferences do not mutate music data or ChordPro output", () => {
  const song = {
    title: "Canción de prueba",
    sections: [{
      section: "Verso",
      lines: [{ text: "Cantar", chords: [{ name: "Am", offset: 0 }] }],
    }],
  };
  const before = JSON.stringify(song);
  const cssValues = new Map();
  createAppearancePreferences({
    storage: { getItem: () => null, setItem: () => {} },
    rootElement: { style: { setProperty: (key, value) => cssValues.set(key, value) } },
  }).apply({ ...APPEARANCE_DEFAULTS, chords: "#123456" });

  assert.equal(JSON.stringify(song), before);
  assert.equal(generateChordPro(song), generateChordPro(JSON.parse(before)));
  assert.equal(cssValues.get("--song-chords-color"), "#123456");
});

test("editing inline chord notation keeps line and chord identities", () => {
  const section = {
    id: "section-1",
    type: "verse",
    lines: [{
      id: "line-1",
      type: "lyric",
      text: "Canción",
      chords: [{ id: "chord-1", name: "C", offset: 0, needsReview: false }],
    }],
  };
  const corrected = parseSectionChordText(section, "[Am]Canción", () => "generated");
  assert.equal(corrected.lines[0].id, "line-1");
  assert.equal(corrected.lines[0].chords[0].id, "chord-1");
  assert.equal(corrected.lines[0].chords[0].name, "Am");

  const removed = parseSectionChordText(corrected, "Canción", () => "generated");
  assert.equal(removed.lines[0].id, "line-1");
  assert.deepEqual(removed.lines[0].chords, []);
});

test("continuous chord edits keep surviving IDs and instrumental offsets stable", () => {
  const section = {
    id: "section-1",
    type: "verse",
    lines: [
      {
        id: "lyric-1",
        type: "lyric",
        text: "Canción del sur",
        chords: [
          { id: "chord-c", name: "C", offset: 0 },
          { id: "chord-g", name: "G", offset: 8 },
        ],
      },
      {
        id: "instrumental-1",
        type: "instrumental",
        text: "",
        chords: [
          { id: "instrumental-c", name: "C", offset: 0 },
          { id: "instrumental-g", name: "G", offset: 2 },
        ],
      },
    ],
  };
  const source = formatSectionChordText(section);
  let nextId = 0;
  const createId = () => `new-${++nextId}`;

  const corrected = parseSectionChordText(section, source.replace("[C]", "[Am]"), createId);
  assert.equal(corrected.lines[0].chords[0].id, "chord-c");
  assert.equal(corrected.lines[0].chords[0].name, "Am");

  const deleted = parseSectionChordText(section, source.replace("[C]", ""), createId);
  assert.deepEqual(
    deleted.lines[0].chords.map(({ id, name }) => ({ id, name })),
    [{ id: "chord-g", name: "G" }],
  );
  assert.deepEqual(
    deleted.lines[1].chords.map(({ id, offset }) => ({ id, offset })),
    [
      { id: "instrumental-c", offset: 0 },
      { id: "instrumental-g", offset: 2 },
    ],
  );

  const inserted = parseSectionChordText(section, source.replace("[C]", "[F][C]"), createId);
  assert.notEqual(inserted.lines[0].chords[0].id, "chord-c");
  assert.deepEqual(
    inserted.lines[0].chords.slice(1).map(({ id, name }) => ({ id, name })),
    [
      { id: "chord-c", name: "C" },
      { id: "chord-g", name: "G" },
    ],
  );
});

test("editing existing ChordPro preserves comments, directives, IDs and song metadata", () => {
  const source = [
    "{title: Canción}",
    "{artist: Artista}",
    "{subtitle: Versión en vivo}",
    "{composer: Compositor}",
    "{tuning: D A D G B E}",
    "{capo: 3}",
    "{start_of_tab}",
    "{mamba_section_id: section-stable}",
    "{comment: Afinación alternativa}",
    "{mamba_line_id: line-stable}",
    "{custom_directive: Mantener íntegra}",
    "[C]Letra",
    "{end_of_tab}",
  ].join("\n");
  const imported = parseChordProImport(source, () => "generated");
  const exported = generateChordPro({
    ...imported.metadata,
    ...imported,
    title: "Canción",
    artist: "Artista",
  });
  const reparsed = parseChordPro(exported);

  assert.equal(imported.sections[0].id, "section-stable");
  assert.equal(imported.sections[0].lines[0].id, "line-stable");
  assert.equal(imported.metadata.tuning, "D A D G B E");
  assert.equal(imported.metadata.capo, "3");
  assert.match(exported, /\{subtitle: Versión en vivo\}/);
  assert.match(exported, /\{composer: Compositor\}/);
  assert.match(exported, /\{comment: Afinación alternativa\}/);
  assert.match(exported, /\{custom_directive: Mantener íntegra\}/);
  assert.match(exported, /\{start_of_tab\}/);
  assert.match(exported, /\{end_of_tab\}/);
  assert.equal(reparsed.sections.find((line) => line.lineId === "line-stable")?.section, "Tablatura");
});

test("continuous editing preserves ChordPro metadata, directives, blank lines and offsets", () => {
  const source = [
    "{title: Canción}",
    "{artist: Artista}",
    "{genre: Rock}",
    "{category: Clásicos}",
    "{key: G}",
    "{tuning: D A D G B E}",
    "{capo: 3}",
    "{subtitle: Versión en vivo}",
    "{start_of_verse: Verso 2}",
    "{mamba_section_id: section-stable}",
    "{comment: Afinación alternativa}",
    "{mamba_line_id: line-stable}",
    "{custom_directive: Mantener íntegra}",
    "[C]Hola [G]mundo",
    "",
    "{mamba_line_id: instrumental-stable}",
    "[E-]",
    "{end_of_verse}",
  ].join("\n");
  let nextId = 0;
  const createId = () => `generated-${++nextId}`;
  const imported = parseChordProImport(source, createId);
  const originalText = formatSectionChordText(imported.sections[0]);
  imported.sections[0] = parseSectionChordText(
    imported.sections[0],
    originalText.replace("[G]", "[Am]"),
    createId,
  );
  const exported = generateChordPro({ ...imported.metadata, ...imported });
  const restored = parseChordProImport(exported, createId);
  const section = restored.sections[0];

  assert.equal(restored.metadata.title, "Canción");
  assert.equal(restored.metadata.artist, "Artista");
  assert.equal(restored.metadata.genre, "Rock");
  assert.equal(restored.metadata.category, "Clásicos");
  assert.equal(restored.metadata.key, "G");
  assert.equal(restored.metadata.tuning, "D A D G B E");
  assert.equal(restored.metadata.capo, "3");
  assert.equal(section.id, "section-stable");
  assert.equal(section.lines[0].id, "line-stable");
  assert.equal(section.lines[1].text, "");
  assert.equal(section.lines[2].id, "instrumental-stable");
  assert.equal(section.lines[2].type, "instrumental");
  assert.deepEqual(section.lines[0].chords.map(({ name, offset }) => [name, offset]), [
    ["C", 0],
    ["Am", 5],
  ]);
  assert.match(exported, /\{subtitle: Versión en vivo\}/);
  assert.match(exported, /\{comment: Afinación alternativa\}/);
  assert.match(exported, /\{custom_directive: Mantener íntegra\}/);
});

test("brackets in ChordPro metadata are not interpreted as chords", () => {
  let id = 0;
  const imported = parseChordProImport([
    "{title: [DEMOSTRACIÓN] Sintaxis ChordPro}",
    "{artist: MAMBA}",
    "{key: C}",
    "{start_of_verse}",
    "[C]Esta línea conserva los acordes.",
    "{end_of_verse}",
  ].join("\n"), () => String(++id));

  assert.equal(imported.metadata.title, "[DEMOSTRACIÓN] Sintaxis ChordPro");
  assert.equal(imported.sections[0].lines[0].text, "Esta línea conserva los acordes.");
});

test("invalid ChordPro reports an error and leaves no partial import", () => {
  assert.throws(
    () => parseChordProImport("{title: Mi canción}\n[CCuando llega", () => "id"),
    /corchetes ChordPro/,
  );
  assert.throws(
    () => parseChordProImport("Esto no tiene ChordPro", () => "id"),
    /no parece ChordPro/,
  );
});

test("ChordPro import round-trips through preview and export", () => {
  let id = 0;
  const imported = parseChordProImport([
    "{title: Prueba}",
    "{artist: Artista}",
    "{key: C}",
    "{start_of_chorus}",
    "[C]Corazón [G]de Ñandú",
    "",
    "[Am]Otra línea",
    "{end_of_chorus}",
  ].join("\n"), () => String(++id));
  const draft = {
    title: imported.metadata.title,
    artist: imported.metadata.artist,
    genre: "",
    category: "",
    key: imported.metadata.key,
    observations: "",
    sections: imported.sections,
  };
  const source = generateChordPro(draft);
  assert.match(source, /\[C\]Corazón \[G\]de Ñandú/);
  assert.match(source, /\[Am\]Otra línea/);

  const parsed = parseChordPro(source);
  const preview = renderSongPreview(draft, parsed.sections);
  assert.match(preview, /Corazón/);
  assert.match(preview, /Estribillo/);
  assert.doesNotMatch(preview, /\{(?:start_of_|end_of_|title|artist)/);
});

test("instrumental introduction is represented as an explicit line", () => {
  const draft = {
    title: "Introducción instrumental",
    artist: "MAMBA",
    key: "C",
    sections: [{
      type: "introduction",
      lines: [{ id: "intro-1", type: "instrumental", text: "", chords: [
        { id: "chord-1", name: "C", offset: 0 },
        { id: "chord-2", name: "G", offset: 2 },
      ] }],
    }],
  };
  const source = generateChordPro(draft);
  assert.match(source, /\{start_of_intro\}/);
  assert.match(source, /\[C\] \[G\]/);
});

test("instrumental line accepts multiple chords without text", () => {
  let line = { id: "line-1", type: "instrumental", text: "", chords: [] };
  line.chords = insertChordAtOffset(line.chords, "C", 0, Number.MAX_SAFE_INTEGER);
  line.chords = insertChordAtOffset(line.chords, "G", 2, Number.MAX_SAFE_INTEGER);
  line.chords = insertChordAtOffset(line.chords, "Am", 4, Number.MAX_SAFE_INTEGER);
  line.chords = insertChordAtOffset(line.chords, "F", 6, Number.MAX_SAFE_INTEGER);
  assert.equal(line.text, "");
  assert.deepEqual(line.chords.map((chord) => chord.name), ["C", "G", "Am", "F"]);
  assert.equal(lineWithChordPro(line), "[C] [G] [Am] [F]");
});

test("mixed section combines lyric and instrumental lines", () => {
  const source = generateChordPro({
    title: "Mezcla",
    artist: "MAMBA",
    key: "C",
    sections: [{
      type: "verse",
      lines: [
        { type: "lyric", text: "Verso cantado", chords: [{ name: "C", offset: 0 }] },
        { type: "instrumental", text: "", chords: [{ name: "G", offset: 0 }, { name: "Am", offset: 2 }] },
      ],
    }],
  });
  assert.match(source, /\[C\]Verso cantado/);
  assert.match(source, /\[G\] \[Am\]/);
});

test("instrumental line exports as valid ChordPro", () => {
  const source = lineWithChordPro({
    type: "instrumental",
    text: "",
    chords: [
      { name: "F", offset: 6 },
      { name: "C", offset: 0 },
      { name: "Am", offset: 4 },
      { name: "G", offset: 2 },
    ],
  });
  assert.equal(source, "[C] [G] [Am] [F]");
});

test("instrumental ChordPro line imports and recovers explicitly", () => {
  let id = 0;
  const imported = parseChordProImport([
    "{title: Solo}",
    "{artist: MAMBA}",
    "{key: C}",
    "{start_of_guitar_solo}",
    "[C] [G] [Am] [F]",
    "{end_of_guitar_solo}",
  ].join("\n"), () => String(++id));

  assert.equal(imported.sections[0].type, "guitar_solo");
  assert.equal(imported.sections[0].lines[0].type, "instrumental");
  assert.equal(imported.sections[0].lines[0].text, "");
  assert.deepEqual(
    imported.sections[0].lines[0].chords.map((chord) => [chord.name, chord.offset]),
    [["C", 0], ["G", 2], ["Am", 4], ["F", 6]],
  );
});

test("instrumental save round-trip preserves metadata and complete line order", () => {
  let id = 0;
  const source = generateChordPro({
    title: "Persistencia",
    artist: "MAMBA",
    genre: "Rock",
    category: "Ensayo",
    key: "G",
    tuning: "Drop D",
    capo: 2,
    sections: [
      {
        type: "introduction",
        lines: [{ type: "instrumental", text: "", chords: [{ name: "G", offset: 0 }, { name: "D", offset: 2 }] }],
      },
      {
        type: "verse",
        lines: [{ type: "lyric", text: "Letra completa", chords: [{ name: "C", offset: 0 }] }],
      },
    ],
  });
  const imported = parseChordProImport(source, () => String(++id));
  assert.deepEqual(imported.metadata.key, "G");
  assert.deepEqual(imported.sections.map((section) => section.type), ["introduction", "verse"]);
  assert.equal(imported.sections[0].lines[0].type, "instrumental");
  assert.equal(imported.sections[1].lines[0].text, "Letra completa");
  assert.equal(source.includes("{tuning: Drop D}"), true);
  assert.equal(source.includes("{capo: 2}"), true);
});

test("instrumental and lyric mutations remain undoable and redoable", () => {
  const initial = {
    sections: [{
      type: "verse",
      lines: [{ id: "1", type: "instrumental", text: "", chords: [] }],
    }],
  };
  const history = createEditorHistory(initial);
  const withChords = {
    sections: [{
      type: "verse",
      lines: [{
        id: "1",
        type: "instrumental",
        text: "",
        chords: [
          { id: "c1", name: "C", offset: 0 },
          { id: "c2", name: "G", offset: 2 },
        ],
      }],
    }],
  };
  assert.equal(history.push(withChords), true);
  const undone = history.undo(withChords);
  assert.equal(undone.draft.sections[0].lines[0].chords.length, 0);
  const redone = history.redo(initial);
  assert.deepEqual(redone.draft.sections[0].lines[0].chords.map((chord) => chord.name), ["C", "G"]);
});

test("section can move upward without changing its lines or identifier", () => {
  const sections = [
    createOrderedSection("introduction", () => "intro"),
    createOrderedSection("verse", () => "verse"),
  ];
  assert.equal(moveSection(sections, "verse", "up"), true);
  assert.deepEqual(sections.map((section) => section.id), ["verse", "intro"]);
  assert.equal(sections[0].lines[0].type, "lyric");
});

test("section can move downward", () => {
  const sections = [
    createOrderedSection("introduction", () => "intro"),
    createOrderedSection("pique", () => "pique"),
  ];
  assert.equal(moveSection(sections, "intro", "down"), true);
  assert.deepEqual(sections.map((section) => section.id), ["pique", "intro"]);
});

test("section inserts at an intermediate position", () => {
  const sections = [
    createOrderedSection("introduction", () => "intro"),
    createOrderedSection("fuga", () => "fuga"),
  ];
  assert.equal(insertOrderedSection(sections, 1, "pique", () => "pique", "Pique central"), true);
  assert.deepEqual(sections.map((section) => section.id), ["intro", "pique", "fuga"]);
  assert.equal(sections[1].label, "Pique central");
});

test("section duplication preserves content and assigns fresh identifiers", () => {
  const source = createOrderedSection("verse", () => "source", "Verso 1");
  source.lines[0].text = "Letra";
  source.lines[0].chords = [{ id: "chord-source", name: "C", offset: 0 }];
  const sections = [source];
  let nextId = 0;

  assert.equal(duplicateOrderedSection(sections, "source", () => `copy-${++nextId}`), true);
  assert.equal(sections.length, 2);
  assert.equal(sections[1].type, source.type);
  assert.equal(sections[1].label, source.label);
  assert.equal(sections[1].lines[0].text, source.lines[0].text);
  assert.notEqual(sections[1].id, source.id);
  assert.notEqual(sections[1].lines[0].id, source.lines[0].id);
  assert.notEqual(sections[1].lines[0].chords[0].id, source.lines[0].chords[0].id);
});

test("plain pasted letter stays in one section and preserves every line break", () => {
  const blocks = splitPlainTextSections("Primera estrofa\nlínea dos\n\nSegunda estrofa");
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].type, "verse");
  assert.equal(blocks[0].label, "Letra");
  assert.equal(blocks[0].text, "Primera estrofa\nlínea dos\n\nSegunda estrofa");
});

test("same section type can repeat as independent sections", () => {
  const sections = [];
  insertOrderedSection(sections, 0, "verse", () => "verse-1", "Verso 1");
  insertOrderedSection(sections, 1, "verse", () => "verse-2", "Verso 2");
  assert.deepEqual(sections.map((section) => [section.type, section.id, section.label]), [
    ["verse", "verse-1", "Verso 1"],
    ["verse", "verse-2", "Verso 2"],
  ]);
});

test("letter and instrumental sections interleave in exact free order", () => {
  const types = ["introduction", "verse", "pique", "chorus", "guitar_solo", "verse", "fuga", "final_fuga"];
  let id = 0;
  const sections = types.map((type, index) =>
    createOrderedSection(type, () => `section-${++id}`, type === "verse" && index === 5 ? "Verso 2" : null)
  );
  assert.deepEqual(sections.map((section) => section.type), types);
  assert.equal(sections[5].label, "Verso 2");
});

test("ordered sections and custom titles round-trip through ChordPro", () => {
  let id = 0;
  const source = generateChordPro({
    title: "Orden libre",
    artist: "MAMBA",
    key: "C",
    sections: [
      { id: "1", type: "introduction", label: "Introducción", lines: [{ type: "instrumental", text: "", chords: [{ name: "C", offset: 0 }] }] },
      { id: "2", type: "verse", label: "Verso", lines: [{ type: "lyric", text: "Primera letra", chords: [{ name: "G", offset: 0 }] }] },
      { id: "3", type: "pique", label: "Pique", lines: [{ type: "instrumental", text: "", chords: [{ name: "Am", offset: 0 }] }] },
      { id: "4", type: "chorus", label: "Estribillo", lines: [{ type: "lyric", text: "Estribillo", chords: [{ name: "F", offset: 0 }] }] },
      { id: "5", type: "guitar_solo", label: "Solo guitarra", lines: [{ type: "instrumental", text: "", chords: [{ name: "C", offset: 0 }] }] },
      { id: "6", type: "verse", label: "Verso 2", lines: [{ type: "lyric", text: "Segunda letra", chords: [{ name: "G", offset: 0 }] }] },
      { id: "7", type: "fuga", label: "Fuga", lines: [{ type: "instrumental", text: "", chords: [{ name: "D", offset: 0 }] }] },
      { id: "8", type: "final_fuga", label: "Fuga final", lines: [{ type: "instrumental", text: "", chords: [{ name: "C", offset: 0 }] }] },
    ],
  });
  const imported = parseChordProImport(source, () => `import-${++id}`);
  assert.deepEqual(
    imported.sections.map((section) => [section.type, section.label]),
    [
      ["introduction", "Introducción"],
      ["verse", "Verso"],
      ["pique", "Pique"],
      ["chorus", "Estribillo"],
      ["guitar_solo", "Solo guitarra"],
      ["verse", "Verso 2"],
      ["fuga", "Fuga"],
      ["final_fuga", "Fuga final"],
    ],
  );
});

test("moving sections remains undoable and redoable", () => {
  const sections = [
    createOrderedSection("introduction", () => "intro"),
    createOrderedSection("verse", () => "verse"),
  ];
  const history = createEditorHistory({ sections });
  const moved = cloneEditorState({ sections });
  moveSection(moved.sections, "verse", "up");
  history.push(moved);
  const undone = history.undo(moved);
  assert.deepEqual(undone.draft.sections.map((section) => section.id), ["intro", "verse"]);
  const redone = history.redo(undone.draft);
  assert.deepEqual(redone.draft.sections.map((section) => section.id), ["verse", "intro"]);
});

test("section structure is saveable without loss of identifiers lines or labels", () => {
  const sections = [
    createOrderedSection("verse", () => "verse-1", "Verso 1"),
    createOrderedSection("guitar_solo", () => "solo-1", "Solo final"),
  ];
  sections[0].lines = [{ id: "line-1", type: "lyric", text: "Letra", chords: [{ id: "chord-1", name: "C", offset: 0 }] }];
  sections[1].lines = [{ id: "line-2", type: "instrumental", text: "", chords: [{ id: "chord-2", name: "G", offset: 0 }] }];
  const draft = { title: "Guardar", artist: "MAMBA", key: "C", sections };
  const source = generateChordPro(draft);
  let id = 0;
  const restored = parseChordProImport(source, () => `new-${++id}`);
  assert.deepEqual(restored.sections.map((section) => [section.type, section.label]), [
    ["verse", "Verso 1"],
    ["guitar_solo", "Solo final"],
  ]);
  assert.equal(restored.sections[0].lines[0].text, "Letra");
  assert.equal(restored.sections[1].lines[0].type, "instrumental");
});

test("legacy ordered-less songs remain compatible", () => {
  let id = 0;
  const imported = parseChordProImport([
    "{title: Anterior}",
    "{artist: MAMBA}",
    "{key: C}",
    "{start_of_verse}",
    "[C]Canción anterior",
    "{end_of_verse}",
  ].join("\n"), () => String(++id));
  assert.equal(imported.sections[0].type, "verse");
  assert.equal(imported.sections[0].lines[0].text, "Canción anterior");
  assert.equal(imported.sections[0].label, "Verso");
});

test("legacy lyric lines remain compatible with instrumental model", () => {
  let id = 0;
  const imported = parseChordProImport([
    "{title: Canción anterior}",
    "{artist: MAMBA}",
    "{key: C}",
    "{start_of_verse}",
    "[C]Letra anterior",
    "{end_of_verse}",
  ].join("\n"), () => String(++id));
  assert.equal(imported.sections[0].lines[0].type, "lyric");
  assert.equal(imported.sections[0].lines[0].text, "Letra anterior");
  assert.deepEqual(imported.sections[0].lines[0].chords.map((chord) => chord.name), ["C"]);
});

test("drag-style section movement supports exact free positions in both directions", () => {
  const sections = [
    createOrderedSection("introduction", () => "intro"),
    createOrderedSection("verse", () => "verse"),
    createOrderedSection("pique", () => "pique"),
  ];
  assert.equal(moveSectionTo(sections, "intro", 2), true);
  assert.deepEqual(sections.map((section) => section.id), ["verse", "pique", "intro"]);
  assert.equal(moveSectionTo(sections, "intro", 0), true);
  assert.deepEqual(sections.map((section) => section.id), ["intro", "verse", "pique"]);
});

test("dragging a section to an insertion slot preserves exact before, between and after positions", () => {
  const sections = ["intro", "verse", "outro"].map((id) => ({ id }));
  assert.equal(moveSectionToSlot(sections, "outro", 0), true);
  assert.deepEqual(sections.map((section) => section.id), ["outro", "intro", "verse"]);
  assert.equal(moveSectionToSlot(sections, "outro", 2), true);
  assert.deepEqual(sections.map((section) => section.id), ["intro", "outro", "verse"]);
  assert.equal(moveSectionToSlot(sections, "intro", sections.length), true);
  assert.deepEqual(sections.map((section) => section.id), ["outro", "verse", "intro"]);
  assert.equal(moveSectionToSlot(sections, "intro", sections.length), false);
});

test("ChordPro round-trip preserves stable section and line identifiers", () => {
  const source = generateChordPro({
    title: "IDs",
    artist: "MAMBA",
    key: "C",
    sections: [{
      id: "section-stable",
      type: "verse",
      label: "Verso 1",
      lines: [{ id: "line-stable", type: "lyric", text: "Letra", chords: [{ name: "C", offset: 0 }] }],
    }],
  });
  const imported = parseChordProImport(source, () => "generated-fallback");
  assert.equal(imported.sections[0].id, "section-stable");
  assert.equal(imported.sections[0].lines[0].id, "line-stable");
});

test("consecutive repeated sections render separate section headings", () => {
  const parsed = parseChordPro([
    "{start_of_chorus}",
    "Primero",
    "{end_of_chorus}",
    "{start_of_chorus}",
    "Segundo",
    "{end_of_chorus}",
  ].join("\n"));
  const html = renderSections(parsed.sections, 0, false);
  assert.equal((html.match(/Estribillo/g) ?? []).length, 2);
  assert.match(html, /Primero/);
  assert.match(html, /Segundo/);
});

test("marked repeated lyrics receive independent differentiated labels", () => {
  const blocks = splitMarkedSections([
    "[VERSO]",
    "Primera",
    "[VERSO]",
    "Segunda",
  ].join("\n"));
  assert.deepEqual(blocks.map((block) => [block.type, block.label]), [
    ["verse", undefined],
    ["verse", "Verso 2"],
  ]);
});

test("musical pasted block becomes one letter section without heading heuristics", () => {
  const text = [
    "NO PUEDO MAS        E-",
    "",
    "TECLADO",
    "",
    "E-   B-   C   D   G",
    "",
    "E-                    B-",
    "",
    "Este dolor me hace sufrir,",
    "",
    "C       D       G",
    "",
    "estar sin ti ya no es vivir.       BIS",
    "",
    "C       D       E-",
    "",
    "Amor, quiero volver.",
    "E-                         A-",
    "",
    "No puedo mas vivir sin ti,",
    "D                  G",
    "",
    "la soledad me va a matar.",
    "",
    "Em                 D",
    "",
    "Que tonto fui, dejarte ir...",
    "",
    "C       D       E-",
    "",
    "Yo sin tu amor no soy feliz.",
    "",
    "SOLO GUITARRA",
  ].join("\n");

  const blocks = splitPlainTextSections(text);
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0].label, "Letra");

  let id = 0;
  const lines = createLinesFromText(text, () => `line-${++id}`);
  assert.equal(lines.length, text.split("\n").length);
  assert.equal(lines.some((line) => line.type === "instrumental" && line.text === ""), true);
  assert.equal(lines.find((line) => line.text === "TECLADO")?.type, "lyric");
  assert.equal(lines.find((line) => line.text === "SOLO GUITARRA")?.type, "lyric");
});

test("text import keeps blank lines and chord-only lines individually editable", () => {
  let id = 0;
  const lines = createLinesFromText("[C]Este dolor\n\nE-   B-   C\n[C]Sin sufrir", () => `line-${++id}`);
  assert.equal(lines[0].type, "lyric");
  assert.equal(lines[0].text, "Este dolor");
  assert.deepEqual(lines[0].chords.map((chord) => chord.name), ["C"]);
  assert.equal(lines[1].type, "lyric");
  assert.equal(lines[1].text, "");
  assert.deepEqual(lines[2].chords.map((chord) => chord.name), ["E-", "B-", "C"]);
  assert.equal(lines[2].type, "instrumental");
  assert.equal(lines[3].text, "Sin sufrir");
});

test("chords can be inserted and removed on plain text and instrumental lines", () => {
  let id = 0;
  const lines = createLinesFromText("Amor\n\nE-   B-", () => `line-${++id}`);
  lines[0].chords = insertChordAtOffset(lines[0].chords, "C", 2, lines[0].text.length);
  assert.deepEqual(lines[0].chords.map((chord) => chord.name), ["C"]);
  assert.equal(lines[0].chords[0].offset, 2);
  lines[2].chords = lines[2].chords.filter(() => false);
  assert.equal(lines[2].chords.length, 0);
  assert.equal(lines[2].type, "instrumental");
});

test("plain letter with chord-only lines round-trips through ChordPro", () => {
  let id = 0;
  const lines = createLinesFromText("[C]Este dolor\n\n[E-] [B-] [C]\nSin ti", () => `line-${++id}`);
  const source = generateChordPro({
    title: "Block",
    artist: "MAMBA",
    key: "C",
    sections: [{ id: "letter", type: "verse", label: "Letra", lines }],
  });
  const imported = parseChordProImport(source, () => `import-${++id}`);
  assert.equal(imported.sections.length, 1);
  assert.equal(imported.sections[0].label, "Letra");
  assert.deepEqual(
    imported.sections[0].lines.map((line) => [line.type, line.text]),
    [["lyric", "Este dolor"], ["lyric", ""], ["instrumental", ""], ["lyric", "Sin ti"]],
  );
  assert.deepEqual(imported.sections[0].lines[2].chords.map((chord) => chord.name), ["E-", "B-", "C"]);
});

test("instrumental and lyric line edits remain undoable and redoable", () => {
  let id = 0;
  const initial = {
    sections: [{
      id: "letter",
      type: "verse",
      label: "Letra",
      lines: createLinesFromText("Una línea\n\nE-   B-", () => `line-${++id}`),
    }],
  };
  const history = createEditorHistory(initial);
  const edited = cloneEditorState(initial);
  edited.sections[0].lines[0].text = "Una línea modificada";
  edited.sections[0].lines[2].chords = [];
  assert.equal(history.push(edited), true);
  const undone = history.undo(edited);
  assert.equal(undone.draft.sections[0].lines[0].text, "Una línea");
  assert.equal(undone.draft.sections[0].lines[2].chords.length, 2);
  const redone = history.redo(undone.draft);
  assert.equal(redone.draft.sections[0].lines[0].text, "Una línea modificada");
  assert.equal(redone.draft.sections[0].lines[2].chords.length, 0);
});

test("generated ChordPro preserves tuning and capo metadata", () => {
  const source = generateChordPro({
    title: "Canción original",
    artist: "Artista original",
    key: "G",
    tuning: "E A D G B E",
    capo: 3,
    sections: [{
      type: "verse",
      lines: [{ text: "Letra original", chords: [{ id: "1", name: "G", offset: 0 }] }],
    }],
  });
  assert.match(source, /\{tuning: E A D G B E\}/);
  assert.match(source, /\{capo: 3\}/);
  assert.match(source, /\[G\]Letra original/);
});

test("new editor drafts default to standard tuning and capo zero", () => {
  const draft = createEmptyDraft();

  assert.equal(draft.tuning, "E A D G B E");
  assert.equal(draft.capo, 0);
});

test("existing-song recovery restores ChordPro tuning and normalizes capo", () => {
  const draft = createDraftFromExistingSong({
    id: "song-uuid",
    title: "Canción",
    artist: "Artista",
    chordpro_content: [
      "{title: Canción}",
      "{artist: Artista}",
      "{key: G}",
      "{tuning: Drop D}",
      "{capo: 3}",
      "{start_of_verse}",
      "Letra",
      "{end_of_verse}",
    ].join("\n"),
  });

  assert.equal(draft.tuning, "Drop D");
  assert.equal(draft.capo, 3);
  assert.equal(normalizeCapo("0"), 0);
  assert.equal(normalizeCapo("3.5"), "3.5");
});

test("existing-song recovery preserves the demo flag for later updates", () => {
  const draft = createDraftFromExistingSong({
    id: "demo-song-uuid",
    title: "Canción demo",
    artist: "Artista",
    demo: true,
    chordpro_content: [
      "{title: Canción demo}",
      "{artist: Artista}",
      "{key: C}",
      "{start_of_verse}",
      "Letra",
      "{end_of_verse}",
    ].join("\n"),
  });

  assert.equal(draft.is_demo, true);
});

test("song validation rejects unsafe tuning and invalid capo values", () => {
  const draft = createEmptyDraft();
  draft.title = "Canción";
  draft.artist = "Artista";
  draft.sections[0].lines[0].text = "Letra";
  assert.deepEqual(validateSong(draft), []);

  draft.capo = -1;
  assert.ok(validateSong(draft).some((error) => error.includes("capo")));
  draft.capo = 1.5;
  assert.ok(validateSong(draft).some((error) => error.includes("capo")));
  draft.capo = 0;
  draft.tuning = "Drop D\n{capo: 7}";
  assert.ok(validateSong(draft).some((error) => error.includes("afinación")));
});

test("tuning and capo survive editor recovery and ChordPro regeneration", () => {
  const original = {
    title: "Afinación",
    artist: "Artista",
    key: "D",
    tuning: "D A D G A D",
    capo: 0,
    sections: [{
      type: "verse",
      lines: [{ text: "Letra", chords: [{ name: "D", offset: 0 }] }],
    }],
  };
  const source = generateChordPro(original);
  const recovered = createDraftFromExistingSong({
    id: "song-tuning-uuid",
    ...original,
    chordpro_content: source,
    status: "draft",
  });

  assert.match(source, /\{tuning: D A D G A D\}/);
  assert.match(source, /\{capo: 0\}/);
  assert.equal(recovered.tuning, original.tuning);
  assert.equal(recovered.capo, 0);
  assert.match(generateChordPro(recovered), /\{capo: 0\}/);
});

test("plain-text import normalizes legacy minor chords without changing canonical minors", () => {
  const imported = parsePlainTextImport("E- B- A- D- C- Em Am", testIdFactory());
  const chords = imported.sections[0].lines[0].chords.map((chord) => chord.name);

  assert.deepEqual(chords, ["Em", "Bm", "Am", "Dm", "Cm", "Em", "Am"]);
});

test("plain-text import recognizes controlled instrumental section headings", () => {
  const imported = parsePlainTextImport(
    "TECLADO\nE- B- C D G\nSOLO GUITARRA\nEm Am\nFUGA FINAL\nD",
    testIdFactory(),
  );

  assert.deepEqual(imported.sections.map((section) => [section.type, section.label]), [
    ["custom", "TECLADO"],
    ["guitar_solo", "SOLO GUITARRA"],
    ["final_fuga", "FUGA FINAL"],
  ]);
  assert.deepEqual(imported.sections[0].lines[0].chords.map((chord) => chord.name), [
    "Em", "Bm", "C", "D", "G",
  ]);
  assert.equal(imported.sections[0].lines[0].type, "instrumental");
});

test("plain-text import recognizes an initial artist-title header as metadata", () => {
  const imported = parsePlainTextImport(
    "\nARTISTA DE PRUEBA - TÍTULO DE PRUEBA\n\nTexto del cuerpo",
    testIdFactory(),
  );

  assert.equal(imported.metadata.artist, "ARTISTA DE PRUEBA");
  assert.equal(imported.metadata.title, "TÍTULO DE PRUEBA");
  assert.ok(imported.sections.flatMap((section) => section.lines)
    .some((line) => line.text === "Texto del cuerpo"));
  assert.ok(!imported.sections.flatMap((section) => section.lines)
    .some((line) => line.text.includes("ARTISTA DE PRUEBA")));
});

test("plain-text import does not consume a mixed-case line containing a dash", () => {
  const imported = parsePlainTextImport("Una frase - continúa aquí", testIdFactory());

  assert.equal(imported.metadata.title, "");
  assert.equal(imported.metadata.artist, "");
  assert.equal(imported.sections[0].lines[0].text, "Una frase - continúa aquí");
});

test("chord rows after an instrumental section attach to the following lyric line", () => {
  const imported = parsePlainTextImport(
    "TECLADO\nE- B- C D G\n\nE-                    B-\ntexto de prueba con longitud suficiente",
    testIdFactory(),
  );
  const [instrumentalSection, lyricSection] = imported.sections;
  const lyric = lyricSection.lines.find((line) => line.text.length > 0);

  assert.equal(instrumentalSection.label, "TECLADO");
  assert.equal(instrumentalSection.lines[0].type, "instrumental");
  assert.equal(lyric.text, "texto de prueba con longitud suficiente");
  assert.deepEqual(
    lyric.chords.map(({ name, offset }) => [name, offset]),
    [["Em", 0], ["Bm", 22]],
  );
});

test("plain-text import recognizes every supported section heading", () => {
  const headings = [
    "TECLADO",
    "INTRODUCCIÓN",
    "INTRO",
    "PIQUE",
    "SOLO GUITARRA",
    "SOLO",
    "FUGA",
    "FUGA FINAL",
  ];
  const imported = parsePlainTextImport(
    headings.map((heading) => `${heading}\nC`).join("\n"),
    testIdFactory(),
  );

  assert.deepEqual(imported.sections.map((section) => section.label), headings);
});

test("plain-text import maps spaced and tabbed chord columns onto the following lyric", () => {
  const spaced = parsePlainTextImport("C       G\none two three", testIdFactory());
  const tabbed = parsePlainTextImport("C\tG\nabcdefghijk", testIdFactory());

  assert.deepEqual(
    spaced.sections[0].lines[0].chords.map(({ name, offset, needsReview }) => ({ name, offset, needsReview })),
    [
      { name: "C", offset: 0, needsReview: false },
      { name: "G", offset: 8, needsReview: false },
    ],
  );
  assert.deepEqual(
    tabbed.sections[0].lines[0].chords.map(({ name, offset }) => ({ name, offset })),
    [{ name: "C", offset: 0 }, { name: "G", offset: 8 }],
  );
});

test("plain-text import marks chord positions for review when source rows are ambiguous", () => {
  const imported = parsePlainTextImport("C\nG\nabcdef", testIdFactory());
  const chords = imported.sections[0].lines[0].chords;

  assert.deepEqual(chords.map(({ name }) => name), ["C", "G"]);
  assert.ok(chords.every((chord) => chord.needsReview));
  assert.ok(chords[1].offset > chords[0].offset);
});

test("plain-text import detects inline chords but leaves ordinary prose alone", () => {
  const imported = parsePlainTextImport(
    "C  Esta frase tiene acorde\nA veces vuelvo a casa",
    testIdFactory(),
  );
  const [chordLine, proseLine] = imported.sections[0].lines;

  assert.equal(chordLine.text, "  Esta frase tiene acorde");
  assert.deepEqual(chordLine.chords.map((chord) => chord.name), ["C"]);
  assert.equal(chordLine.chords[0].needsReview, true);
  assert.equal(proseLine.text, "A veces vuelvo a casa");
  assert.deepEqual(proseLine.chords, []);
});

test("plain-text import preserves blank lines, BIS, comments and source order", () => {
  const imported = parsePlainTextImport(
    "Verso\nC\nprimera línea\n\nBIS\nG\nsegunda línea",
    testIdFactory(),
  );
  const lines = imported.sections[0].lines;

  assert.deepEqual(lines.map((line) => line.text), [
    "Verso", "primera línea", "", "BIS", "segunda línea",
  ]);
  assert.deepEqual(lines[1].chords.map((chord) => chord.name), ["C"]);
  assert.deepEqual(lines[4].chords.map((chord) => chord.name), ["G"]);
});

test("plain-text import does not treat arbitrary uppercase text as a section", () => {
  const imported = parsePlainTextImport("VERSO\nBIS\nNO PUEDO MAS", testIdFactory());

  assert.equal(imported.sections.length, 1);
  assert.deepEqual(imported.sections[0].lines.map((line) => line.text), [
    "VERSO", "BIS", "NO PUEDO MAS",
  ]);
});

test("the original NO PUEDO MAS source retains its instrumental sections and musical text", async () => {
  const source = await readFile(
    new URL("../docs/auditoria/_insumos_locales/Contenido_Original_MAMBA_por_bloque.jsonl", import.meta.url),
    "utf8",
  );
  const record = source
    .split("\n")
    .filter(Boolean)
    .map((line) => JSON.parse(line))
    .find((item) =>
      item.source_file === "TANDA 1.html"
      && item.block_position === 4
      && item.heading_candidate === "MIGUEL ORIAS - NO PUEDO MAS"
    );
  assert.ok(record, "the local original source block should exist");

  const imported = parsePlainTextImport(record.full_original_text, testIdFactory());
  const labels = imported.sections.map((section) => section.label);

  assert.ok(labels.includes("TECLADO"));
  assert.ok(labels.includes("SOLO GUITARRA"));
  assert.equal(imported.sections.at(-1).type, "guitar_solo");
  assert.ok(imported.sections.flatMap((section) => section.lines).some((line) => line.text === "BIS"));
  assert.ok(imported.sections.flatMap((section) => section.lines).some((line) =>
    line.text.startsWith("https://www.youtube.com/")
  ));
  assert.ok(imported.sections.flatMap((section) => section.lines)
    .flatMap((line) => line.chords)
    .some((chord) => chord.name === "Em"));

  const exported = generateChordPro({
    ...imported.metadata,
    title: "NO PUEDO MAS",
    artist: "MIGUEL ORIAS",
    sections: imported.sections,
  });
  const recovered = parseChordProImport(exported, testIdFactory());
  const signature = (sections) => sections.map((section) => ({
    type: section.type,
    label: section.label,
    lines: section.lines.map((line) => ({
      type: line.type,
      text: line.text,
      chords: line.chords.map((chord) => ({ name: chord.name, offset: chord.offset })),
    })),
  }));
  assert.deepEqual(signature(recovered.sections), signature(imported.sections));
});

test("plain-text import exports and reimports section order, blank lines and chords", () => {
  const imported = parsePlainTextImport(
    "TECLADO\nE- B- C\n\nINTRO\n[C]Letra con [G]acordes\nSOLO",
    testIdFactory(),
  );
  const song = {
    ...imported.metadata,
    title: "Prueba de importación",
    artist: "Artista",
    sections: imported.sections,
  };
  const exported = generateChordPro(song);
  const recovered = parseChordProImport(exported, testIdFactory());

  assert.deepEqual(
    recovered.sections.map((section) => [section.type, section.label]),
    song.sections.map((section) => [section.type, section.label]),
  );
  assert.deepEqual(
    recovered.sections.slice(0, 2).flatMap((section) =>
      section.lines.map((line) => ({ text: line.text, chords: line.chords.map((chord) => chord.name) }))
    ),
    song.sections.slice(0, 2).flatMap((section) =>
      section.lines.map((line) => ({ text: line.text, chords: line.chords.map((chord) => chord.name) }))
    ),
  );
});

test("empty recognized sections keep their order through ChordPro", () => {
  const imported = parsePlainTextImport(
    "TECLADO\nINTRO\n[C]Línea\nSOLO",
    testIdFactory(),
  );
  const exported = generateChordPro({
    ...imported.metadata,
    title: "Prueba",
    artist: "Artista",
    sections: imported.sections,
  });
  const recovered = parseChordProImport(exported, testIdFactory());

  assert.deepEqual(
    recovered.sections.map(({ type, label, lines }) => [type, label, lines.length]),
    imported.sections.map(({ type, label, lines }) => [type, label, lines.length]),
  );
});

test("existing-song editor update uses UUID and not creation", async () => {
  const editor = await readFile(new URL("../assets/js/song-editor/song-editor.js", import.meta.url), "utf8");
  const repository = await readFile(new URL("../assets/js/catalog/supabase-song.repository.js", import.meta.url), "utf8");
  assert.match(editor, /draft\.existingId\s*\?\s*await repository\.updateSong/);
  assert.match(repository, /\.update\(payload\)\.eq\("id", id\)/);
  assert.doesNotMatch(repository, /\.insert\(payload\).*\.eq\("id"/);
});

test("administrative lifecycle uses status updates and delete is admin-gated by UI", async () => {
  const main = await readFile(new URL("../assets/js/main.js", import.meta.url), "utf8");
  const repository = await readFile(new URL("../assets/js/catalog/supabase-song.repository.js", import.meta.url), "utf8");
  assert.match(main, /if \(!administratorState\.isAdmin\) return/);
  assert.match(main, /data-delete-song/);
  assert.match(main, /publishSong/);
  assert.match(main, /archiveSong/);
  assert.match(repository, /status:\s*\["draft", "published", "archived"\]/);
  assert.match(repository, /updateStatus\(id, "published"\)/);
  assert.match(repository, /updateStatus\(id, "archived"\)/);
});

test("public interface exposes an accessible sidebar administration entry", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /data-admin-open/);
  assert.match(html, /Administración/);
  assert.match(html, /data-admin-login-form/);
  assert.match(html, /name="email"/);
  assert.match(html, /name="password"/);
  assert.match(html, /data-session-status/);
  assert.match(html, /Consulta pública/);
});

test("editor exposes named color controls and stores appearance preferences locally", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const editor = await readFile(new URL("../assets/js/song-editor/song-editor.js", import.meta.url), "utf8");
  const preferences = await readFile(new URL("../assets/js/appearance-preferences.js", import.meta.url), "utf8");
  assert.match(editor, /data-appearance-open>Personalizar colores<\/button>/);
  assert.match(html, /id="appearance-title">Personalizar colores<\/h2>/);
  assert.match(html, /Color de la letra/);
  assert.match(html, /Color de los acordes/);
  assert.match(html, /Fondo de la vista previa/);
  assert.match(preferences, /localStorage/);
  assert.match(html, /solo en este navegador/);
});

test("administrative UI initializes from auth repository and checks is_admin", async () => {
  const main = await readFile(new URL("../assets/js/main.js", import.meta.url), "utf8");
  const auth = await readFile(new URL("../assets/js/auth/auth.repository.js", import.meta.url), "utf8");
  assert.match(main, /isAdministrator\(session\)/);
  assert.match(main, /no está registrada como administradora/i);
  assert.match(main, /renderAdminState\(\{ session: null, isAdmin: false \}\)/);
  assert.match(main, /authRepository\.signOut\(\)/);
  assert.match(auth, /rpc\("is_admin"\)/);
  assert.doesNotMatch(auth, /service_role/);
});

test("public catalog contains only published songs plus the explicitly marked local demo", () => {
  const visible = selectPublicSongs([
    { id: "published", status: "published" },
    { id: "draft-remote", status: "draft" },
    { id: "archived-remote", status: "archived" },
  ], [
    { id: "published", status: "published" },
    { id: "draft-local", status: "draft" },
    { id: "archived-local", status: "archived" },
    { id: "unclassified-local" },
    { id: "demo-local", demo: true },
  ]);

  assert.deepEqual(visible.map((song) => song.id), ["published", "demo-local"]);
});

test("direct administrative routes require a verified administrator state", () => {
  for (const route of ["administracion", "admin-cancion", "agregar-cancion"]) {
    assert.equal(canAccessRoute(route, false), false, route);
    assert.equal(canAccessRoute(route, true), true, route);
  }
  for (const route of ["canciones", "cancion", "inicio"]) {
    assert.equal(canAccessRoute(route, false), true, route);
  }
});

test("public and administrative interfaces have separate routes and status filters", async () => {
  const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
  const main = await readFile(new URL("../assets/js/main.js", import.meta.url), "utf8");
  assert.match(html, /data-route="administracion" data-admin-only hidden/);
  assert.match(html, /data-admin-song-status/);
  assert.match(html, /data-admin-create-song/);
  assert.match(html, /id="song-list-genre"/);
  assert.match(html, /id="song-list-category"/);
  assert.match(main, /if \(!canAccessRoute\(route, administratorState\.isAdmin\)\)/);
  assert.match(main, /if \(isAdminRoute\) addAdminSongActions/);
  assert.match(main, /routeFromHash\(\).*admin-cancion/s);
  assert.match(main, /sessionStorage\.removeItem\("mamba-editing-song"\)/);
});

test("RLS migration restricts anonymous reads and administrative writes", async () => {
  const migration = await readFile(new URL("../supabase/migrations/20261222000000_initial_schema.sql", import.meta.url), "utf8");
  assert.match(migration, /for select\s+to anon\s+using \(status = 'published'\)/i);
  assert.match(migration, /for insert\s+to authenticated\s+with check \(\s*public\.is_admin\(\)/i);
  assert.match(migration, /for update\s+to authenticated\s+using \(public\.is_admin\(\)\)/i);
  assert.match(migration, /for delete\s+to authenticated\s+using \(public\.is_admin\(\)\)/i);
  assert.match(migration, /grant select on table public\.songs to anon/i);
});

test("CSS keeps hidden administrative controls and dialog panels hidden", async () => {
  const styles = await readFile(new URL("../assets/css/styles.css", import.meta.url), "utf8");
  assert.match(styles, /\[hidden\]\s*\{\s*display:\s*none\s*!important;\s*\}/);
});
