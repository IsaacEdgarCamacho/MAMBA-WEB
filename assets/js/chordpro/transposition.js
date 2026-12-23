const SHARP_KEYS = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const FLAT_KEYS = ["C", "Db", "D", "Eb", "E", "F", "Gb", "G", "Ab", "A", "Bb", "B"];

export function semitoneIndex(chord) {
  const match = String(chord).match(/^([A-G])([#b]?)/);
  if (!match) return null;
  const note = match[1] + (match[2] || "");
  const index = SHARP_KEYS.indexOf(note);
  if (index >= 0) return index;
  return FLAT_KEYS.indexOf(note) >= 0 ? FLAT_KEYS.indexOf(note) : null;
}

export function transposeChord(chord, semitones, preferFlats = false) {
  const match = String(chord).match(/^([A-G])([#b]?)(.*)$/);
  if (!match) return chord;

  const note = match[1] + (match[2] || "");
  const index = semitoneIndex(note);
  if (index === null) return chord;

  let transposed = (index + semitones + 12) % 12;
  const root = preferFlats ? FLAT_KEYS[transposed] : SHARP_KEYS[transposed];
  const suffix = match[3];

  if (suffix.includes("/")) {
    return `${root}${suffix.replace(/\/([A-G][#b]?)/, (_, bass) => `/${transposeChord(bass, semitones, preferFlats)}`)}`;
  }
  return root + suffix;
}

export function preferFlatsForKey(key) {
  return ["F", "Bb", "Eb", "Ab", "Db", "Gb"].some((flatKey) => String(key).startsWith(flatKey));
}
