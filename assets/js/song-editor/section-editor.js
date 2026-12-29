import { lineWithChordPro, validateChord } from "../chordpro/chord-generator.js";

export function formatSectionChordText(section) {
  return (section.lines ?? []).map(lineWithChordPro).join("\n");
}

export function findSectionChordRange(section, chordId) {
  let lineStart = 0;
  for (const line of section.lines ?? []) {
    const source = lineWithChordPro(line);
    const chords = [...(line.chords ?? [])].sort((a, b) => a.offset - b.offset);
    const matches = [...source.matchAll(/\[([^\]]+)\]/g)];
    const chordIndex = chords.findIndex((chord) => chord.id === chordId);
    const match = matches[chordIndex];
    if (chordIndex >= 0 && match) {
      return {
        start: lineStart + match.index,
        end: lineStart + match.index + match[0].length,
      };
    }
    lineStart += source.length + 1;
  }
  return null;
}

export function applySectionChordEdit(section, target, chordName, createId) {
  const source = formatSectionChordText(section);
  const chordRange = target.chordId
    ? findSectionChordRange(section, target.chordId)
    : null;
  if (target.chordId && !chordRange) return null;
  if (chordName === null && !chordRange) return null;

  const start = chordRange?.start
    ?? Math.max(0, Math.min(source.length, Number.isInteger(target.offset) ? target.offset : 0));
  const end = chordRange?.end ?? start;
  const replacement = chordName === null ? "" : `[${chordName}]`;
  const updated = parseSectionChordText(
    section,
    `${source.slice(0, start)}${replacement}${source.slice(end)}`,
    createId,
  );

  return {
    section: updated,
    selectionStart: start,
    selectionEnd: chordName === null ? start : start + replacement.length,
  };
}

export function moveChordToOffset(line, chordId, offset) {
  if (!line || line.type === "instrumental") return false;
  const chord = line.chords?.find((item) => item.id === chordId);
  if (!chord) return false;
  const nextOffset = Math.max(
    0,
    Math.min(line.text.length, Number.isInteger(offset) ? offset : chord.offset),
  );
  if (
    chord.offset === nextOffset
    || line.chords.some((item) =>
      item.id !== chordId && item.name === chord.name && item.offset === nextOffset
    )
  ) {
    return false;
  }
  chord.offset = nextOffset;
  chord.needsReview = false;
  line.chords.sort((left, right) => left.offset - right.offset);
  return true;
}

export function moveInstrumentalChord(line, chordId, direction) {
  if (
    !line
    || line.type !== "instrumental"
    || !["left", "right"].includes(direction)
  ) {
    return false;
  }
  const chords = [...line.chords].sort((left, right) => left.offset - right.offset);
  const index = chords.findIndex((chord) => chord.id === chordId);
  return moveInstrumentalChordToIndex(
    line,
    chordId,
    index + (direction === "left" ? -1 : 1),
  );
}

export function moveInstrumentalChordToIndex(line, chordId, targetIndex) {
  if (
    !line
    || line.type !== "instrumental"
    || !Array.isArray(line.chords)
    || !Number.isInteger(targetIndex)
  ) {
    return false;
  }
  const chords = [...line.chords].sort((left, right) => left.offset - right.offset);
  const fromIndex = chords.findIndex((chord) => chord.id === chordId);
  const safeTargetIndex = Math.max(0, Math.min(chords.length - 1, targetIndex));
  if (fromIndex < 0 || fromIndex === safeTargetIndex) return false;

  const offsets = chords.map((chord) => chord.offset);
  const [chord] = chords.splice(fromIndex, 1);
  chords.splice(safeTargetIndex, 0, chord);
  chords.forEach((item, index) => {
    item.offset = offsets[index];
  });
  line.chords.splice(0, line.chords.length, ...chords);
  return true;
}

