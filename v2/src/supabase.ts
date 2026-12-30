import {createClient, type SupabaseClient} from "@supabase/supabase-js";
import {getRuntimeConfig} from "./runtimeConfig";
import {platformAuthStorage} from "./platform/documents";
import type {Database} from "./database.types";

const {supabaseUrl,publishableKey}=getRuntimeConfig();
export const typedDb=createClient<Database>(supabaseUrl,publishableKey,{
  auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storage:platformAuthStorage}
});
// Dynamic module definitions still select tables and columns at runtime.
// Reuse the same authenticated instance for both paths.
export const supabase:SupabaseClient=typedDb;
