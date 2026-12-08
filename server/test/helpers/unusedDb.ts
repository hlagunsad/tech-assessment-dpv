import type { Db } from '../../src/db.js'

/** For tests that never reach the database (auth, health). Fails loudly if one does. */
export const unusedDb: Db = {
  query: async () => {
    throw new Error('this test was not supposed to reach the database')
  },
}
