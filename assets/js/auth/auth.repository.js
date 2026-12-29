import { supabase } from "../supabase/supabase-client.js";

export function createAuthRepository() {
  return {
    async getSession() {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      return data.session;
    },
    async signIn(email, password) {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      return data.session;
    },
    async signOut() {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    },
    onAuthStateChange(callback) {
      let revision = 0;
      return supabase.auth.onAuthStateChange((_event, session) => {
        const currentRevision = ++revision;
        if (!session) {
          callback({ session: null, isAdmin: false });
          return;
        }

        globalThis.setTimeout(async () => {
          try {
            const isAdmin = await isAdministrator(session);
            if (currentRevision === revision) callback({ session, isAdmin });
          } catch (error) {
            console.error("No se pudo verificar el permiso administrativo.", error);
            if (currentRevision === revision) callback({ session, isAdmin: false, error });
          }
        }, 0);
      });
    },
  };
}

export async function isAdministrator(session = null) {
  const activeSession = session ?? (await supabase.auth.getSession()).data.session;
  if (!activeSession) return false;

  const { data, error } = await supabase.rpc("is_admin");
  if (error) throw error;
  return data === true;
}
