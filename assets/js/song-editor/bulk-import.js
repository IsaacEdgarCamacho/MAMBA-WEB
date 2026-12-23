import { parseChordPro } from "../chordpro/parser.js";
import { validateChord } from "../chordpro/chord-generator.js";

export function createLinesFromText(text, createId) {
  return String(text ?? "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => ({ id: createId(), text: line, chords: [] }));
}

export function splitMarkedSections(text) {
  const normalized = String(text ?? "").replace(/\r\n?/g, "\n");
  const labels = Object.freeze({
    "[INTRODUCCIÓN]": "introduction",
    "[INTRODUCCION]": "introduction",
    "[VERSO]": "verse",
    "[ESTRIBILLO]": "chorus",
    "[PUENTE]": "bridge",
    "[OUTRO]": "outro",
  });
  const blocks = [];
  let currentType = null;
  let currentLines = [];

  for (const line of normalized.split("\n")) {
    const key = line.trim().toUpperCase();
    if (Object.hasOwn(labels, key) && line.trim() === key) {
      if (currentType && currentLines.length) {
        blocks.push({ type: currentType, text: currentLines.join("\n") });
      }
      currentType = labels[key];
      currentLines = [];
      continue;
    }
    currentLines.push(line);
  }

  if (currentType && currentLines.length) {
    blocks.push({ type: currentType, text: currentLines.join("\n") });
  } else if (!currentType) {
    return [{ type: null, text: normalized }];
  }
  return blocks;
}

export function parseChordProImport(source, createId) {
  const text = String(source ?? "");
  if (!text.trim()) {
    throw new Error("Pegá el contenido ChordPro antes de importar.");
  }

  if (!text.includes("{") && !text.includes("[")) {
    throw new Error("El contenido no parece ChordPro: necesita directivas como {title: ...} o acordes entre corchetes.");
  }

  if (text.includes("[") || text.includes("]")) {
    const opens = (text.match(/\[/g) ?? []).length;
    const closes = (text.match(/\]/g) ?? []).length;
    if (opens !== closes) throw new Error("Hay corchetes ChordPro sin cerrar.");
  }

  const parsed = parseChordPro(text);
  const sections = [];
  let current = null;

  for (const entry of parsed.sections) {
    if (entry.section !== current?.label) {
      if (current) sections.push(current);
      if (entry.section) current = {
        id: createId(),
        type: sectionTypeFromLabel(entry.section),
        label: entry.section,
        lines: [],
      };
    }
    if (!current) continue;
    if (entry.text === "") {
      current.lines.push({ id: createId(), text: "", chords: [] });
      continue;
    }

    const lyricParts = parseLineWithChords(entry.text, createId);
    current.lines.push(lyricParts);
  }
  if (current) sections.push(current);

  if (sections.length === 0) {
    const lyricLines = parsed.sections
      .filter((entry) => entry.text !== "" || parsed.sections.length > 1)
      .map((entry) => entry.text === ""
        ? { id: createId(), text: "", chords: [] }
        : parseLineWithChords(entry.text, createId));
    if (lyricLines.length > 0) {
      sections.push({
        id: createId(),
        type: "verse",
        lines: lyricLines,
      });
    }
  }

  const invalidChord = parsed.sections
    .map((entry) => entry.text.match(/\[([^\]]+)\]/g)?.map((match) => match.slice(1, -1)) ?? [])
    .flat()
    .find((chord) => !validateChord(chord));
  if (invalidChord) throw new Error(`El acorde "[${invalidChord}]" no tiene un formato reconocido.`);

  if (sections.length === 0) {
    throw new Error("No se encontró una sección ChordPro válida.");
  }

  return {
    metadata: {
      title: parsed.metadata.title ?? "",
      artist: parsed.metadata.artist ?? "",
      genre: parsed.metadata.genre ?? "",
      category: parsed.metadata.category ?? "",
      key: parsed.metadata.key ?? "C",
      observations: "",
    },
    sections: sections.map(({ label, ...section }) => section),
  };
}

function sectionTypeFromLabel(label) {
  const normalized = String(label).toLowerCase();
  if (normalized === "introducción" || normalized === "introduccion") return "introduction";
  if (normalized === "verso") return "verse";
  if (normalized === "estribillo") return "chorus";
  if (normalized === "puente") return "bridge";
  if (normalized === "outro" || normalized === "final") return "outro";
  return "verse";
}

function parseLineWithChords(line, createId) {
  let text = "";
  let cursor = 0;
  const chords = [];

  for (const match of line.matchAll(/\[([^\]]+)\]/g)) {
    text += line.slice(cursor, match.index);
    chords.push({
      id: createId(),
      name: match[1],
      offset: text.length,
    });
    cursor = match.index + match[0].length;
  }
  text += line.slice(cursor);
  return { id: createId(), text, chords };
}
