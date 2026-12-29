const directivePattern = /^\{([^:]+):?\s*(.*?)\}$/;

const directiveAliases = Object.freeze({
  sov: "start_of_verse",
  eov: "end_of_verse",
  soc: "start_of_chorus",
  eoc: "end_of_chorus",
  sob: "start_of_bridge",
  eob: "end_of_bridge",
  soi: "start_of_intro",
  eoi: "end_of_intro",
});

const startSectionLabels = Object.freeze({
  start_of_introduction: "Introducción",
  start_of_intro: "Introducción",
  start_of_pique: "Pique",
  start_of_guitar_solo: "Solo guitarra",
  start_of_fuga: "Fuga",
  start_of_final_fuga: "Fuga final",
  start_of_verse: "Verso",
  start_of_chorus: "Estribillo",
  start_of_bridge: "Puente",
  start_of_outro: "Outro",
  start_of_final: "Final",
  start_of_tab: "Tablatura",
});

const hiddenDirectives = new Set([
  "comment",
  "comments",
  "mamba_section_id",
  "mamba_line_id",
]);
const knownMetadataDirectives = new Set([
  "title",
  "subtitle",
  "artist",
  "composer",
  "lyricist",
  "genre",
  "category",
  "key",
  "tempo",
  "tuning",
  "capo",
  "duration",
  "year",
]);

function normalizeDirectiveName(name) {
  return directiveAliases[name] ?? name;
}

export function parseChordPro(source) {
  const metadata = {};
  const unknownDirectives = [];
  const preservedDirectives = [];
  const sectionDirectives = [];
  const sections = [];
  let currentSection = null;
  let currentSectionId = null;
  let currentSectionInstance = null;
  let currentLineId = null;
  let nextSectionInstance = 0;

  for (const line of String(source).replace(/\r\n?/g, "\n").split("\n")) {
    const directiveMatch = line.trim().match(directivePattern);
    if (directiveMatch) {
      const rawName = directiveMatch[1].trim().toLowerCase().replaceAll(" ", "_");
      const name = normalizeDirectiveName(rawName);
      const value = directiveMatch[2].trim();

      if (Object.hasOwn(startSectionLabels, name)) {
        currentSection = value || startSectionLabels[name];
        currentSectionInstance = ++nextSectionInstance;
        sectionDirectives.push({
          kind: "start",
          sectionInstance: currentSectionInstance,
          sectionId: currentSectionId,
          lineIndex: sections.length,
          original: line,
        });
      }
      else if (name.startsWith("start_of_")) {
        currentSection = value || name.replace("start_of_", "");
        currentSectionInstance = ++nextSectionInstance;
        sectionDirectives.push({
          kind: "start",
          sectionInstance: currentSectionInstance,
          sectionId: currentSectionId,
          lineIndex: sections.length,
          original: line,
        });
      }
      else if (name.startsWith("end_of_")) {
        if (currentSectionInstance != null) {
          sectionDirectives.push({
            kind: "end",
            sectionInstance: currentSectionInstance,
            sectionId: currentSectionId,
            lineIndex: sections.length,
            original: line,
          });
        }
        currentSection = null;
        currentSectionId = null;
        currentSectionInstance = null;
      }
      else if (name === "section") {
        currentSection = value || "Sección";
        currentSectionInstance = ++nextSectionInstance;
        sectionDirectives.push({
          kind: "start",
          sectionInstance: currentSectionInstance,
          sectionId: currentSectionId,
          lineIndex: sections.length,
          original: line,
        });
      }
      else if (name === "mamba_section_id") {
        currentSectionId = value || null;
      }
      else if (name === "mamba_line_id") {
        currentLineId = value || null;
      }
      else if (hiddenDirectives.has(name)) {
        if (name === "comment" || name === "comments") {
          preservedDirectives.push({
            sectionInstance: currentSectionInstance,
            lineIndex: sections.length,
            original: line,
          });
        }
      } else if (knownMetadataDirectives.has(name)) {
        metadata[name] = value;
        if (!["title", "artist", "genre", "category", "key", "tuning", "capo"].includes(name)) {
          preservedDirectives.push({
            sectionInstance: currentSectionInstance,
            lineIndex: sections.length,
            original: line,
          });
        }
      } else {
        metadata[name] = value;
        unknownDirectives.push({
          name: rawName,
          normalizedName: name,
          value,
          original: line,
        });
        preservedDirectives.push({
          sectionInstance: currentSectionInstance,
          lineIndex: sections.length,
          original: line,
        });
      }
      continue;
    }

    if (line === "") {
      sections.push({
        type: "line",
        lineType: "lyric",
        section: currentSection,
        sectionId: currentSectionId,
        sectionInstance: currentSectionInstance,
        lineId: currentLineId,
        text: "",
        chords: [],
      });
      currentLineId = null;
      continue;
    }

    const inlineChords = parseInlineChords(line);
    const onlyChords = inlineChords.length > 0
      && line.replace(/\[([^\]]+)\]/g, "").trim() === "";
    const parsedChords = onlyChords && hasLegacyChordSpacing(line, inlineChords)
      ? inlineChords.map((chord, index) => ({ ...chord, position: index * 2 }))
      : inlineChords;
    sections.push({
      type: "line",
      lineType: onlyChords ? "instrumental" : "lyric",
      section: currentSection,
      sectionId: currentSectionId,
      sectionInstance: currentSectionInstance,
      lineId: currentLineId,
      text: onlyChords ? "" : line,
      chords: parsedChords,
    });
    currentLineId = null;
  }

  return {
    metadata,
    unknownDirectives,
    preservedDirectives,
    sectionDirectives,
    sections,
    original: String(source),
  };
}

function parseInlineChords(line) {
  const chords = [];
  const pattern = /\[([^\]]+)\]/g;
  let match;
  while ((match = pattern.exec(line))) {
    chords.push({
      chord: match[1],
      position: line.slice(0, match.index).replace(/\[[^\]]+\]/g, "").length,
    });
  }
  return chords;
}

function hasLegacyChordSpacing(line, chords) {
  if (chords.length < 2) return false;
  const matches = [...line.matchAll(/\[([^\]]+)\]/g)];
  for (let index = 1; index < matches.length; index += 1) {
    const previous = matches[index - 1];
    const separator = line.slice(previous.index + previous[0].length, matches[index].index);
    if (separator !== " ") return false;
  }
  return true;
}
