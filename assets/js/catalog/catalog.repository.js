export async function loadCatalog() {
  const catalogUrl = new URL("../../data/catalog.json", import.meta.url);
  const response = await fetch(catalogUrl);
  if (!response.ok) {
    throw new Error(`No se pudo cargar el índice del catálogo (${response.status})`);
  }
  return response.json();
}

export async function loadChordProFile(filePath) {
  const songUrl = new URL(filePath, document.baseURI);
  const response = await fetch(songUrl);
  if (!response.ok) {
    throw new Error(`No se pudo cargar el archivo ChordPro (${response.status})`);
  }
  return response.text();
}
