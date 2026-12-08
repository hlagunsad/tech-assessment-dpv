// Small helpers for the route chart, kept apart from the component so they can be tested on their own.

const wholeUsd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })

/** Axis ticks in whole dollars, in full: 0 → "$0", 1000 → "$1,000". */
export function formatUsdTick(value: number): string {
  return wholeUsd.format(value)
}

/** A generous width for one character of the 12px axis text, used to decide where a name must wrap. */
export const TICK_CHAR_WIDTH = 7

/**
 * A route name as lines under its columns. It always breaks at the first " - "
 * ("Route B" / "University Express"), and where a route gets little room (a phone) it also wraps
 * by whole words to at most `maxChars` per line ("Route B" / "University" / "Express"), so
 * neighbouring names never run into each other. A word is never broken.
 */
export function routeNameLines(name: string, maxChars = Infinity): string[] {
  const at = name.indexOf(' - ')
  const parts = at === -1 ? [name] : [name.slice(0, at), name.slice(at + 3)]
  return parts.flatMap((part) => wrapWords(part, maxChars))
}

function wrapWords(text: string, maxChars: number): string[] {
  const lines: string[] = []
  // Split on any run of spaces, so a doubled or trailing space never makes an empty line.
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const last = lines.at(-1)
    if (last !== undefined && `${last} ${word}`.length <= maxChars) lines[lines.length - 1] = `${last} ${word}`
    else lines.push(word)
  }
  return lines
}
