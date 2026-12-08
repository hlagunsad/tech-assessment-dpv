import type { ErrorRequestHandler, Response } from 'express'
import { logEvent } from './log.js'

export type ErrorCode = 'UNAUTHENTICATED' | 'FORBIDDEN' | 'NOT_FOUND' | 'VALIDATION_ERROR' | 'INTERNAL'

/** Input problems: field name → what is wrong with it, in plain words. */
export type FieldErrors = Record<string, string>

/**
 * Every failure the API sends has this one shape: { error: { code, message } }.
 * Input errors add the fields at fault: { error: { code, message, fields: { revenue: "…" } } }.
 */
export function sendError(res: Response, status: number, code: ErrorCode, message: string, fields?: FieldErrors): void {
  res.status(status).json({ error: fields ? { code, message, fields } : { code, message } })
}

/** Thrown when a request's input breaks a rule. errorHandler turns it into a 400 that names the fields. */
export class ValidationError extends Error {
  readonly fields: FieldErrors

  constructor(fields: FieldErrors) {
    super('Some fields are not valid.')
    this.fields = fields
  }
}

/** Thrown when the thing asked for doesn't exist. */
export class NotFoundError extends Error {}

/** Errors from express.json() when the request body cannot be read. They are the caller's mistake. */
const BODY_ERRORS: Record<string, { status: number; message: string }> = {
  'entity.parse.failed': { status: 400, message: 'The request body is not valid JSON.' },
  'entity.too.large': { status: 413, message: 'The request body is too large.' },
}

/**
 * Postgres errors that mean "this value is not allowed": the database's own rules (CHECK constraints,
 * types, ranges) behind the API's input checks. If one is ever reached, the caller still gets a 400.
 */
const DATABASE_INPUT_ERRORS = new Set([
  '23514', // check_violation
  '22P02', // invalid_text_representation
  '22003', // numeric_value_out_of_range
  '22007', // invalid_datetime_format
  '22008', // datetime_field_overflow
  '22001', // string_data_right_truncation
])

/**
 * Last stop for every error. The details go to the server log only;
 * the caller gets a plain message, never a stack trace, an SQL message or an internal address.
 */
export const errorHandler: ErrorRequestHandler = (error, req, res, next) => {
  if (res.headersSent) {
    next(error)
    return
  }

  if (error instanceof ValidationError) {
    // req.path has no query string, so not even a refused ?status= value reaches the log.
    logEvent('input.refused', { method: req.method, path: req.path, fields: Object.keys(error.fields).sort() })
    sendError(res, 400, 'VALIDATION_ERROR', error.message, error.fields)
    return
  }
  if (error instanceof NotFoundError) {
    sendError(res, 404, 'NOT_FOUND', error.message)
    return
  }

  const known = error as
    | {
        type?: string
        status?: unknown
        statusCode?: unknown
        expose?: unknown
        code?: unknown
        constraint?: unknown
        table?: unknown
      }
    | undefined
  const bodyError = BODY_ERRORS[known?.type ?? '']
  if (bodyError) {
    sendError(res, bodyError.status, 'VALIDATION_ERROR', bodyError.message)
    return
  }
  // Other request problems that Express or body-parser already marked as the caller's (4xx),
  // such as an unsupported charset (415) or a request cut off part-way (400). Keep their status.
  const status = Number(known?.status ?? known?.statusCode)
  if (known?.expose === true && status >= 400 && status < 500) {
    sendError(res, status, 'VALIDATION_ERROR', 'The request could not be read.')
    return
  }

  if (typeof known?.code === 'string' && DATABASE_INPUT_ERRORS.has(known.code)) {
    // Postgres's message and detail can both carry what was typed ("abc", the whole failing row),
    // so only the error code, the constraint and the table are logged.
    logEvent('db.input_refused', {
      method: req.method,
      path: req.path,
      code: known.code,
      constraint: known.constraint,
      table: known.table,
    })
    sendError(res, 400, 'VALIDATION_ERROR', 'A value was not accepted. Check the trip details and try again.')
    return
  }
  console.error(`[api] ${req.method} ${req.originalUrl} failed:`, error)
  sendError(res, 500, 'INTERNAL', 'Something went wrong on our side. Please try again.')
}
