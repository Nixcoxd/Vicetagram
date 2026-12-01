import { createBrowserClient } from "@supabase/ssr";

let browserClient;

export function getSupabaseClient() {
  if (browserClient) return browserClient;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabasePublishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabasePublishableKey) {
    throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.");
  }
  browserClient = createBrowserClient(supabaseUrl, supabasePublishableKey);
  return browserClient;
}

export const supabase = {
  auth: {
    signInWithPassword: (...args) => getSupabaseClient().auth.signInWithPassword(...args),
    signUp: (...args) => getSupabaseClient().auth.signUp(...args),
    resetPasswordForEmail: (...args) => getSupabaseClient().auth.resetPasswordForEmail(...args),
    updateUser: (...args) => getSupabaseClient().auth.updateUser(...args),
    signOut: (...args) => getSupabaseClient().auth.signOut(...args),
    getSession: (...args) => getSupabaseClient().auth.getSession(...args),
  },
};
