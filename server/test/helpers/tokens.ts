import { SignJWT, createLocalJWKSet, exportJWK, generateKeyPair, type CryptoKey, type JWTVerifyGetKey } from 'jose'

// Shaped like a real Supabase project, but every key here is made up for the tests.
export const ISSUER = 'https://test-project.supabase.co/auth/v1'

export interface TestKeys {
  privateKey: CryptoKey
  jwks: JWTVerifyGetKey
}

/** A fresh ES256 key pair; the public half is served as a local JWKS, like Supabase's endpoint. */
export async function makeKeys(kid = 'test-key'): Promise<TestKeys> {
  const { publicKey, privateKey } = await generateKeyPair('ES256')
  const jwk = { ...(await exportJWK(publicKey)), kid, alg: 'ES256', use: 'sig' }
  return { privateKey, jwks: createLocalJWKSet({ keys: [jwk] }) }
}

export interface TokenOptions {
  appRole?: unknown
  userMetadata?: Record<string, unknown>
  email?: string
  issuer?: string
  audience?: string
  expiresIn?: string | number
  kid?: string
}

/** Signs a token with the same claims Supabase Auth puts in its access tokens. */
export async function signToken(privateKey: CryptoKey, opts: TokenOptions = {}): Promise<string> {
  const appMetadata: Record<string, unknown> = { provider: 'email', providers: ['email'] }
  if (opts.appRole !== undefined) appMetadata.role = opts.appRole
  return new SignJWT({
    email: opts.email ?? 'someone@example.test',
    role: 'authenticated',
    app_metadata: appMetadata,
    user_metadata: opts.userMetadata ?? {},
  })
    .setProtectedHeader({ alg: 'ES256', kid: opts.kid ?? 'test-key', typ: 'JWT' })
    .setSubject('11111111-1111-4111-8111-111111111111')
    .setIssuer(opts.issuer ?? ISSUER)
    .setAudience(opts.audience ?? 'authenticated')
    .setIssuedAt()
    .setExpirationTime(opts.expiresIn ?? '1h')
    .sign(privateKey)
}

const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')

/** Rewrites the payload but keeps the original header and signature, as an attacker would. */
export function tamperPayload(token: string, change: (claims: Record<string, unknown>) => void): string {
  const [header, payload, signature] = token.split('.')
  const claims = JSON.parse(Buffer.from(payload!, 'base64url').toString()) as Record<string, unknown>
  change(claims)
  return `${header}.${b64(claims)}.${signature}`
}

/** An unsigned token that claims to be admin ("alg": "none"). */
export function unsignedToken(): string {
  const now = Math.floor(Date.now() / 1000)
  return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({
    sub: 'x', email: 'x@example.test', aud: 'authenticated', iss: ISSUER, iat: now, exp: now + 3600,
    app_metadata: { role: 'admin' },
  })}.`
}

/** A token signed with HS256 and a guessed secret, claiming admin. */
export async function hs256Token(): Promise<string> {
  return new SignJWT({ email: 'x@example.test', app_metadata: { role: 'admin' } })
    .setProtectedHeader({ alg: 'HS256', kid: 'test-key', typ: 'JWT' })
    .setSubject('x')
    .setIssuer(ISSUER)
    .setAudience('authenticated')
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(new TextEncoder().encode('super-secret-jwt-token-with-at-least-32-characters-long'))
}
