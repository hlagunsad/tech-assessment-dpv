import { AuthApiError, AuthRetryableFetchError } from '@supabase/supabase-js'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { signIn } from '@/services/auth'
import { supabase } from '@/lib/supabase'

// No test talks to Supabase: the client is replaced by a stub whose answers each test sets.
vi.mock('@/lib/supabase', () => ({
  supabase: { auth: { signInWithPassword: vi.fn() } },
}))

const signInWithPassword = vi.mocked(supabase.auth.signInWithPassword)

function answers(error: Error | null) {
  signInWithPassword.mockResolvedValue({ data: { user: null, session: null }, error } as never)
}

describe('signIn', () => {
  beforeEach(() => {
    signInWithPassword.mockReset()
  })

  it('trims the email and passes the password through exactly as typed', async () => {
    answers(null)

    await signIn('  admin@example.test  ', '  pass word  ')

    expect(signInWithPassword).toHaveBeenCalledWith({ email: 'admin@example.test', password: '  pass word  ' })
  })

  it('reports success when Supabase accepts the details', async () => {
    answers(null)

    expect(await signIn('admin@example.test', 'x')).toEqual({ ok: true })
  })

  it('reports "invalid" for wrong details, without saying which field was wrong', async () => {
    answers(new AuthApiError('Invalid login credentials', 400, 'invalid_credentials'))

    expect(await signIn('admin@example.test', 'wrong')).toEqual({ ok: false, reason: 'invalid' })
  })

  it('reports "invalid" for any other 400 from the sign-in endpoint too, so nothing about the account leaks', async () => {
    answers(new AuthApiError('Email not confirmed', 400, 'email_not_confirmed'))

    expect(await signIn('someone@example.test', 'x')).toEqual({ ok: false, reason: 'invalid' })
  })

  it('reports "network" when the sign-in service cannot be reached', async () => {
    answers(new AuthRetryableFetchError('Failed to fetch', 0))

    expect(await signIn('admin@example.test', 'x')).toEqual({ ok: false, reason: 'network' })
  })

  it('reports "network" when the request itself throws a fetch error', async () => {
    signInWithPassword.mockRejectedValue(new TypeError('Failed to fetch'))

    expect(await signIn('admin@example.test', 'x')).toEqual({ ok: false, reason: 'network' })
  })

  it('reports "unexpected" for a rate limit, a server error or anything else thrown', async () => {
    for (const error of [
      new AuthApiError('Too many requests', 429, 'over_request_rate_limit'),
      new AuthApiError('Internal error', 500, 'unexpected_failure'),
    ]) {
      answers(error)
      expect(await signIn('admin@example.test', 'x')).toEqual({ ok: false, reason: 'unexpected' })
    }

    signInWithPassword.mockRejectedValue(new Error('something odd'))
    expect(await signIn('admin@example.test', 'x')).toEqual({ ok: false, reason: 'unexpected' })
  })
})
