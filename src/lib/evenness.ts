/** How even a run of notes was, from the gaps between them (ms): 100 = every note exactly the same distance apart. */
export function evennessScore(gaps: number[]) {
  if (gaps.length < 2) return 100
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length
  const sd = Math.sqrt(gaps.reduce((a, g) => a + (g - mean) ** 2, 0) / gaps.length)
  return Math.max(0, Math.round((1 - sd / mean) * 100))
}
