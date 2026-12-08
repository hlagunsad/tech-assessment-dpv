// How numbers are shown on screen. Money arrives from the API as exact text ("1140.75") and is
// formatted from that text: Intl.NumberFormat reads a decimal string exactly (ES2023), so no amount
// ever passes through a floating-point number on its way to the screen.

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

/** "1140.75" → "$1,140.75"; "0" → "$0.00". */
export function formatUsd(amount: string): string {
  return usd.format(amount as Intl.StringNumericLiteral)
}

/** 1 → "1 trip"; 15 → "15 trips". */
export function tripCount(count: number): string {
  return `${count} ${count === 1 ? 'trip' : 'trips'}`
}
