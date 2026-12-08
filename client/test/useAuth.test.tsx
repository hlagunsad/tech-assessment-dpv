import { act, renderHook, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from '@/components/features/AuthProvider'
import { useAuth } from '@/hooks/useAuth'
import { ApiError, apiFetch } from '@/lib/api'
import { auth, emit, fakeSession, resetFakeSupabase, startSignedInAs } from './helpers/fakeSupabase'

vi.mock('@/lib/supabase', async () => (await import('./helpers/fakeSupabase')).supabaseModule)
vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  apiFetch: vi.fn(),
}))

const apiFetchMock = vi.mocked(apiFetch)
const wrapper = ({ children }: { children: ReactNode }) => <AuthProvider>{children}</AuthProvider>
const admin = { email: 'admin@example.test', role: 'admin' }

beforeEach(() => {
  resetFakeSupabase()
  apiFetchMock.mockReset()
})

describe('useAuth', () => {
  it('starts as loading, then is signed out when there is no stored session', async () => {
    startSignedInAs(null)
    const { result } = renderHook(() => useAuth(), { wrapper })

    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('signed-out'))
    expect(result.current.expired).toBe(false)
    expect(apiFetchMock).not.toHaveBeenCalled()
  })

  it('with a stored session, asks the API who is signed in and reports that email and role', async () => {
    startSignedInAs(fakeSession(admin.email))
    apiFetchMock.mockResolvedValue(admin)

    const { result } = renderHook(() => useAuth(), { wrapper })

    await waitFor(() => expect(result.current.status).toBe('signed-in'))
    expect(result.current.me).toEqual(admin)
    expect(apiFetchMock).toHaveBeenCalledWith('/api/me')
  })

  it('does not ask the API again when the token is only refreshed', async () => {
    const session = fakeSession(admin.email)
    startSignedInAs(session)
    apiFetchMock.mockResolvedValue(admin)
    const { result } = renderHook(() => useAuth(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe('signed-in'))

    act(() => emit('TOKEN_REFRESHED', { ...session, access_token: 'a-newer-token' }))

    expect(apiFetchMock).toHaveBeenCalledTimes(1)
  })

  it('when the session ends without Sign out (refresh failed, or another tab signed out), it is signed out and marked expired', async () => {
    startSignedInAs(fakeSession(admin.email))
    apiFetchMock.mockResolvedValue(admin)
    const { result } = renderHook(() => useAuth(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe('signed-in'))

    act(() => emit('SIGNED_OUT', null))

    expect(result.current.status).toBe('signed-out')
    expect(result.current.expired).toBe(true)
  })

  it('when the API refuses the token (401), it signs out of this browser and marks the sign-in expired', async () => {
    startSignedInAs(fakeSession(admin.email))
    apiFetchMock.mockRejectedValue(new ApiError(401, 'UNAUTHENTICATED', 'Your sign-in has expired. Please sign in again.'))

    const { result } = renderHook(() => useAuth(), { wrapper })

    await waitFor(() => expect(result.current.status).toBe('signed-out'))
    expect(result.current.expired).toBe(true)
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
  })

  it('when /api/me fails for another reason, it stays signed in without account details', async () => {
    startSignedInAs(fakeSession(admin.email))
    apiFetchMock.mockRejectedValue(new ApiError(500, 'INTERNAL', 'Something went wrong.'))

    const { result } = renderHook(() => useAuth(), { wrapper })

    await waitFor(() => expect(result.current.status).toBe('signed-in'))
    expect(result.current.me).toBeNull()
    expect(auth.signOut).not.toHaveBeenCalled()
  })

  it('gives the reason /api/me failed, and asks again on retryMe()', async () => {
    startSignedInAs(fakeSession(admin.email))
    apiFetchMock.mockRejectedValueOnce(new ApiError(500, 'INTERNAL', 'Something went wrong.')).mockResolvedValue(admin)
    const { result } = renderHook(() => useAuth(), { wrapper })
    await waitFor(() => expect(result.current.meError).toBe('Something went wrong.'))

    act(() => result.current.retryMe())

    await waitFor(() => expect(result.current.me).toEqual(admin))
    expect(result.current.meError).toBeNull()
    expect(apiFetchMock).toHaveBeenCalledTimes(2)
  })

  it('signOut() ends only this browser session (scope local) and is not reported as expired', async () => {
    startSignedInAs(fakeSession(admin.email))
    apiFetchMock.mockResolvedValue(admin)
    const { result } = renderHook(() => useAuth(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe('signed-in'))

    await act(() => result.current.signOut())

    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'local' })
    expect(result.current.status).toBe('signed-out')
    expect(result.current.me).toBeNull()
    expect(result.current.expired).toBe(false)
  })

  it('a new sign-in clears the expired mark', async () => {
    startSignedInAs(fakeSession(admin.email))
    apiFetchMock.mockResolvedValue(admin)
    const { result } = renderHook(() => useAuth(), { wrapper })
    await waitFor(() => expect(result.current.status).toBe('signed-in'))
    act(() => emit('SIGNED_OUT', null))
    expect(result.current.expired).toBe(true)

    act(() => emit('SIGNED_IN', fakeSession(admin.email)))

    await waitFor(() => expect(result.current.status).toBe('signed-in'))
    expect(result.current.expired).toBe(false)
  })
})
