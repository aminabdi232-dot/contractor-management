import { createClient } from "@supabase/supabase-js";

// Runtime endpoint is configurable per installation. The fallback keeps the
// currently hosted demo working until its deployment variables are configured.
const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL || "https://oqolkqwnsivoqnegagdv.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_-F4sy_LmvOXS8LFywNnNMQ_akJ91gic";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});
