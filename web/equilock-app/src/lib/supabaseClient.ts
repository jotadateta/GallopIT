import { createClient, SupabaseClient } from '@supabase/supabase-js';

// Login real via Supabase Auth. O URL e a chave "publishable" são públicos por natureza
// (vão para o browser); a proteção está nas palavras-passe guardadas no Supabase.
// Podem ser trocados sem mexer no código com VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY.
const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://ujdacjerdsuyroysmsvz.supabase.co';
const SUPABASE_ANON_KEY =
  import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_27Y0boMC-UpgySHglB3erg_dXlPTkJM';

export const supabase: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
