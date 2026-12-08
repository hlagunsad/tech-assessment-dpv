import { createContext, useContext } from 'react'

export type Me = { email: string; role: 'admin' | 'viewer' }

export type AuthValue = {
  /** 'loading' until the stored session (and, if there is one, who it belongs to) is known. */
  status: 'loading' | 'signed-out' | 'signed-in'
  /** Who the API says is signed in. Null if signed out, or if /api/me failed for a reason other than 401. */
  me: Me | null
  /** True when the last session ended without the person pressing Sign out. Cleared by the next sign-in. */
  expired: boolean
  /** Ends this browser's session only (other browsers using the same account stay signed in). */
  signOut: () => Promise<void>
}

/** Filled by <AuthProvider> (components/features/AuthProvider.tsx). */
export const AuthContext = createContext<AuthValue | null>(null)

/** Who is signed in. Use inside <AuthProvider>. */
export function useAuth(): AuthValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}
