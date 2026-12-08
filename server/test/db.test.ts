import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { createPool } from '../src/db.js'

// The connection pool itself. Nothing here connects: creating a pg Pool opens no connection.

const URL_WITHOUT_SERVER = 'postgres://user:password@127.0.0.1:1/nothing'

let errorLog: MockInstance<typeof console.error>
let warnLog: MockInstance<typeof console.warn>
beforeEach(() => {
  errorLog = vi.spyOn(console, 'error').mockImplementation(() => {})
  warnLog = vi.spyOn(console, 'warn').mockImplementation(() => {})
})
afterEach(() => {
  errorLog.mockRestore()
  warnLog.mockRestore()
})

describe('createPool', () => {
  it('logs a dropped idle connection instead of crashing the API', async () => {
    // node-postgres reports an idle connection the server closed (the pooler timing it out, a restart)
    // as an 'error' event on the pool. With no listener, Node throws it and the process exits.
    const pool = createPool(URL_WITHOUT_SERVER, {})

    expect(() => pool.emit('error', new Error('Connection terminated unexpectedly'))).not.toThrow()
    expect(errorLog).toHaveBeenCalled()
    expect(String(errorLog.mock.calls[0]![0])).toContain('idle database connection')
    await pool.end()
  })

  it('warns at start-up when the database server will not be verified', async () => {
    const pool = createPool(URL_WITHOUT_SERVER, {})

    expect(warnLog).toHaveBeenCalledTimes(1)
    expect(String(warnLog.mock.calls[0]![0])).toContain('DATABASE_CA_CERT')
    await pool.end()
  })

  it('does not warn when the CA certificate is given', async () => {
    const caFile = join(mkdtempSync(join(tmpdir(), 'ca-')), 'ca.crt')
    writeFileSync(caFile, '-----BEGIN CERTIFICATE-----\nnot a real certificate\n-----END CERTIFICATE-----\n')

    const pool = createPool(URL_WITHOUT_SERVER, { DATABASE_CA_CERT: caFile })

    expect(warnLog).not.toHaveBeenCalled()
    await pool.end()
  })
})
