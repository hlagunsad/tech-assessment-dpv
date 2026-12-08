// @vitest-environment node
// Reads CSS and source files from disk; it needs no DOM, and under jsdom import.meta.url is not a file: URL.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { contrastRatio, readOklchTokens } from './helpers/contrast'

const srcDir = fileURLToPath(new URL('../src', import.meta.url))
const tokensFile = join(srcDir, 'styles', 'tokens.css')
const tokens = readOklchTokens(readFileSync(tokensFile, 'utf8'))

function token(name: string): [number, number, number] {
  const value = tokens.get(name)
  if (!value) throw new Error(`tokens.css has no --${name} in oklch()`)
  return value
}

describe('tokens.css: the colours are set once', () => {
  it('has a colour and a text colour for every trip status', () => {
    for (const status of ['scheduled', 'completed', 'cancelled']) {
      expect(tokens.has(`status-${status}`), `--status-${status}`).toBe(true)
      expect(tokens.has(`status-${status}-foreground`), `--status-${status}-foreground`).toBe(true)
    }
  })

  it('has the two chart colours the dashboard uses (revenue, operating cost)', () => {
    expect(tokens.has('chart-1')).toBe(true)
    expect(tokens.has('chart-2')).toBe(true)
  })

  it('keeps raw colour values out of every other source file', () => {
    const rawColour = /#[0-9a-f]{3,8}\b|\boklch\(|\brgba?\(|\bhsla?\(/i
    const offenders: string[] = []

    const walk = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name)
        if (statSync(path).isDirectory()) walk(path)
        else if (path !== tokensFile && /\.(tsx?|css)$/.test(name) && rawColour.test(readFileSync(path, 'utf8'))) {
          offenders.push(relative(srcDir, path))
        }
      }
    }
    walk(srcDir)

    expect(offenders).toEqual([])
  })
})

describe('contrast helper (checked against known values first)', () => {
  it('gives 21:1 for black on white and 1:1 for white on white', () => {
    expect(contrastRatio([0, 0, 0], [1, 0, 0])).toBeCloseTo(21, 1)
    expect(contrastRatio([1, 0, 0], [1, 0, 0])).toBeCloseTo(1, 5)
  })

  it('gives 4.74:1 for neutral grey #737373 (oklch 0.556 0 0) on white', () => {
    expect(contrastRatio([0.556, 0, 0], [1, 0, 0])).toBeCloseTo(4.74, 1)
  })
})

describe('tokens.css: text is readable (WCAG AA, 4.5:1)', () => {
  // [text colour, background it sits on]
  const pairs: Array<[string, string]> = [
    ['foreground', 'background'],
    ['muted-foreground', 'background'],
    ['muted-foreground', 'muted'],
    ['primary-foreground', 'primary'],
    ['primary', 'background'],
    ['destructive', 'background'],
    ['success', 'background'],
    ['status-scheduled-foreground', 'status-scheduled'],
    ['status-completed-foreground', 'status-completed'],
    ['status-cancelled-foreground', 'status-cancelled'],
  ]

  it.each(pairs)('--%s on --%s', (text, background) => {
    expect(contrastRatio(token(text), token(background))).toBeGreaterThanOrEqual(4.5)
  })
})

describe('tokens.css: chart bars stand out from what they sit on (WCAG non-text, 3:1)', () => {
  const pairs: Array<[string, string]> = [
    ['chart-1', 'background'],
    ['chart-1', 'card'],
    ['chart-2', 'background'],
    ['chart-2', 'card'],
  ]

  it.each(pairs)('--%s on --%s', (mark, surface) => {
    expect(contrastRatio(token(mark), token(surface))).toBeGreaterThanOrEqual(3)
  })
})
