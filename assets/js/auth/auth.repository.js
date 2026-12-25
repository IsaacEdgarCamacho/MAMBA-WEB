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
      return supabase.auth.onAuthStateChange((_event, session) => {
        Promise.resolve(isAdministrator(session))
          .then((isAdmin) => callback({ session, isAdmin }))
          .catch(() => callback({ session, isAdmin: false }));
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
