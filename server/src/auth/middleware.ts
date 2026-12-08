import type { RequestHandler } from 'express'
import { sendError } from '../http-errors.js'
import { TokenError, type AuthUser, type Role, type VerifyToken } from './verify-token.js'

declare module 'express-serve-static-core' {
  interface Request {
    user?: AuthUser & { role: Role }
  }
}

/**
 * Lets the request through only with a genuine Supabase access token whose role this app knows.
 * 401: no token, or a token that is expired, forged or for another project.
 * 403: a genuine token without an app role.
 */
export function requireAuth(verifyToken: VerifyToken): RequestHandler {
  return async (req, res, next) => {
    // The scheme name is case-insensitive (RFC 7235), so "bearer" works too.
    const match = /^Bearer\s+(\S+)$/i.exec(req.get('authorization') ?? '')
    if (!match) {
      sendError(res, 401, 'UNAUTHENTICATED', 'You are not signed in.')
      return
    }

    let user: AuthUser
    try {
      user = await verifyToken(match[1]!)
    } catch (error) {
      if (error instanceof TokenError) {
        const message =
          error.reason === 'expired'
            ? 'Your sign-in has expired. Please sign in again.'
            : 'You are not signed in.'
        sendError(res, 401, 'UNAUTHENTICATED', message)
        return
      }
      next(error)
      return
    }

    if (!user.role) {
      sendError(res, 403, 'FORBIDDEN', 'Your account has no role in this app.')
      return
    }
    req.user = { ...user, role: user.role }
    next()
  }
}

/** Use after requireAuth: refuses with 403 unless the signed-in user has one of the roles. */
export function requireRole(...roles: Role[]): RequestHandler {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      sendError(res, 403, 'FORBIDDEN', 'You do not have permission to do this.')
      return
    }
    next()
  }
}
