import { createBrowserClient } from "@supabase/ssr";

// Do not initialize Supabase while Next.js is importing client components for
// static prerendering. The client is created on first browser-side use.
let browserClient;

function getSupabaseClient() {
  if (browserClient) return browserClient;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseKey) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in the Vercel project environment."
    );
  }

  browserClient = createBrowserClient(supabaseUrl, supabaseKey);
  return browserClient;
}

// A lazy proxy prevents a missing build-time environment value from crashing
// route prerendering. Authentication requests still validate configuration
// when the browser actually uses Supabase.
export const supabase = new Proxy(
  {},
  {
    get(_target, property) {
      const client = getSupabaseClient();
      const value = client[property];
      return typeof value === "function" ? value.bind(client) : value;
    },
  }
);
