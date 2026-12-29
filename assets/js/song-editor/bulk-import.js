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

const plainTextHeaders = new Map([
  ["TECLADO", { type: "custom", label: "TECLADO" }],
  ["INTRODUCCIÓN", { type: "introduction", label: "INTRODUCCIÓN" }],
  ["INTRODUCCION", { type: "introduction", label: "INTRODUCCION" }],
  ["INTRO", { type: "introduction", label: "INTRO" }],
  ["PIQUE", { type: "pique", label: "PIQUE" }],
  ["SOLO GUITARRA", { type: "guitar_solo", label: "SOLO GUITARRA" }],
  ["SOLO", { type: "guitar_solo", label: "SOLO" }],
  ["FUGA", { type: "fuga", label: "FUGA" }],
  ["FUGA FINAL", { type: "final_fuga", label: "FUGA FINAL" }],
]);
const plainTextTabSize = 8;

export function parsePlainTextImport(source, createId) {
  const text = String(source ?? "").replace(/\r\n?/g, "\n");
  if (!text.trim()) throw new Error("Pegá el contenido de texto antes de analizarlo.");

  const sourceLines = text.split("\n");
  const firstContentIndex = sourceLines.findIndex((line) => line.trim() !== "");
  const titleHeaderMatch = /^(.+?)\s+-\s+(.+?)$/.exec(sourceLines[firstContentIndex]?.trim() ?? "");
  const titleHeader = titleHeaderMatch
    && titleHeaderMatch.slice(1).every((value) =>
      !validateChord(value) && value === value.toLocaleUpperCase("es")
    )
    ? titleHeaderMatch
    : null;
  const metadata = {
    title: titleHeader?.[2] ?? "",
    artist: titleHeader?.[1] ?? "",
    genre: "",
    category: "",
    key: "C",
    tuning: "E A D G B E",
    capo: 0,
    observations: "",
  };
  if (titleHeader) sourceLines[firstContentIndex] = "";

  const sections = [];
  let current = createPlainTextSection(createId);
  let currentIsNamed = false;
  let pendingChords = [];
  let chordRowIndex = 0;

  const flushPendingAsInstrumental = () => {
    if (pendingChords.length === 0) return;
    current.lines.push({
      id: createId(),
      type: "instrumental",
      text: "",
      chords: pendingChords.map((chord, index) => ({
        id: createId(),
        name: chord.name,
        offset: index * 2,
        needsReview: false,
      })),
    });
    pendingChords = [];
  };
  const finishCurrentSection = () => {
    if (current.lines.length > 0 || currentIsNamed) {
      if (
        currentIsNamed
        && !current.lines.some((line) =>
          line.text.length > 0 || line.chords.length > 0
        )
      ) {
        current.preserveEmpty = true;
      }
      sections.push(current);
    }
  };

  for (const sourceLine of sourceLines) {
    const heading = plainTextHeaders.get(sourceLine.trim().toLocaleUpperCase("es"));
    if (heading) {
      flushPendingAsInstrumental();
      finishCurrentSection();
      current = createPlainTextSection(createId, heading);
      currentIsNamed = true;
      continue;
    }

    if (sourceLine === "") {
      flushPendingAsInstrumental();
      current.lines.push({ id: createId(), type: "lyric", text: "", chords: [] });
      continue;
    }

    const chordRow = parsePlainTextChordRow(sourceLine);
    if (chordRow) {
      pendingChords.push(...chordRow.map((chord) => ({ ...chord, row: chordRowIndex })));
      chordRowIndex += 1;
      continue;
    }

    const line = parsePlainTextLine(sourceLine, createId);
    if (pendingChords.length > 0 && isPlainTextComment(sourceLine)) {
      flushPendingAsInstrumental();
    } else if (
      pendingChords.length > 0
      && currentIsNamed
      && current.lines.some((item) => item.type === "instrumental" && item.chords.length > 0)
    ) {
      finishCurrentSection();
      current = createPlainTextSection(createId);
      currentIsNamed = false;
      attachPendingChords(line, pendingChords, createId);
      pendingChords = [];
    } else if (pendingChords.length > 0 && currentIsNamed) {
      flushPendingAsInstrumental();
      finishCurrentSection();
      current = createPlainTextSection(createId);
      currentIsNamed = false;
    } else if (pendingChords.length > 0) {
      attachPendingChords(line, pendingChords, createId);
      pendingChords = [];
    } else if (
      currentIsNamed
      && current.lines.some((item) => item.type === "instrumental" && item.chords.length > 0)
    ) {
      finishCurrentSection();
      current = createPlainTextSection(createId);
      currentIsNamed = false;
    }

    current.lines.push(line);
  }

  flushPendingAsInstrumental();
  finishCurrentSection();

  return {
    metadata,
    sections,
    preservedDirectives: [],
  };
}

