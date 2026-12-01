import { createClient } from "@supabase/supabase-js";
import { resilientFetch } from "@/lib/resilient-fetch";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const clientOptions = {
  global: {
    fetch: resilientFetch,
  },
};

export const supabase = supabaseUrl
  ? createClient(supabaseUrl, supabaseAnonKey, clientOptions)
  : null;

export const supabaseAdmin =
  supabaseUrl && supabaseServiceRoleKey
    ? createClient(supabaseUrl, supabaseServiceRoleKey, {
        ...clientOptions,
        auth: {
          autoRefreshToken: false,
          persistSession: false,
        },
      })
    : null;

export const isSupabaseConfigured = () => {
  return !!supabase;
};

export const isSupabaseAdminConfigured = () => {
  return !!supabaseAdmin;
};

export const getServerClient = () => {
  return supabaseAdmin || supabase;
};

export default supabase;
