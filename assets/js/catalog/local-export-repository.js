import { validateChord } from "../chordpro/chord-generator.js";

const SONG_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function createLocalExportRepository() {
  return {
    async saveSong(song, chordProSource) {
      const metadata = createExportMetadata(song);
      validateExport(song, chordProSource, metadata);
      await validateCatalogDoesNotContainDuplicate(metadata.id);

      downloadTextFile(`${metadata.id}.cho`, chordProSource, "text/plain;charset=utf-8");
      await nextDownloadTurn();
      downloadTextFile(
        `${metadata.id}.json`,
        `${JSON.stringify(metadata, null, 2)}\n`,
        "application/json;charset=utf-8",
      );

      return { metadata, chordProSource };
    },
  };
}

export function createExportMetadata(song) {
  const id = String(song?.id ?? "").trim();
  return {
    id,
    title: String(song?.title ?? "").trim(),
    artist: String(song?.artist ?? "").trim(),
    genre: String(song?.genre ?? "").trim(),
    category: String(song?.category ?? "").trim(),
    key: String(song?.key ?? "").trim(),
    tuning: String(song?.tuning ?? "E A D G B E").trim() || "E A D G B E",
    capo: song?.capo ?? null,
    file: `./assets/songs/${id}.cho`,
    demo: false,
  };
}

export function validateExportMetadata(metadata) {
  const errors = [];
  if (!SONG_ID_PATTERN.test(metadata.id) || metadata.id.length > 80) {
    errors.push("El identificador debe contener solo letras minúsculas, números y guiones.");
  }
  if (!metadata.title) errors.push("El título es obligatorio.");
  if (!metadata.artist) errors.push("El artista es obligatorio.");
  if (!metadata.key) errors.push("La tonalidad original es obligatoria.");
  else if (!validateChord(metadata.key)) {
    errors.push("La tonalidad original no tiene un formato válido.");
  }
  if (typeof metadata.genre !== "string") {
    errors.push("El género debe ser texto.");
  }
  if (typeof metadata.category !== "string") {
    errors.push("La categoría debe ser texto.");
  }
  if (typeof metadata.tuning !== "string" || !metadata.tuning.trim()) {
    errors.push("La afinación debe ser texto.");
  }
  if (metadata.capo !== null && typeof metadata.capo !== "string" && typeof metadata.capo !== "number") {
    errors.push("El capo debe ser texto, número o null.");
  }
  if (metadata.file !== `./assets/songs/${metadata.id}.cho`) {
    errors.push("La referencia .cho no coincide con el identificador.");
  }
  if (!metadata.file.endsWith(".cho")) {
    errors.push("La referencia del catálogo debe terminar en .cho.");
  }
  if (metadata.demo !== false) {
    errors.push("Las canciones exportadas desde el editor deben tener demo: false.");
  }
  return errors;
}

export function validateChordProExport(chordProSource, metadata) {
  const source = String(chordProSource ?? "");
  const errors = [];
  if (!source.trim()) errors.push("El archivo ChordPro está vacío.");

  const directive = (name) => {
    const match = source.match(new RegExp(`^\\{${name}:\\s*(.*?)\\}$`, "m"));
    return match?.[1]?.trim() ?? "";
  };
  if (directive("title") !== metadata.title) {
    errors.push("El título del .cho no coincide con el título exportado.");
  }
  if (directive("artist") !== metadata.artist) {
    errors.push("El artista del .cho no coincide con el artista exportado.");
  }
  if (directive("key") !== metadata.key) {
    errors.push("La tonalidad del .cho no coincide con la del JSON.");
  }

  const openCount = (source.match(/\[/g) ?? []).length;
  const closeCount = (source.match(/\]/g) ?? []).length;
  if (openCount !== closeCount) {
    errors.push("El archivo contiene corchetes ChordPro sin cerrar.");
  }
  for (const match of source.matchAll(/\[([^\]]+)\]/g)) {
    if (!validateChord(match[1])) {
      errors.push(`El acorde "[${match[1]}]" no tiene un formato válido.`);
    }
  }

  return errors;
}

export function validateExport(song, chordProSource, metadata = createExportMetadata(song)) {
  const errors = [
    ...validateExportMetadata(metadata),
    ...validateChordProExport(chordProSource, metadata),
  ];
  if (errors.length) {
    throw new Error(`No se pudo exportar la canción:\n${errors.join("\n")}`);
  }
  return metadata;
}

export function validateUniqueCatalogId(catalog, id) {
  if (!Array.isArray(catalog?.songs)) {
    throw new Error("El catálogo no contiene un arreglo songs válido.");
  }
  if (catalog.songs.some((song) => song.id === id)) {
    throw new Error(`El identificador "${id}" ya existe en assets/data/catalog.json.`);
  }
  return true;
}

async function validateCatalogDoesNotContainDuplicate(id) {
  const catalogUrl = new URL("../../data/catalog.json", import.meta.url);
  const response = await fetch(catalogUrl);
  if (!response.ok) {
    throw new Error(`No se pudo comprobar identificadores en el catálogo (${response.status})`);
  }
  const catalog = await response.json();
  validateUniqueCatalogId(catalog, id);
}

function nextDownloadTurn() {
  return new Promise((resolve) => window.setTimeout(resolve, 150));
}

export function downloadTextFile(fileName, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
