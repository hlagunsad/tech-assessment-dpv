import type { Session } from '@supabase/supabase-js'
import { vi } from 'vitest'

// A stand-in for the Supabase client in tests. It plays the auth events the real client sends:
// INITIAL_SESSION when someone subscribes, SIGNED_OUT when signOut() is called, and whatever a test emits.
// Tests use it with: vi.mock('@/lib/supabase', async () => (await import('./helpers/fakeSupabase')).supabaseModule)

type Listener = (event: string, session: Session | null) => void

let listeners: Listener[] = []
let initialSession: Session | null = null

/** A session for the given email; only the fields the app reads are filled in. */
export function fakeSession(email: string): Session {
  return { access_token: `token-for-${email}`, user: { id: `id-${email}`, email } } as unknown as Session
}

/** The session the fake reports when the app subscribes (null = nobody signed in). */
export function startSignedInAs(session: Session | null) {
  initialSession = session
}

/** Sends an auth event to every subscriber, as the real client does. */
export function emit(event: string, session: Session | null) {
  for (const listener of [...listeners]) listener(event, session)
}

export const auth = {
  onAuthStateChange: vi.fn((listener: Listener) => {
    listeners.push(listener)
    queueMicrotask(() => listener('INITIAL_SESSION', initialSession))
    return {
      data: {
        subscription: {
          unsubscribe: () => {
            listeners = listeners.filter((l) => l !== listener)
          },
        },
      },
    }
  }),
  signOut: vi.fn(async (_options?: { scope?: string }) => {
    emit('SIGNED_OUT', null)
    return { error: null }
  }),
  signInWithPassword: vi.fn(),
  getSession: vi.fn(),
}

export const supabaseModule = { supabase: { auth } }

export function resetFakeSupabase() {
  listeners = []
  initialSession = null
  auth.onAuthStateChange.mockClear()
  auth.signOut.mockClear()
}
