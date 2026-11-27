/**
 * Keeps a string dropdown option list safely backed by a table while preserving
 * any historical / currently selected value and optional seed values.
 */
export function mergeStringOptions(
  liveValues: string[],
  fallbackValues: string[] = [],
  currentValue?: string
): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  const push = (val: string | undefined) => {
    const clean = String(val || '').trim()
    if (!clean || seen.has(clean.toLowerCase())) return
    seen.add(clean.toLowerCase())
    result.push(clean)
  }
  for (const v of liveValues) push(v)
  for (const v of fallbackValues) push(v)
  if (currentValue) push(currentValue)
  return result
}
