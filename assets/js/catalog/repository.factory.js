import { createLocalExportRepository } from "./local-export-repository.js";

export function createSongRepository() {
  let persistenceMode = "unknown";
  async function getSupabaseRepository() {
    const { createSupabaseSongRepository } = await import("./supabase-song.repository.js");
    const repository = createSupabaseSongRepository();
    persistenceMode = repository.persistenceMode;
    return repository;
  }

  return {
    get persistenceMode() {
      return persistenceMode;
    },
    async listPublished() {
      return (await getSupabaseRepository()).listPublished();
    },
    async listAll() {
      return (await getSupabaseRepository()).listAll();
    },
    async getById(id) {
      return (await getSupabaseRepository()).getById(id);
    },
    async createSong(song) {
      return (await getSupabaseRepository()).createSong(song);
    },
    async updateSong(id, song) {
      return (await getSupabaseRepository()).updateSong(id, song);
    },
    async publishSong(id) {
      return (await getSupabaseRepository()).publishSong(id);
    },
    async archiveSong(id) {
      return (await getSupabaseRepository()).archiveSong(id);
    },
    async deleteSong(id) {
      return (await getSupabaseRepository()).deleteSong(id);
    },
  };
}

export function createExportRepository() {
  return createLocalExportRepository();
}
