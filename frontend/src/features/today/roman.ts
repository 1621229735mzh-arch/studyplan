const ROMAN_TABLE: ReadonlyArray<readonly [number, string]> = [
  [1000, 'M'],
  [900, 'CM'],
  [500, 'D'],
  [400, 'CD'],
  [100, 'C'],
  [90, 'XC'],
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I']
]

/**
 * 将任务计数转换为古典罗马数字（0 保持 '0'，1–3999 转为标准罗马铭文 I–MMMCMXCIX）。
 */
export function toRomanNumeral(value: number): string {
  const n = Math.trunc(value)
  if (!Number.isFinite(n) || n <= 0) return '0'
  if (n >= 4000) return String(n)
  let rest = n
  let out = ''
  for (const [unit, symbol] of ROMAN_TABLE) {
    while (rest >= unit) {
      out += symbol
      rest -= unit
    }
  }
  return out
}
