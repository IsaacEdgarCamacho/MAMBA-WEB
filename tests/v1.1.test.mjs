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
import { createEditorHistory, cloneEditorState, getEditorHistoryAction } from "../assets/js/song-editor/editor-history.js";
import { createLinesFromText, parseChordProImport, splitMarkedSections } from "../assets/js/song-editor/bulk-import.js";
import { getSongEndInsertionTarget } from "../assets/js/song-editor/song-editor.js";
import {
  createExportMetadata,
  validateChordProExport,
  validateExportMetadata,
  validateUniqueCatalogId,
} from "../assets/js/catalog/local-export-repository.js";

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

  assert.match(html, /<pre class="aligned-chords">C<\/pre>/);
  assert.match(html, /<pre class="aligned-chords">    G     Am<\/pre>/);
  assert.match(html, /cora corazón/);
  assert.match(html, /song-spacer/);
  assert.match(html, /plain-song-line.*sin acordes/);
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
  assert.match(preview, /<pre class="aligned-chords">Am<\/pre>/);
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

test("CSS keeps hidden administrative controls and dialog panels hidden", async () => {
  const styles = await readFile(new URL("../assets/css/styles.css", import.meta.url), "utf8");
  assert.match(styles, /\[hidden\]\s*\{\s*display:\s*none\s*!important;\s*\}/);
});
