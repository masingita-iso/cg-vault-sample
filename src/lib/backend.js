import { createSupabaseBackend } from './supabaseBackend.js';
import { createLocalBackend } from './localBackend.js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

/** Live mode when Supabase keys are set (see SETUP.md), otherwise demo mode in this browser. */
export const backend = url && key ? createSupabaseBackend(url, key) : createLocalBackend();
