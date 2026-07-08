// Server-side Supabase client using the service role key.
// Used ONLY in API routes — never imported by client components.
// The service role key bypasses RLS and can access business emails.
// Lazy-initialised so the build doesn't fail when the env var is missing.
import { createClient, SupabaseClient } from '@supabase/supabase-js';

let _client: SupabaseClient | null = null;

export function getSupabaseServer(): SupabaseClient {
  if (!_client) {
    _client = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );
  }
  return _client;
}
