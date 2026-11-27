// The two public Supabase values (safe to show in the browser).
// They come from .env.local on your computer, and from Vercel's
// "Environment Variables" settings when the site is online.
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/** false until the Supabase keys have been added. */
export const hasSupabase = Boolean(SUPABASE_URL && SUPABASE_KEY);
