export function createSafeSongId(title) {
  return String(title)
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "cancion-sin-titulo";
}

export function validateChord(chord) {
  return /^[A-G](?:#|b)?(?:(?:maj|min|m|M|-|\+|aug|dim|°|sus(?:2|4)?|add\d*|\d+)*(?:[#b]\d*)?)(?:\/[A-G](?:#|b)?)?$/.test(String(chord).trim());
}

export function reconcileChordPositions(chords, oldText, newText) {
  const oldLength = oldText.length;
  let prefixLength = 0;
  while (
    prefixLength < oldLength
    && prefixLength < newText.length
    && oldText[prefixLength] === newText[prefixLength]
  ) {
    prefixLength += 1;
  }

  let oldSuffix = oldLength;
  let newSuffix = newText.length;
  while (
    oldSuffix > prefixLength
    && newSuffix > prefixLength
    && oldText[oldSuffix - 1] === newText[newSuffix - 1]
  ) {
    oldSuffix -= 1;
    newSuffix -= 1;
  }

  const deletedLength = oldSuffix - prefixLength;
  const insertedLength = newSuffix - prefixLength;
  const offsetShift = insertedLength - deletedLength;

  return chords
    .map((chord) => ({ ...chord }))
    .map((chord) => {
      if (chord.offset < prefixLength) return chord;
      if (
        deletedLength > 0
        && chord.offset >= prefixLength
        && (
          chord.offset < oldSuffix
          || (oldSuffix === prefixLength && chord.offset <= oldLength)
        )
      ) {
        return { ...chord, offset: prefixLength, needsReview: true };
      }
      return { ...chord, offset: chord.offset + offsetShift };
    })
    .map((chord) => ({
      ...chord,
      offset: Math.max(0, Math.min(newText.length, chord.offset)),
    }));
}

export function insertChordAtOffset(chords, chordName, offset, textLength) {
  const safeOffset = Math.max(0, Math.min(textLength, Number.isInteger(offset) ? offset : 0));
  const current = Array.isArray(chords) ? chords : [];
  if (current.some((chord) => chord.offset === safeOffset && chord.name === chordName)) {
    return current.map((chord) => ({ ...chord }));
  }

  return [
    ...current.map((chord) => ({ ...chord })),
    {
      id: globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`,
      name: chordName,
      offset: safeOffset,
      needsReview: false,
    },
  ].sort((a, b) => a.offset - b.offset);
}

export function lineWithChordPro(line) {
  if (line.type === "instrumental" || line.lineType === "instrumental") {
    const chords = [...(line.chords ?? [])].sort((a, b) => a.offset - b.offset);
    const legacyOffsets = chords.every((chord, index) =>
      chord.offset === index * 2
    );
    if (legacyOffsets) return chords.map((chord) => `[${chord.name}]`).join(" ");

    let result = "";
    let previousOffset = 0;
    for (const [index, chord] of chords.entries()) {
      const offset = Math.max(0, Number.isInteger(chord.offset) ? chord.offset : 0);
      if (index > 0) {
        if (offset === previousOffset) result += " ";
        else result += " ".repeat(offset - previousOffset);
      }
      result += `[${chord.name}]`;
      previousOffset = offset;
    }
    return result;
  }

  let result = "";
  let cursor = 0;
  const uniqueChords = [];
  const seen = new Set();
  for (const chord of [...line.chords].sort((a, b) => a.offset - b.offset)) {
    const key = `${chord.offset}:${chord.name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueChords.push(chord);
  }
  for (const chord of uniqueChords) {
    const offset = Math.max(0, Math.min(line.text.length, chord.offset));
    result += line.text.slice(cursor, offset);
    result += `[${chord.name}]`;
    cursor = offset;
  }
  result += line.text.slice(cursor);
  return result;
}

export function generateChordPro(song) {
  const metadata = [
    `{title: ${song.title}}`,
    `{artist: ${song.artist}}`,
    song.genre ? `{genre: ${song.genre}}` : null,
    song.category ? `{category: ${song.category}}` : null,
    `{key: ${song.key}}`,
    `{tuning: ${song.tuning || "E A D G B E"}}`,
    song.capo != null ? `{capo: ${song.capo}}` : null,
  ].filter(Boolean);

  if (song.observations) metadata.push(`{comment: ${song.observations}}`);
  for (const directive of song.preservedDirectives ?? []) {
    if (directive.original) metadata.push(directive.original);
  }

  const sectionDirectives = {
    introduction: ["start_of_intro", "end_of_intro"],
    pique: ["start_of_pique", "end_of_pique"],
    guitar_solo: ["start_of_guitar_solo", "end_of_guitar_solo"],
    fuga: ["start_of_fuga", "end_of_fuga"],
    final_fuga: ["start_of_final_fuga", "end_of_final_fuga"],
    verse: ["start_of_verse", "end_of_verse"],
    chorus: ["start_of_chorus", "end_of_chorus"],
    bridge: ["start_of_bridge", "end_of_bridge"],
    outro: ["start_of_outro", "end_of_outro"],
    final: ["start_of_final", "end_of_final"],
  };
  const defaultSectionLabels = {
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
  };

  const body = [];
  for (const section of song.sections) {
    if (
      !Array.isArray(section.lines)
      || (section.lines.length === 0 && !section.preserveEmpty)
    ) continue;
    const hasMeaningfulContent = section.lines.some((line) =>
      String(line.text ?? "").length > 0
      || (line.chords ?? []).length > 0
    );
    const preservedDirectives = section.preservedDirectives ?? [];
    if (!hasMeaningfulContent && preservedDirectives.length === 0 && !section.preserveEmpty) continue;

    const directives = sectionDirectives[section.type]
      ?? ["start_of_section", "end_of_section"];
    const visibleLabel = String(section.label ?? "").trim();
    const defaultLabel = defaultSectionLabels[section.type];
    const labelSuffix = section.type === "custom"
      ? visibleLabel || "Sección personalizada"
      : visibleLabel && visibleLabel !== defaultLabel
        ? visibleLabel
        : null;
    const startDirective = section.originalType === section.type && section.directiveStart
      ? section.directiveStart
      : labelSuffix
      ? `{${directives[0]}: ${labelSuffix}}`
      : `{${directives[0]}}`;
    if (section.id) body.push(`{mamba_section_id: ${section.id}}`);
    body.push(startDirective);
    const lines = section.lines;
    for (let index = 0; index <= lines.length; index += 1) {
      for (const item of preservedDirectives.filter((directive) => directive.beforeLineIndex === index)) {
        body.push(item.original);
      }
      const line = lines[index];
      if (!line) continue;
      if (line.id) body.push(`{mamba_line_id: ${line.id}}`);
      body.push(lineWithChordPro(line));
    }
    body.push(section.originalType === section.type && section.directiveEnd
      ? section.directiveEnd
      : `{${directives[1]}}`);
  }

  return `${metadata.join("\n")}\n\n${body.join("\n")}\n`;
}
