import { supabase } from "../supabase/supabase-client.js";

const SONG_COLUMNS = [
  "id",
  "title",
  "artist",
  "genre",
  "category",
  "musical_key",
  "tuning",
  "capo",
  "chordpro_content",
  "status",
  "is_demo",
  "created_by",
  "created_at",
  "updated_at",
].join(",");

export function createSupabaseSongRepository() {
  return {
    persistenceMode: supabase.persistenceMode === "simulated" ? "simulated" : "supabase",

    async listPublished() {
      const { data, error } = await supabase
        .from("songs")
        .select(SONG_COLUMNS)
        .eq("status", "published")
        .order("title", { ascending: true });
      if (error) throw error;
      return data.map(mapSongFromDatabase);
    },

    async listAll() {
      const { data, error } = await supabase
        .from("songs")
        .select(SONG_COLUMNS)
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data.map(mapSongFromDatabase);
    },

    async getById(id) {
      const { data, error } = await supabase
        .from("songs")
        .select(SONG_COLUMNS)
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data ? mapSongFromDatabase(data) : null;
    },

    async createSong(song) {
      return insertOrUpdate("insert", song);
    },

    async updateSong(id, song) {
      return insertOrUpdate("update", song, id);
    },

    async publishSong(id) {
      return updateStatus(id, "published");
    },

    async archiveSong(id) {
      return updateStatus(id, "archived");
    },

    async deleteSong(id) {
      const { error } = await supabase.from("songs").delete().eq("id", id);
      if (error) throw error;
      return true;
    },
  };
}

async function insertOrUpdate(operation, song, id = null) {
  const payload = {
    title: String(song.title ?? "").trim(),
    artist: String(song.artist ?? "").trim(),
    genre: String(song.genre ?? "").trim(),
    category: String(song.category ?? "").trim(),
    musical_key: String(song.key ?? "C").trim() || "C",
    tuning: String(song.tuning ?? "E A D G B E") || "E A D G B E",
    capo: song.capo ?? 0,
    chordpro_content: String(song.chordpro_content ?? ""),
    status: ["draft", "published", "archived"].includes(song.status) ? song.status : "draft",
    is_demo: song.is_demo ?? false,
  };

  let query = supabase.from("songs");
  query = operation === "update"
    ? query.update(payload).eq("id", id)
    : query.insert(payload);

  const { data, error } = await query.select(SONG_COLUMNS).single();
  if (error) throw error;
  return mapSongFromDatabase(data);
}

async function updateStatus(id, status) {
  const { data, error } = await supabase
    .from("songs")
    .update({ status })
    .eq("id", id)
    .select(SONG_COLUMNS)
    .single();
  if (error) throw error;
  return mapSongFromDatabase(data);
}

export function mapSongFromDatabase(row) {
  return {
    id: row.id,
    title: row.title,
    artist: row.artist ?? "",
    genre: row.genre ?? "",
    category: row.category ?? "",
    key: row.musical_key ?? "C",
    tuning: row.tuning ?? "E A D G B E",
    capo: row.capo ?? 0,
    chordpro_content: row.chordpro_content,
    status: row.status,
    demo: row.is_demo,
    created_by: row.created_by,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}
