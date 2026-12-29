const catalogUrl = new URL("../data/catalog.json", import.meta.url);

export async function getPublicCatalog() {
  const localCatalog = await loadLocalCatalog();
  let remoteSongs = [];
  let remoteError = null;

  try {
    const { createSongRepository } = await import("./catalog/repository.factory.js");
    const songRepository = createSongRepository();
    remoteSongs = await songRepository.listPublished();
  } catch (error) {
    remoteError = error;
  }

  const catalog = {
    ...localCatalog,
    songs: selectPublicSongs(remoteSongs, localCatalog.songs ?? []),
  };

  return Object.freeze({
    ...catalog,
    songs: Object.freeze(catalog.songs),
    artists: Object.freeze(catalog.artists ?? []),
    categories: Object.freeze(catalog.categories ?? []),
    genres: Object.freeze(catalog.genres ?? []),
    repertoires: Object.freeze(catalog.repertoires ?? []),
    repertoireEntries: Object.freeze(catalog.repertoireEntries ?? []),
    sets: Object.freeze(catalog.sets ?? []),
    setEntries: Object.freeze(catalog.setEntries ?? []),
    remoteError,
  });
}

export function selectPublicSongs(publishedSongs, localSongs = []) {
  const eligibleRemoteSongs = publishedSongs.filter((song) => song.status === "published");
  const remoteIds = new Set(eligibleRemoteSongs.map((song) => song.id));
  const eligibleLocalSongs = localSongs.filter((song) =>
    song.status === "published" || song.demo === true
  );
  const localFallbacks = eligibleLocalSongs.filter((song) => !remoteIds.has(song.id));
  return [...eligibleRemoteSongs, ...localFallbacks];
}

async function loadLocalCatalog() {
  const response = await fetch(catalogUrl);
  if (!response.ok) {
    throw new Error(`No se pudo cargar el catálogo (${response.status})`);
  }
  return response.json();
}
