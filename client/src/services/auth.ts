import { isAuthApiError, isAuthRetryableFetchError } from '@supabase/supabase-js'
import { supabase } from '@/lib/supabase'

export type SignInFailure = 'invalid' | 'network' | 'unexpected'
export type SignInResult = { ok: true } | { ok: false; reason: SignInFailure }

/**
 * Signs in with email and password. The page only ever sees 'invalid', 'network' or 'unexpected',
 * never Supabase's own error, so it cannot tell the person whether the email or the password was wrong.
 */
export async function signIn(email: string, password: string): Promise<SignInResult> {
  try {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (!error) return { ok: true }

    // A 400 means the details were refused: a wrong password, an unknown email, or an account that
    // can't sign in. They all get the same answer, so nothing about which accounts exist leaks out.
    if (isAuthApiError(error) && error.status === 400) return { ok: false, reason: 'invalid' }

    // The sign-in service could not be reached (offline, DNS, connection refused).
    if (isAuthRetryableFetchError(error)) return { ok: false, reason: 'network' }

    // Rate limits (429) and server errors (5xx).
    return { ok: false, reason: 'unexpected' }
  } catch (thrown) {
    // fetch() itself rejects with a TypeError when the network is down.
    return { ok: false, reason: thrown instanceof TypeError ? 'network' : 'unexpected' }
  }
}
