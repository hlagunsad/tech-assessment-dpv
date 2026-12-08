import type { ErrorRequestHandler, Response } from 'express'

export type ErrorCode = 'UNAUTHENTICATED' | 'FORBIDDEN' | 'NOT_FOUND' | 'VALIDATION_ERROR' | 'INTERNAL'

/** Every failure the API sends has this one shape: { error: { code, message } }. */
export function sendError(res: Response, status: number, code: ErrorCode, message: string): void {
  res.status(status).json({ error: { code, message } })
}

/** Errors from express.json() when the request body cannot be read. They are the caller's mistake. */
const BODY_ERRORS: Record<string, { status: number; message: string }> = {
  'entity.parse.failed': { status: 400, message: 'The request body is not valid JSON.' },
  'entity.too.large': { status: 413, message: 'The request body is too large.' },
}

/**
 * Last stop for anything unexpected. The details go to the server log only;
 * the caller gets a plain message, never a stack trace or an internal address.
 */
export const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) {
    next(error)
    return
  }
  const bodyError = BODY_ERRORS[(error as { type?: string } | undefined)?.type ?? '']
  if (bodyError) {
    sendError(res, bodyError.status, 'VALIDATION_ERROR', bodyError.message)
    return
  }
  console.error(`[api] ${req.method} ${req.originalUrl} failed:`, error)
  sendError(res, 500, 'INTERNAL', 'Something went wrong on our side. Please try again.')
}
