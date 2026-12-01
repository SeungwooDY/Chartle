// Display formatting shared by the chart and the game.

export function formatPct(v: number, digits: number): string {
  return `${v > 0 ? '+' : ''}${v.toFixed(digits)}%`
}

export function formatDate(d: string): string {
  return new Date(d + 'T00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}
