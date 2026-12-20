import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const rawUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? '';
const rawAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? '';

const isValidConfig =
  rawUrl.startsWith('https://') &&
  !rawUrl.includes('your-project-ref') &&
  rawAnonKey.length > 20 &&
  !rawAnonKey.includes('your-public-anon-key');

export const isSupabaseConfigured = isValidConfig;

export const supabase: SupabaseClient | null = isValidConfig
  ? createClient(rawUrl, rawAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    })
  : null;
