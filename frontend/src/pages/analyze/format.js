export const SEVERITIES = ['critical', 'high', 'medium', 'low']

export const SEVERITY_LABEL = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
}

export const KIND_LABEL = {
  cardinality: 'Count',
  capacity: 'Capacity',
  demand: 'Demand',
  timing: 'Timing',
  duration: 'Timing',
  deadline: 'Timing',
}

export const fmt = (n) => (typeof n === 'number' ? n.toLocaleString('en-US') : n)

export const plural = (n, one, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`

// "1..1" means nothing to a customer. Say the range in words.
export function rangeWords(lo, hi) {
  const a = lo ?? 0
  const b = hi ?? a
  if (a === b) return `exactly ${a}`
  if (a === 0) return `between none and ${b}`
  return `between ${a} and ${b}`
}

// Measured on real runs of the gap report: 349 words took 2 minutes, 1,841 about 3,
// and the 83 page OPTCL tender (25,672 words) 14. A straight line through those,
// shown as a range because extraction time varies from run to run.
export function estimateMinutes(words, gapsOnly = true) {
  const mid = 2 + (words || 0) * 0.00047 + (gapsOnly ? 0 : 1.5)
  const lo = Math.max(1, Math.round(mid * 0.8))
  const hi = Math.max(lo + 1, Math.round(mid * 1.35))
  return [lo, hi]
}

export function elapsed(seconds) {
  const m = Math.floor(seconds / 60)
  const s = String(seconds % 60).padStart(2, '0')
  return `${m}:${s}`
}

export function prettyDate(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10)
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
}

// An example's file name reads like code. Its title should not.
export function exampleTitle(name) {
  return String(name || '')
    .replace(/\.txt$/i, '')
    .replace(/casestudy/i, 'case study')
    .replace(/_/g, ' ')
    .replace(/^\w/, (c) => c.toUpperCase())
}
