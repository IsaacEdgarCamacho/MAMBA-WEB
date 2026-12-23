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
  start_of_verse: "Verso",
  start_of_chorus: "Estribillo",
  start_of_bridge: "Puente",
  start_of_intro: "Introducción",
  start_of_outro: "Outro",
  start_of_tab: "Tablatura",
});

const hiddenDirectives = new Set(["comment", "comments"]);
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
  const sections = [];
  let currentSection = null;

  for (const line of String(source).replace(/\r\n?/g, "\n").split("\n")) {
    const directiveMatch = line.trim().match(directivePattern);
    if (directiveMatch) {
      const rawName = directiveMatch[1].trim().toLowerCase().replaceAll(" ", "_");
      const name = normalizeDirectiveName(rawName);
      const value = directiveMatch[2].trim();

      if (Object.hasOwn(startSectionLabels, name)) currentSection = startSectionLabels[name];
      else if (name.startsWith("start_of_")) currentSection = value || name.replace("start_of_", "");
      else if (name.startsWith("end_of_")) currentSection = null;
      else if (name === "section") currentSection = value || "Sección";
      else if (hiddenDirectives.has(name)) {
        // Los comentarios no forman parte de la letra ni de la ficha.
      }       else if (knownMetadataDirectives.has(name)) {
        metadata[name] = value;
      } else {
        metadata[name] = value;
        unknownDirectives.push({
          name: rawName,
          normalizedName: name,
          value,
          original: line,
        });
      }
      continue;
    }

    if (line === "") {
      sections.push({ type: "line", section: currentSection, text: "", chords: [] });
      continue;
    }

    sections.push({ type: "line", section: currentSection, text: line, chords: parseInlineChords(line) });
  }

  return {
    metadata,
    unknownDirectives,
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
