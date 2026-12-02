const publicCatalog = Object.freeze({
  songs: Object.freeze([]),
  songVersions: Object.freeze([]),
  artists: Object.freeze([]),
  categories: Object.freeze([]),
  genres: Object.freeze([]),
  repertoires: Object.freeze([]),
  repertoireEntries: Object.freeze([]),
  sets: Object.freeze([]),
  setEntries: Object.freeze([]),
  sourceReferences: Object.freeze([]),
});

export function getPublicCatalog() {
  return publicCatalog;
}
