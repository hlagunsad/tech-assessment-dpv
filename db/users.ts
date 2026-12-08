export type Role = 'admin' | 'viewer'

type Result<T> = Promise<{ data: T; error: { message: string } | null }>

/** The three Supabase Auth admin calls the seed uses (a subset of supabase.auth.admin). */
export interface AdminApi {
  listUsers(params: { page: number; perPage: number }): Result<{ users: { id: string; email?: string }[] }>
  createUser(attrs: { email: string; password: string; email_confirm: boolean }): Result<{ user: { id: string } | null }>
  updateUserById(
    id: string,
    attrs: { password: string; app_metadata: { role: Role }; email_confirm: boolean },
  ): Result<unknown>
}

export interface SeedUser {
  email: string
  password: string
  role: Role
}

const PER_PAGE = 200

/**
 * Makes sure a test login exists with the given password and role.
 * The role goes in app_metadata, which only the server can change; never in user_metadata,
 * which users can edit themselves. Safe to run again: an existing user is updated, not duplicated.
 */
export async function ensureUser(
  admin: AdminApi,
  user: SeedUser,
): Promise<{ id: string; email: string; role: Role; created: boolean }> {
  let id = await findUserId(admin, user.email)
  const created = id === null

  if (id === null) {
    const { data, error } = await admin.createUser({
      email: user.email,
      password: user.password,
      email_confirm: true,
    })
    if (error) throw new Error(`createUser failed for ${user.email}: ${error.message}`)
    if (!data.user) throw new Error(`createUser returned no user for ${user.email}`)
    id = data.user.id
  }

  // Always set password and role, so the logins match the environment variables
  // even if someone changed them in the Supabase dashboard.
  const { error } = await admin.updateUserById(id, {
    password: user.password,
    app_metadata: { role: user.role },
    email_confirm: true,
  })
  if (error) throw new Error(`updateUserById failed for ${user.email}: ${error.message}`)

  return { id, email: user.email, role: user.role, created }
}

async function findUserId(admin: AdminApi, email: string): Promise<string | null> {
  const wanted = email.toLowerCase()
  for (let page = 1; ; page++) {
    const { data, error } = await admin.listUsers({ page, perPage: PER_PAGE })
    if (error) throw new Error(`listUsers failed: ${error.message}`)
    const match = data.users.find((u) => u.email?.toLowerCase() === wanted)
    if (match) return match.id
    if (data.users.length < PER_PAGE) return null
  }
}