function createPlainTextSection(createId, heading = null) {
  return {
    id: createId(),
    type: heading?.type ?? "verse",
    label: heading?.label ?? "Letra",
    lines: [],
  };
}

function parsePlainTextChordRow(line) {
  const tokens = [...line.matchAll(/\S+/g)];
  if (tokens.length === 0) return null;
  const chords = tokens.map((token) => {
    const name = normalizePlainTextChord(token[0]);
    return validateChord(name)
      ? { name, column: visualColumn(line, token.index) }
      : null;
  });
  return chords.every(Boolean) ? chords : null;
}

function normalizePlainTextChord(value) {
  const chord = String(value);
  const legacyMinor = /^([A-G](?:#|b)?)-$/.exec(chord);
  return legacyMinor ? `${legacyMinor[1]}m` : chord;
}

function parsePlainTextLine(line, createId) {
  const bracketedChords = [...line.matchAll(/\[([^\]]+)\]/g)];
  if (bracketedChords.length === 0) {
    const inlineChords = parsePlainTextInlineChords(line, createId);
    if (inlineChords) return inlineChords;
    return { id: createId(), type: "lyric", text: line, chords: [] };
  }

  let invalidChord = false;
  const normalizedLine = line.replace(/\[([^\]]+)\]/g, (match, chord) => {
    const normalized = normalizePlainTextChord(chord);
    if (!validateChord(normalized)) {
      invalidChord = true;
      return match;
    }
    return `[${normalized}]`;
  });
  if (invalidChord) return { id: createId(), type: "lyric", text: line, chords: [] };
  return createLinesFromText(normalizedLine, createId)[0];
}

function parsePlainTextInlineChords(line, createId) {
  const tokens = [...line.matchAll(/\S+/g)];
  let chordCount = 0;
  while (chordCount < tokens.length) {
    const chord = normalizePlainTextChord(tokens[chordCount][0]);
    if (!validateChord(chord)) break;
    chordCount += 1;
  }
  if (chordCount === 0 || chordCount === tokens.length) return null;

  const lastChord = tokens[chordCount - 1];
  const firstLyric = tokens[chordCount];
  const separator = line.slice(lastChord.index + lastChord[0].length, firstLyric.index);
  if (chordCount === 1 && separator.length < 2 && !separator.includes("\t")) return null;

  let text = "";
  let cursor = 0;
  const chords = [];
  for (const token of tokens.slice(0, chordCount)) {
    text += line.slice(cursor, token.index);
    chords.push({
      id: createId(),
      name: normalizePlainTextChord(token[0]),
      offset: text.length,
      needsReview: true,
    });
    cursor = token.index + token[0].length;
  }
  text += line.slice(cursor);
  return { id: createId(), type: "lyric", text, chords };
}

function attachPendingChords(line, pendingChords, createId) {
  const text = line.type === "instrumental" ? "" : line.text;
  const columns = pendingChords.map((chord) => chord.column);
  const textWidth = visualColumn(text, text.length);
  const rowsAreUnambiguous = new Set(pendingChords.map((chord) => chord.row)).size <= 1;
  const columnsFit = columns.every((column) => column <= textWidth);
  const columnsAreDistinct = new Set(columns).size === columns.length;
  const confident = rowsAreUnambiguous && columnsFit && columnsAreDistinct;
  const positions = confident
    ? columns.map((column) => offsetAtVisualColumn(text, column))
    : distributeOffsets(text.length, pendingChords.length);
  const chords = pendingChords.map((chord, index) => ({
    id: createId(),
    name: chord.name,
    offset: positions[index],
    needsReview: !confident,
  }));
  line.chords = [...chords, ...(line.chords ?? [])]
    .sort((left, right) => left.offset - right.offset);
}

function visualColumn(text, endOffset) {
  let column = 0;
  let offset = 0;
  for (const character of text) {
    if (offset >= endOffset) break;
    column += character === "\t" ? plainTextTabSize - (column % plainTextTabSize) : 1;
    offset += character.length;
  }
  return column;
}

function offsetAtVisualColumn(text, targetColumn) {
  let column = 0;
  let offset = 0;
  for (const character of text) {
    const width = character === "\t" ? plainTextTabSize - (column % plainTextTabSize) : 1;
    if (column + width > targetColumn) return offset;
    column += width;
    offset += character.length;
  }
  return text.length;
}

