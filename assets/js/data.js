const catalogUrl = new URL("../data/catalog.json", import.meta.url);

export async function getPublicCatalog() {
  let localCatalog = await loadLocalCatalog();
  let remoteSongs = [];
  let remoteError = null;

  try {
    const { createSongRepository } = await import("./catalog/repository.factory.js");
    const songRepository = createSongRepository();
    let isAdmin = false;
    try {
      const { createAuthRepository, isAdministrator } = await import("./auth/auth.repository.js");
      const authRepository = createAuthRepository();
      const session = await authRepository.getSession();
      isAdmin = await isAdministrator(session);
    } catch {
      isAdmin = false;
    }
    remoteSongs = isAdmin
      ? await songRepository.listAll()
      : await songRepository.listPublished();
  } catch (error) {
    remoteError = error;
  }

  const remoteIds = new Set(remoteSongs.map((song) => song.id));
  const fallbackSongs = (localCatalog.songs ?? []).filter((song) => !remoteIds.has(song.id));

  const catalog = {
    ...localCatalog,
    songs: [...remoteSongs, ...fallbackSongs],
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

async function loadLocalCatalog() {
  const response = await fetch(catalogUrl);
  if (!response.ok) {
    throw new Error(`No se pudo cargar el catálogo (${response.status})`);
  }
  return response.json();
}
