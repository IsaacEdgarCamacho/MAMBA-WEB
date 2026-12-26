import { parseChordPro } from "../chordpro/parser.js";
import { validateChord } from "../chordpro/chord-generator.js";

export function createLinesFromText(text, createId) {
  return String(text ?? "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => {
      if (line === "") {
        return { id: createId(), type: "lyric", text: "", chords: [] };
      }

      if (line.includes("[") || line.includes("]")) {
        let textOnly = "";
        let cursor = 0;
        const chords = [];
        const bracketMatches = [...line.matchAll(/\[([^\]]+)\]/g)];
        const onlyChords = bracketMatches.length > 0
          && line.replace(/\[([^\]]+)\]/g, "").trim() === "";
        const legacySpacing = onlyChords
          && bracketMatches.length > 1
          && bracketMatches.slice(1).every((match, index) =>
            line.slice(
              bracketMatches[index].index + bracketMatches[index][0].length,
              match.index,
            ) === " "
          );
        for (const [matchIndex, match] of bracketMatches.entries()) {
          textOnly += line.slice(cursor, match.index);
          const offset = onlyChords
            ? (legacySpacing
              ? matchIndex * 2
              : line.slice(0, match.index).replace(/\[[^\]]+\]/g, "").length)
            : textOnly.length;
          if (validateChord(match[1])) {
            chords.push({
              id: createId(),
              name: match[1],
              offset,
              needsReview: false,
            });
          }
          cursor = match.index + match[0].length;
        }
        textOnly += line.slice(cursor);

        if (chords.length > 0 && textOnly.trim() === "") {
          return {
            id: createId(),
            type: "instrumental",
            text: "",
            chords,
          };
        }
        return { id: createId(), type: "lyric", text: textOnly, chords };
      }

      const chordTokens = line.trim().split(/\s+/).filter(Boolean);
      if (chordTokens.length > 0 && chordTokens.every((token) => validateChord(token))) {
        const chords = [];
        for (const match of line.matchAll(/\S+/g)) {
          if (validateChord(match[0])) {
            chords.push({
              id: createId(),
              name: match[0],
              offset: match.index,
              needsReview: false,
            });
          }
        }
        return {
          id: createId(),
          type: "instrumental",
          text: "",
          chords,
        };
      }

      return { id: createId(), type: "lyric", text: line, chords: [] };
    });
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
    "[INTRODUCCIÓN INSTRUMENTAL]": "introduction",
    "[PIQUE]": "pique",
    "[SOLO GUITARRA]": "guitar_solo",
    "[FUGA]": "fuga",
    "[FUGA FINAL]": "final_fuga",
    "[FINAL]": "final",
  });
  const blocks = [];
  let currentType = null;
  let currentLabel = null;
  let currentLines = [];
  const repeatedLabels = new Map();

  for (const line of normalized.split("\n")) {
    const key = line.trim().toUpperCase();
    if (Object.hasOwn(labels, key) && line.trim() === key) {
      if (currentType && currentLines.length) {
        blocks.push({
          type: currentType,
          ...(currentLabel ? { label: currentLabel } : {}),
          text: currentLines.join("\n"),
        });
      }
      currentType = labels[key];
      const count = (repeatedLabels.get(currentType) ?? 0) + 1;
      repeatedLabels.set(currentType, count);
      currentLabel = count > 1
        ? `${sectionLabelForType(currentType)} ${count}`
        : null;
      currentLines = [];
      continue;
    }
    currentLines.push(line);
  }

  if (currentType && currentLines.length) {
    blocks.push({
      type: currentType,
      ...(currentLabel ? { label: currentLabel } : {}),
      text: currentLines.join("\n"),
    });
  } else if (!currentType) {
    return [{ type: null, text: normalized }];
  }
  return blocks;
}

