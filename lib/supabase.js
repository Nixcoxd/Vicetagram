import { createClient } from '@supabase/supabase-js';

const rawUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim().replace(/^["']|["']$/g, '');
const rawKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim().replace(/^["']|["']$/g, '');

const isValidHttpUrl = /^https?:\/\/.+/.test(rawUrl);

export const supabase =
  isValidHttpUrl && rawKey
    ? createClient(rawUrl, rawKey)
    : null;
