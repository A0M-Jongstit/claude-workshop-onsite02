import 'server-only';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// The only place in the app that constructs a Supabase client.
//
// Configuration comes from environment variables and nothing else, so that
// pointing the app (or its tests) at a different Supabase project is an .env
// change with no code change. See docs/adr/0002-single-database-with-test-phone-prefix.md
//
// This uses the service role key, which bypasses row level security. It must
// never reach the browser — hence the `server-only` import above, which turns
// an accidental client import into a build error rather than a leaked key.

let client: SupabaseClient | null = null;

export function db(): SupabaseClient {
  if (client) return client;

  const url = process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    const missing = [!url && 'SUPABASE_URL', !serviceRoleKey && 'SUPABASE_SERVICE_ROLE_KEY'].filter(Boolean).join(', ');
    throw new Error(`Missing environment variable(s): ${missing}. See docs/IMPLEMENTATION-SPEC.md section 3.`);
  }

  client = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });

  return client;
}
