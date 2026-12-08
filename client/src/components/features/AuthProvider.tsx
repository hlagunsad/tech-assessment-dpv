import type { Session } from '@supabase/supabase-js'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AuthContext, type AuthValue, type Me } from '@/hooks/useAuth'
import { ApiError, apiFetch, messageFor } from '@/lib/api'
import { supabase } from '@/lib/supabase'

/** Who is signed in, for the whole app. One place listens to Supabase; everything else reads useAuth(). */
export function AuthProvider({ children }: { children: ReactNode }) {
  // undefined: the stored session isn't known yet; null: nobody signed in.
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  // The answer to /api/me, kept with the user and the attempt it belongs to: a Retry asks again.
  const [meAttempt, setMeAttempt] = useState(0)
  const [me, setMe] = useState<{ userId: string; attempt: number; value: Me | null; error: string | null } | null>(null)
  const [expired, setExpired] = useState(false)
  const signingOut = useRef(false)
  const hadSession = useRef(false)

  // Follows the session. Supabase sends INITIAL_SESSION on subscribe, then SIGNED_IN, TOKEN_REFRESHED and
  // SIGNED_OUT (also when a refresh fails or another tab signs out). The callback stays synchronous and
  // only records the session: Supabase warns against calling back into it from inside the callback.
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event === 'SIGNED_OUT' && hadSession.current && !signingOut.current) setExpired(true)
      if (event === 'SIGNED_IN') setExpired(false)
      hadSession.current = next !== null
      setSession(next)
      if (!next) setMe(null)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  // Asks the API who is signed in: the role shown comes from the server, never from the browser.
  // Keyed on the user, so a token refresh doesn't ask again.
  const userId = session?.user.id
  useEffect(() => {
    if (!userId) return
    let cancelled = false
    apiFetch<Me>('/api/me').then(
      (value) => {
        if (!cancelled) setMe({ userId, attempt: meAttempt, value, error: null })
      },
      (error: unknown) => {
        if (cancelled) return
        if (error instanceof ApiError && error.status === 401) {
          // The API no longer accepts this sign-in: end it here and say why at Sign In.
          setExpired(true)
          void supabase.auth.signOut({ scope: 'local' })
          return
        }
        // Any other failure (a 500, no network): still signed in, but the role is unknown. The signed-in
        // pages show why, with Retry, rather than guessing a role.
        setMe({ userId, attempt: meAttempt, value: null, error: messageFor(error) })
      },
    )
    return () => {
      cancelled = true
    }
  }, [userId, meAttempt])

  const retryMe = useCallback(() => setMeAttempt((n) => n + 1), [])

  const signOut = useCallback(async () => {
    signingOut.current = true
    try {
      await supabase.auth.signOut({ scope: 'local' })
    } finally {
      signingOut.current = false
      setExpired(false)
      setMe(null)
    }
  }, [])

  const value = useMemo<AuthValue>(() => {
    let status: AuthValue['status'] = 'loading'
    if (session === null) status = 'signed-out'
    else if (session && me?.userId === session.user.id && me.attempt === meAttempt) status = 'signed-in'
    const signedIn = status === 'signed-in'
    return {
      status,
      me: signedIn ? (me?.value ?? null) : null,
      meError: signedIn ? (me?.error ?? null) : null,
      retryMe,
      expired,
      signOut,
    }
  }, [session, me, meAttempt, retryMe, expired, signOut])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
