const voicings = {
  "C": "x32010",
  "C7": "x32310",
  "Cm": "x35543",
  "D": "xx0232",
  "D7": "xx0212",
  "Dm": "xx0231",
  "E": "022100",
  "E7": "020100",
  "Em": "022000",
  "F": "133211",
  "F7": "131211",
  "Fm": "133111",
  "G": "320003",
  "G7": "320001",
  "Gm": "355333",
  "A": "x02220",
  "A7": "x02020",
  "Am": "x02210",
  "B": "x24442",
  "B7": "x21202",
  "Bm": "x24432",
};

export function chordDiagram(chord) {
  const fullName = String(chord).trim();
  const normalized = normalizeChord(fullName);
  const voicing = voicings[normalized];
  if (!voicing) {
    return `<div class="chord-diagram chord-diagram-empty"><strong>${escapeHTML(fullName)}</strong><span>Sin diagrama</span></div>`;
  }

  const frets = voicing.split("");
  const dots = frets.map((fret, stringIndex) => {
    if (fret === "x") return `<span class="diagram-muted" style="--string:${stringIndex + 1}">×</span>`;
    const position = Number(fret);
    if (position === 0) return `<span class="diagram-open" style="--string:${stringIndex + 1}">○</span>`;
    return `<span class="diagram-fret" style="--fret:${position};--string:${stringIndex + 1}"></span>`;
  }).join("");

  return `
    <div class="chord-diagram" aria-label="Diagrama de acorde ${escapeHTML(normalized)}">
      <strong>${escapeHTML(fullName)}</strong>
      <div class="diagram-neck" aria-hidden="true">
        <span class="diagram-nut"></span>${dots}
      </div>
    </div>
  `;
}

export function normalizeChord(chord) {
  return String(chord).split("/")[0].trim();
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}
