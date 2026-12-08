import { describe, expect, it } from 'vitest'
import { seedData, type Db } from '../database.js'

describe('seeding inside a transaction', () => {
  it('reports the original error, not the rollback error, when both fail', async () => {
    const db: Db = {
      async exec(sql) {
        if (sql === 'rollback') throw new Error('connection closed during rollback')
        return undefined
      },
      async query(sql) {
        if (sql.includes('count(*)')) return { rows: [{ n: 0 }] }
        throw new Error('insert failed: trips_route_id_fkey')
      },
    }
    await expect(seedData(db)).rejects.toThrow('insert failed: trips_route_id_fkey')
  })
})