export function splitPlainTextSections(text) {
  const normalized = String(text ?? "").replace(/\r\n?/g, "\n");
  if (!normalized) return [];
  return [{
    type: "verse",
    label: "Letra",
    text: normalized,
  }];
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
  let currentKey = Symbol("no-section");
  const sectionsByInstance = new Map();
  const preservedDirectives = [];

  for (const [entryIndex, entry] of parsed.sections.entries()) {
    const nextKey = entry.sectionInstance ?? null;
    const hasContent = entry.text !== "" || entry.chords.length > 0;
    if (
      nextKey == null
      && !hasContent
      && (currentKey !== null || current === null)
    ) {
      continue;
    }
    const sectionChanged = nextKey !== currentKey;
    if (sectionChanged) {
      if (current) sections.push(current);
      const hasNamedSection = entry.sectionInstance != null;
      current = {
        id: hasNamedSection ? entry.sectionId || createId() : createId(),
        type: hasNamedSection ? sectionTypeFromLabel(entry.section) : "verse",
        label: hasNamedSection ? entry.section : "Letra",
        sectionInstance: entry.sectionInstance,
        sourceEntryIndices: [],
        lines: [],
      };
      if (hasNamedSection) sectionsByInstance.set(entry.sectionInstance, current);
      currentKey = nextKey;
    }
    current.sourceEntryIndices.push(entryIndex);
    if (entry.lineType === "instrumental" && entry.chords.length > 0) {
      current.lines.push({
        id: entry.lineId || createId(),
        type: "instrumental",
        text: "",
        chords: entry.chords.map((chord, index) => ({
          id: createId(),
          name: chord.chord,
          offset: typeof chord.position === "number" ? chord.position : index * 2,
          needsReview: false,
        })),
      });
      continue;
    }
    if (entry.text === "") {
      current.lines.push({ id: entry.lineId || createId(), type: "lyric", text: "", chords: [] });
      continue;
    }

    const lyricParts = parseLineWithChords(entry.text, createId);
    if (entry.lineId) lyricParts.id = entry.lineId;
    if (entry.lineType === "instrumental") {
      lyricParts.type = "instrumental";
      lyricParts.text = "";
    }
    current.lines.push(lyricParts);
  }
  if (current) sections.push(current);

  if (sections.length === 0) {
    const lyricLines = parsed.sections
      .filter((entry) => entry.text !== "" || parsed.sections.length > 1)
      .map((entry) => entry.text === ""
        ? { id: entry.lineId || createId(), type: "lyric", text: "", chords: [] }
        : (() => {
            const line = parseLineWithChords(entry.text, createId);
            if (entry.lineId) line.id = entry.lineId;
            if (entry.lineType === "instrumental") {
              line.type = "instrumental";
              line.text = "";
            }
            return line;
          })());
    if (lyricLines.length > 0) {
      sections.push({
        id: createId(),
        type: "verse",
        lines: lyricLines,
      });
    }
  }

  const invalidChord = parsed.sections
    .map((entry) => [
      ...(entry.text.match(/\[([^\]]+)\]/g)?.map((match) => match.slice(1, -1)) ?? []),
      ...(entry.chords?.map((chord) => chord.chord) ?? []),
    ])
    .flat()
    .find((chord) => !validateChord(chord));
  if (invalidChord) throw new Error(`El acorde "[${invalidChord}]" no tiene un formato reconocido.`);

  if (sections.length === 0) {
    throw new Error("No se encontró una sección ChordPro válida.");
  }

  for (const directive of parsed.preservedDirectives ?? []) {
    const section = directive.sectionInstance == null
      ? null
      : sectionsByInstance.get(directive.sectionInstance);
    if (!section) {
      if (directive.sectionInstance == null) {
        preservedDirectives.push({ original: directive.original });
      }
      continue;
    }
    const beforeLineIndex = section.sourceEntryIndices.filter((index) => index < directive.lineIndex).length;
    section.preservedDirectives ??= [];
    section.preservedDirectives.push({
      beforeLineIndex,
      original: directive.original,
    });
  }

  for (const directive of parsed.sectionDirectives ?? []) {
    const section = sectionsByInstance.get(directive.sectionInstance);
    if (!section) continue;
    if (directive.kind === "start") section.directiveStart = directive.original;
    else section.directiveEnd = directive.original;
  }

  const importedSections = sections.map((section) => {
    section.originalType = section.type;
    const { sectionInstance, sourceEntryIndices, ...importedSection } = section;
    return importedSection;
  });

  return {
    metadata: {
      title: parsed.metadata.title ?? "",
      artist: parsed.metadata.artist ?? "",
      genre: parsed.metadata.genre ?? "",
      category: parsed.metadata.category ?? "",
      key: parsed.metadata.key ?? "C",
      tuning: parsed.metadata.tuning ?? "E A D G B E",
      capo: parsed.metadata.capo ?? null,
      observations: "",
    },
    sections: importedSections,
    preservedDirectives,
  };
}

function sectionLabelForType(type) {
  return Object.freeze({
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
  })[type] || "Sección";
}

function sectionTypeFromLabel(label) {
  const normalized = String(label).toLowerCase();
  if (normalized === "introducción" || normalized === "introduccion" || normalized.startsWith("introducción ") || normalized.startsWith("introduccion ")) return "introduction";
  if (normalized === "pique" || normalized.startsWith("pique ")) return "pique";
  if (normalized === "fuga final" || normalized.startsWith("fuga final ")) return "final_fuga";
  if (normalized === "solo guitarra" || normalized.startsWith("solo guitarra ") || normalized.startsWith("solo final") || normalized.startsWith("solo de guitarra")) return "guitar_solo";
  if (normalized === "verso" || normalized.startsWith("verso ")) return "verse";
  if (normalized === "estribillo" || normalized.startsWith("estribillo ")) return "chorus";
  if (normalized === "puente" || normalized.startsWith("puente ")) return "bridge";
  if (normalized === "final" || normalized.startsWith("final ")) return "final";
  if (normalized === "outro" || normalized.startsWith("outro ")) return "outro";
  if (normalized === "fuga" || normalized.startsWith("fuga ")) return "fuga";
  return "custom";
}

function parseLineWithChords(line, createId) {
  let text = "";
  let cursor = 0;
  const chords = [];
  const onlyChords = line.replace(/\[([^\]]+)\]/g, "").trim() === "";
  const matches = [...line.matchAll(/\[([^\]]+)\]/g)];
  const legacySpacing = matches.length > 1 && matches.slice(1).every((match, index) =>
    line.slice(matches[index].index + matches[index][0].length, match.index) === " "
  );

  for (const [matchIndex, match] of matches.entries()) {
    if (!onlyChords) text += line.slice(cursor, match.index);
    const visibleOffset = onlyChords
      ? (legacySpacing ? matchIndex * 2 : line.slice(0, match.index).replace(/\[[^\]]+\]/g, "").length)
      : text.length;
    chords.push({
      id: createId(),
      name: match[1],
      offset: visibleOffset,
      needsReview: false,
    });
    cursor = match.index + match[0].length;
  }
  if (!onlyChords) text += line.slice(cursor);
  return { id: createId(), type: onlyChords ? "instrumental" : "lyric", text, chords };
}
