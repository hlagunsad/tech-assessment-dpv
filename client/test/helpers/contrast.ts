// Text-contrast maths for the token test: OKLCH (the format the CSS uses) → sRGB → WCAG contrast ratio.
// Formulas: OKLab by Björn Ottosson; relative luminance and contrast ratio from WCAG 2.2.

/** Reads every `--name: oklch(L C H)` declaration from a CSS file's text. */
export function readOklchTokens(css: string): Map<string, [number, number, number]> {
  const tokens = new Map<string, [number, number, number]>()
  const pattern = /--([\w-]+):\s*oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)\s*\)/g
  for (const match of css.matchAll(pattern)) {
    tokens.set(match[1]!, [Number(match[2]), Number(match[3]), Number(match[4])])
  }
  return tokens
}

/** OKLCH → linear-light sRGB, each channel clamped to 0..1 (out-of-gamut colours are clipped, as a browser does). */
function oklchToLinearSrgb([l, c, hDegrees]: [number, number, number]): [number, number, number] {
  const h = (hDegrees * Math.PI) / 180
  const a = c * Math.cos(h)
  const b = c * Math.sin(h)

  const lp = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const mp = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const sp = (l - 0.0894841775 * a - 1.291485548 * b) ** 3

  const clamp = (x: number) => Math.min(1, Math.max(0, x))
  return [
    clamp(4.0767416621 * lp - 3.3077115913 * mp + 0.2309699292 * sp),
    clamp(-1.2684380046 * lp + 2.6097574011 * mp - 0.3413193965 * sp),
    clamp(-0.0041960863 * lp - 0.7034186147 * mp + 1.707614701 * sp),
  ]
}

function relativeLuminance(oklch: [number, number, number]): number {
  const [r, g, b] = oklchToLinearSrgb(oklch)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** WCAG contrast ratio between two colours, from 1 (same) to 21 (black on white). */
export function contrastRatio(a: [number, number, number], b: [number, number, number]): number {
  const [light, dark] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x) as [number, number]
  return (light + 0.05) / (dark + 0.05)
}