export function parseSectionChordText(section, value, createId) {
  const oldLines = section.lines ?? [];
  const sourceText = String(value ?? "").replace(/\r\n?/g, "\n");
  const sourceLines = sourceText
    .split("\n");
  const oldSourceLines = formatSectionChordText(section).split("\n");
  const oldLineIndexes = new Map();
  let prefix = 0;
  while (
    prefix < oldSourceLines.length
    && prefix < sourceLines.length
    && oldSourceLines[prefix] === sourceLines[prefix]
  ) {
    oldLineIndexes.set(prefix, prefix);
    prefix += 1;
  }
  let oldEnd = oldSourceLines.length - 1;
  let newEnd = sourceLines.length - 1;
  while (
    oldEnd >= prefix
    && newEnd >= prefix
    && oldSourceLines[oldEnd] === sourceLines[newEnd]
  ) {
    oldLineIndexes.set(newEnd, oldEnd);
    oldEnd -= 1;
    newEnd -= 1;
  }
  const availableOldIndexes = oldLines
    .map((_, index) => index)
    .filter((index) => ![...oldLineIndexes.values()].includes(index));
  for (let index = prefix; index <= newEnd; index += 1) {
    if (availableOldIndexes.length === 0) break;
    const nearest = availableOldIndexes.reduce((best, candidate) =>
      Math.abs(candidate - index) < Math.abs(best - index) ? candidate : best
    );
    oldLineIndexes.set(index, nearest);
    availableOldIndexes.splice(availableOldIndexes.indexOf(nearest), 1);
  }

  const lines = sourceLines
    .map((sourceLine, lineIndex) => {
      const oldLine = oldLines[oldLineIndexes.get(lineIndex)];
      const textParts = [];
      const parsedChords = [];
      const pattern = /\[([^\]]+)\]/g;
      const matches = [...sourceLine.matchAll(pattern)];
      const onlyChords = matches.length > 0
        && sourceLine.replace(/\[([^\]]+)\]/g, "").trim() === "";
      const legacySpacing = onlyChords
        && matches.length > 1
        && matches.slice(1).every((item, index) =>
          sourceLine.slice(matches[index].index + matches[index][0].length, item.index) === " "
        );
      let cursor = 0;
      let textLength = 0;
      let match;
      let chordIndex = 0;

      while ((match = pattern.exec(sourceLine))) {
        const precedingText = sourceLine.slice(cursor, match.index);
        textParts.push(precedingText);
        textLength += precedingText.length;
        if (validateChord(match[1])) {
          parsedChords.push({
            name: match[1],
            offset: legacySpacing ? chordIndex * 2 : textLength,
          });
          chordIndex += 1;
        } else {
          textParts.push(match[0]);
          textLength += match[0].length;
        }
        cursor = pattern.lastIndex;
      }
      const finalText = sourceLine.slice(cursor);
      textParts.push(finalText);
      const text = textParts.join("");
      const oldChords = oldLine?.chords ?? [];
      const matchedOldIndexes = new Set();
      const chordIds = parsedChords.map(() => null);

      for (const [chordIndex, chord] of parsedChords.entries()) {
        const oldIndex = oldChords.findIndex((candidate, index) =>
          !matchedOldIndexes.has(index)
          && candidate.name === chord.name
          && candidate.offset === chord.offset
        );
        if (oldIndex < 0) continue;
        matchedOldIndexes.add(oldIndex);
        chordIds[chordIndex] = oldChords[oldIndex].id;
      }

      for (const [chordIndex, chord] of parsedChords.entries()) {
        if (chordIds[chordIndex]) continue;
        const oldIndex = oldChords
          .map((candidate, index) => ({ candidate, index }))
          .filter(({ candidate, index }) =>
            !matchedOldIndexes.has(index) && candidate.name === chord.name
          )
          .sort((a, b) =>
            Math.abs(a.candidate.offset - chord.offset) - Math.abs(b.candidate.offset - chord.offset)
          )[0]?.index;
        if (oldIndex === undefined) continue;
        matchedOldIndexes.add(oldIndex);
        chordIds[chordIndex] = oldChords[oldIndex].id;
      }

      for (const [chordIndex] of parsedChords.entries()) {
        if (chordIds[chordIndex]) continue;
        if (oldChords[chordIndex]?.id && !matchedOldIndexes.has(chordIndex)) {
          matchedOldIndexes.add(chordIndex);
          chordIds[chordIndex] = oldChords[chordIndex].id;
        }
      }

      const chords = parsedChords.map((chord, chordIndex) => ({
        id: chordIds[chordIndex] ?? createId(),
        ...chord,
        needsReview: false,
      }));
      const instrumental = chords.length > 0 && text.trim() === "";

      return {
        id: oldLine?.id ?? createId(),
        type: instrumental ? "instrumental" : "lyric",
        text: instrumental ? "" : text,
        chords,
      };
    });

  return { ...section, lines };
}
