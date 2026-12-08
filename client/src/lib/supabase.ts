import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

if (!url || !publishableKey) {
  throw new Error('VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY must be set (see .env.example).')
}

/**
 * The browser's Supabase client, used for signing in only: the trips data is reached through the API.
 * It holds the publishable key, which is safe in a browser; the secret key never comes here.
 * supabase-js keeps the session (in localStorage) and refreshes the access token before it expires.
 */
export const supabase = createClient(url, publishableKey)