function distributeOffsets(textLength, chordCount) {
  if (chordCount <= 1 || textLength <= 1) return Array(chordCount).fill(0);
  return Array.from({ length: chordCount }, (_, index) =>
    Math.round(index * (textLength - 1) / (chordCount - 1))
  );
}

function isPlainTextComment(line) {
  return /^(?:https?:\/\/|www\.)\S+$/i.test(line.trim())
    || /^(?:(?:un|dos|tres|cuatro|cinco|\d+)\s+)?(?:tiempos|compases)$/i.test(line.trim());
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

  if (
    sections.length === 0
    && !parsed.sectionDirectives?.some((directive) => directive.kind === "start")
  ) {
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

  for (const directive of parsed.sectionDirectives ?? []) {
    if (directive.kind !== "start" || sectionsByInstance.has(directive.sectionInstance)) continue;
    const heading = sectionFromDirective(directive.original);
    const section = {
      id: directive.sectionId || createId(),
      type: heading.type,
      label: heading.label,
      originalType: heading.type,
      directiveStart: directive.original,
      directiveEnd: parsed.sectionDirectives.find((item) =>
        item.kind === "end" && item.sectionInstance === directive.sectionInstance
      )?.original,
      preserveEmpty: true,
      sectionInstance: directive.sectionInstance,
      sourceEntryIndices: [],
      lines: [],
    };
    sectionsByInstance.set(directive.sectionInstance, section);
    sections.push(section);
  }

  const sectionStartIndices = new Map(
    (parsed.sectionDirectives ?? [])
      .filter((directive) => directive.kind === "start")
      .map((directive) => [directive.sectionInstance, directive.lineIndex ?? parsed.sections.length]),
  );
  sections.sort((left, right) => {
    const leftOrder = left.sectionInstance == null
      ? Math.min(...left.sourceEntryIndices)
      : sectionStartIndices.get(left.sectionInstance);
    const rightOrder = right.sectionInstance == null
      ? Math.min(...right.sourceEntryIndices)
      : sectionStartIndices.get(right.sectionInstance);
    if (leftOrder !== rightOrder) return leftOrder - rightOrder;
    if (left.sectionInstance == null) return 1;
    if (right.sectionInstance == null) return -1;
    return left.sectionInstance - right.sectionInstance;
  });

  const importedSections = sections.map((section) => {
    section.originalType = section.type;
    if (
      section.lines.length > 0
      && !section.lines.some((line) =>
        line.text.length > 0 || line.chords.length > 0
      )
    ) {
      section.preserveEmpty = true;
    }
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
  if (normalized === "intro" || normalized === "introducción" || normalized === "introduccion" || normalized.startsWith("introducción ") || normalized.startsWith("introduccion ")) return "introduction";
  if (normalized === "pique" || normalized.startsWith("pique ")) return "pique";
  if (normalized === "fuga final" || normalized.startsWith("fuga final ")) return "final_fuga";
  if (normalized === "solo" || normalized === "solo guitarra" || normalized.startsWith("solo guitarra ") || normalized.startsWith("solo final") || normalized.startsWith("solo de guitarra")) return "guitar_solo";
  if (normalized === "letra" || normalized.startsWith("letra ") || normalized === "verso" || normalized.startsWith("verso ")) return "verse";
  if (normalized === "estribillo" || normalized.startsWith("estribillo ")) return "chorus";
  if (normalized === "puente" || normalized.startsWith("puente ")) return "bridge";
  if (normalized === "final" || normalized.startsWith("final ")) return "final";
  if (normalized === "outro" || normalized.startsWith("outro ")) return "outro";
  if (normalized === "fuga" || normalized.startsWith("fuga ")) return "fuga";
  return "custom";
}

function sectionFromDirective(original) {
  const match = /^\{\s*([^:}]+?)(?::\s*(.*?))?\s*\}$/.exec(original.trim());
  const name = match?.[1].trim().toLowerCase().replaceAll(" ", "_") ?? "";
  const value = match?.[2]?.trim() ?? "";
  const directiveTypes = {
    start_of_introduction: "introduction",
    start_of_intro: "introduction",
    start_of_pique: "pique",
    start_of_guitar_solo: "guitar_solo",
    start_of_fuga: "fuga",
    start_of_final_fuga: "final_fuga",
    start_of_verse: "verse",
    start_of_chorus: "chorus",
    start_of_bridge: "bridge",
    start_of_outro: "outro",
    start_of_final: "final",
  };
  const type = directiveTypes[name] ?? "custom";
  const defaultLabel = directiveTypes[name]
    ? sectionLabelForType(type)
    : name.replace(/^start_of_/, "") || "Sección";
  return { type, label: value || defaultLabel };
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
