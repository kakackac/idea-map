import { type SupabaseClient, createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

/**
 * The connection to the server, or null when the app was built without one (it then works on-device only).
 * Only the publishable key is used here: what a signed-in person may read and write is decided by the database's own rules.
 */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        // PKCE returns from the login provider with ?code=…, which does not clash with the #/ addresses the app uses.
        auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true },
      })
    : null
