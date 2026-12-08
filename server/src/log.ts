/**
 * One JSON line per event, so the log can be searched afterwards: who added or changed which trip,
 * and which fields a refused request got wrong. Values that people typed are never logged.
 */
export function logEvent(event: string, details: Record<string, unknown>): void {
  console.info(JSON.stringify({ event, ...details }))
}
