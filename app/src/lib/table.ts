export function parseNum(s: unknown): number | null {
  const t = String(s == null ? '' : s).replace(/[,\s원%]/g, '')
  return /^-?\d*\.?\d+$/.test(t) ? parseFloat(t) : null
}

export function formatNum(n: number): string {
  return n.toLocaleString('ko-KR', { maximumFractionDigits: 4 })
}

/** The footer row: a column is summed only when every filled cell in it is a number. */
export function sumRow(cells: string[][]): string[] {
  const rows = cells.slice(1)
  return (cells[0] ?? []).map((_, c) => {
    const v = rows.map((r) => parseNum(r[c])).filter((x): x is number => x !== null)
    const filled = rows.filter((r) => String(r[c] ?? '').trim()).length
    if (v.length && v.length === filled) return formatNum(v.reduce((a, x) => a + x, 0))
    return c === 0 ? '합계' : ''
  })
}
