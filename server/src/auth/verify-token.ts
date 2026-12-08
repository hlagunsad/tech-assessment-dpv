import { createRemoteJWKSet, errors, jwtVerify, type JWTVerifyGetKey } from 'jose'

export const ROLES = ['admin', 'viewer'] as const
export type Role = (typeof ROLES)[number]

export interface AuthUser {
  id: string
  email: string
  /** null when the token is genuine but carries no role this app knows. */
  role: Role | null
}

export type VerifyToken = (token: string) => Promise<AuthUser>

/** A token problem: the caller is not (or no longer) signed in. Anything else is a server problem. */
export class TokenError extends Error {
  readonly reason: 'expired' | 'invalid'

  constructor(reason: 'expired' | 'invalid') {
    super(reason === 'expired' ? 'token expired' : 'token invalid')
    this.reason = reason
  }
}

// Failures that mean "this token is not acceptable". Key-server problems (JWKSTimeout, JWKSInvalid,
// a published key jose cannot use: JOSENotSupported, network errors) are deliberately not here:
// they are our problem, so they become a logged 500, not a misleading "please sign in again".
const INVALID_TOKEN_ERRORS = [
  errors.JWSSignatureVerificationFailed,
  errors.JWSInvalid,
  errors.JWTInvalid,
  errors.JWTClaimValidationFailed,
  errors.JOSEAlgNotAllowed,
  errors.JWKSNoMatchingKey,
  errors.JWKSMultipleMatchingKeys,
]

/**
 * Checks a Supabase access token against the project's public keys.
 * Only ES256 is accepted, so a token cannot choose its own algorithm ("none", or HS256 with a
 * guessed secret). Issuer and audience must match this project's Auth server.
 */
export function createTokenVerifier(options: { issuer: string; jwks: JWTVerifyGetKey }): VerifyToken {
  return async (token) => {
    let payload
    try {
      ;({ payload } = await jwtVerify(token, options.jwks, {
        issuer: options.issuer,
        audience: 'authenticated',
        algorithms: ['ES256'],
        requiredClaims: ['sub', 'exp'],
      }))
    } catch (error) {
      if (error instanceof errors.JWTExpired) throw new TokenError('expired')
      if (INVALID_TOKEN_ERRORS.some((type) => error instanceof type)) throw new TokenError('invalid')
      throw error
    }

    // The role lives in app_metadata, which only the server can change.
    // user_metadata is ignored on purpose: users can edit it themselves.
    const appMetadata = payload.app_metadata as { role?: unknown } | undefined
    const role = ROLES.find((r) => r === appMetadata?.role) ?? null
    return { id: payload.sub!, email: typeof payload.email === 'string' ? payload.email : '', role }
  }
}

/** The production verifier: public keys fetched (and cached) from the project's JWKS endpoint. */
export function createRemoteVerifier(supabaseUrl: string): VerifyToken {
  const authUrl = `${supabaseUrl.replace(/\/+$/, '')}/auth/v1`
  return createTokenVerifier({
    issuer: authUrl,
    jwks: createRemoteJWKSet(new URL(`${authUrl}/.well-known/jwks.json`)),
  })
}
