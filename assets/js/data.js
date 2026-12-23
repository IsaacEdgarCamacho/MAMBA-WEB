const catalogUrl = new URL("../data/catalog.json", import.meta.url);

export async function getPublicCatalog() {
  const response = await fetch(catalogUrl);
  if (!response.ok) {
    throw new Error(`No se pudo cargar el catálogo (${response.status})`);
  }

  const catalog = await response.json();
  return Object.freeze({
    ...catalog,
    songs: Object.freeze(catalog.songs ?? []),
    artists: Object.freeze(catalog.artists ?? []),
    categories: Object.freeze(catalog.categories ?? []),
    genres: Object.freeze(catalog.genres ?? []),
    repertoires: Object.freeze(catalog.repertoires ?? []),
    repertoireEntries: Object.freeze(catalog.repertoireEntries ?? []),
    sets: Object.freeze(catalog.sets ?? []),
    setEntries: Object.freeze(catalog.setEntries ?? []),
  });
}
