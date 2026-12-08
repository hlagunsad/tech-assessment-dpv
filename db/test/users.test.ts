import { describe, expect, it } from 'vitest'
import { ensureUser, type AdminApi } from '../users.js'

type Call = [string, ...unknown[]]

/** A stand-in for supabase.auth.admin that records every call. */
function fakeAdmin(existing: { id: string; email: string }[], opts: { failOn?: string; perPage?: number } = {}) {
  const calls: Call[] = []
  const users = [...existing]
  const fail = (name: string) => (opts.failOn === name ? { message: `${name} failed` } : null)
  const admin: AdminApi = {
    async listUsers(params) {
      calls.push(['listUsers', params])
      const start = (params.page - 1) * params.perPage
      return { data: { users: users.slice(start, start + params.perPage) }, error: fail('listUsers') }
    },
    async createUser(attrs) {
      calls.push(['createUser', attrs])
      const user = { id: `new-${users.length + 1}`, email: attrs.email }
      users.push(user)
      return { data: { user }, error: fail('createUser') }
    },
    async updateUserById(id, attrs) {
      calls.push(['updateUserById', id, attrs])
      return { data: { user: { id } }, error: fail('updateUserById') }
    },
  }
  return { admin, calls }
}

const SEED = { email: 'admin@example.test', password: 'pw-from-env-1', role: 'admin' as const }

describe('ensureUser', () => {
  it('creates a missing user with a confirmed email, then sets password and role in app_metadata', async () => {
    const { admin, calls } = fakeAdmin([])
    const result = await ensureUser(admin, SEED)

    expect(result).toEqual({ id: 'new-1', email: SEED.email, role: 'admin', created: true })
    const create = calls.find((c) => c[0] === 'createUser')
    expect(create?.[1]).toMatchObject({ email: SEED.email, password: SEED.password, email_confirm: true })
    expect(calls.at(-1)).toEqual([
      'updateUserById',
      'new-1',
      { password: SEED.password, app_metadata: { role: 'admin' }, email_confirm: true },
    ])
  })

  it('finds an existing user (case-insensitive) and refreshes password and role without creating', async () => {
    const { admin, calls } = fakeAdmin([{ id: 'u-7', email: 'Admin@Example.TEST' }])
    const result = await ensureUser(admin, SEED)

    expect(result).toEqual({ id: 'u-7', email: SEED.email, role: 'admin', created: false })
    expect(calls.some((c) => c[0] === 'createUser')).toBe(false)
    expect(calls.at(-1)).toEqual([
      'updateUserById',
      'u-7',
      { password: SEED.password, app_metadata: { role: 'admin' }, email_confirm: true },
    ])
  })

  it('looks past the first page of users', async () => {
    const others = Array.from({ length: 250 }, (_, i) => ({ id: `o-${i}`, email: `other${i}@example.test` }))
    const { admin, calls } = fakeAdmin([...others, { id: 'u-late', email: SEED.email }])
    const result = await ensureUser(admin, SEED)

    expect(result.id).toBe('u-late')
    expect(calls.filter((c) => c[0] === 'listUsers').length).toBeGreaterThan(1)
  })

  it('never puts the role in user_metadata, which users can edit themselves', async () => {
    const { admin, calls } = fakeAdmin([])
    await ensureUser(admin, { ...SEED, role: 'viewer' })
    expect(JSON.stringify(calls)).not.toContain('user_metadata')
  })

  it.each(['listUsers', 'createUser', 'updateUserById'])('stops with an error when %s fails', async (step) => {
    const { admin } = fakeAdmin([], { failOn: step })
    await expect(ensureUser(admin, SEED)).rejects.toThrow(`${step} failed`)
  })
})
