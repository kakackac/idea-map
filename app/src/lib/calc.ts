/**
 * Evaluates a plain arithmetic line (+ - * / ^ % and parentheses).
 * Returns null when the line is not a calculation or has no finite answer.
 */
export function calc(src: string): number | null {
  const s = src.replace(/[×xX]/g, '*').replace(/÷/g, '/').replace(/,/g, '').replace(/\s+/g, '')
  if (!s || !/^[\d.+\-*/^%()]+$/.test(s) || !/[+\-*/^%]/.test(s.slice(1))) return null
  let p = 0
  const fail = (): never => {
    throw new Error('parse')
  }
  const pct = (v: number) => {
    while (s[p] === '%') {
      p++
      v = v / 100
    }
    return v
  }
  const atom = (): number => {
    if (s[p] === '(') {
      p++
      const v = add()
      if (s[p] !== ')') fail()
      p++
      return pct(v)
    }
    if (s[p] === '-') {
      p++
      return -atom()
    }
    const m = /^\d*\.?\d+/.exec(s.slice(p))
    if (!m) return fail()
    p += m[0].length
    return pct(parseFloat(m[0]))
  }
  const pow = (): number => {
    const b = atom()
    if (s[p] === '^') {
      p++
      return Math.pow(b, pow())
    }
    return b
  }
  const mul = (): number => {
    let v = pow()
    while (s[p] === '*' || s[p] === '/') {
      const o = s[p++]
      const r = pow()
      v = o === '*' ? v * r : v / r
    }
    return v
  }
  function add(): number {
    let v = mul()
    while (s[p] === '+' || s[p] === '-') {
      const o = s[p++]
      const r = mul()
      v = o === '+' ? v + r : v - r
    }
    return v
  }
  try {
    const v = add()
    return p === s.length && Number.isFinite(v) ? v : null
  } catch {
    return null
  }
}
