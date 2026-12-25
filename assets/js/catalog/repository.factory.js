import { createLocalExportRepository } from "./local-export-repository.js";

export function createSongRepository() {
  return {
    async listPublished() {
      const { createSupabaseSongRepository } = await import("./supabase-song.repository.js");
      return createSupabaseSongRepository().listPublished();
    },
    async listAll() {
      const { createSupabaseSongRepository } = await import("./supabase-song.repository.js");
      return createSupabaseSongRepository().listAll();
    },
    async getById(id) {
      const { createSupabaseSongRepository } = await import("./supabase-song.repository.js");
      return createSupabaseSongRepository().getById(id);
    },
    async createSong(song) {
      const { createSupabaseSongRepository } = await import("./supabase-song.repository.js");
      return createSupabaseSongRepository().createSong(song);
    },
    async updateSong(id, song) {
      const { createSupabaseSongRepository } = await import("./supabase-song.repository.js");
      return createSupabaseSongRepository().updateSong(id, song);
    },
    async publishSong(id) {
      const { createSupabaseSongRepository } = await import("./supabase-song.repository.js");
      return createSupabaseSongRepository().publishSong(id);
    },
    async archiveSong(id) {
      const { createSupabaseSongRepository } = await import("./supabase-song.repository.js");
      return createSupabaseSongRepository().archiveSong(id);
    },
    async deleteSong(id) {
      const { createSupabaseSongRepository } = await import("./supabase-song.repository.js");
      return createSupabaseSongRepository().deleteSong(id);
    },
  };
}

export function createExportRepository() {
  return createLocalExportRepository();
}
