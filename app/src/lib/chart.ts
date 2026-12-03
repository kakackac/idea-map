import { parseNum } from './table'

export function chartRows(rows: [string, string][] | undefined): [string, number][] {
  return (rows ?? [])
    .map((r): [string, number | null] => [String(r[0] ?? '').trim(), parseNum(r[1])])
    .filter((r): r is [string, number] => r[1] !== null)
}
