import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://oqolkqwnsivoqnegagdv.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_-F4sy_LmvOXS8LFywNnNMQ_akJ91gic";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});