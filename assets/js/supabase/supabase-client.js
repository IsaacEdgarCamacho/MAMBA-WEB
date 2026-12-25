import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.87.3/+esm";
import { supabaseConfig } from "../config/supabase.config.js";

export const supabase = createClient(
  supabaseConfig.url,
  supabaseConfig.publishableKey,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
);
