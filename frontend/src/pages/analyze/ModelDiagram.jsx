import { useEffect, useMemo, useRef, useState } from 'react'
import { apiFetch } from '../../api.js'

const BOX_W = 188
const BOX_H = 66
const GAP_X = 26
const GAP_Y = 64
const PAD = 18
const MAX_PER_ROW = 5

const clip = (s, n) => (!s ? '' : s.length > n ? `${s.slice(0, n - 1)}…` : s)

function countText(lo, hi, unknown) {
  if (unknown) return `${lo}–?`
  return lo === hi ? String(lo) : `${lo}–${hi}`
}

/**
 * Layers: a part that relies on others sits above the parts it relies on. Longest
 * path from the top, with cycles broken where they are found, so every arrow
 * points down except the few that close a cycle.
 */
function layout(actors, relies) {
  const types = actors.map((a) => a.type)
  const depth = {}
  const visiting = new Set()
  const visit = (t) => {
    if (depth[t] !== undefined) return depth[t]
    if (visiting.has(t)) return 0
    visiting.add(t)
    // Depth = 1 + deepest part that relies on this one.
    let d = 0
    for (const s of types) {
      if ((relies[s] || []).includes(t) && s !== t) d = Math.max(d, visit(s) + 1)
    }
    visiting.delete(t)
    depth[t] = d
    return d
  }
  types.forEach(visit)
  const layers = []
  types.forEach((t) => { (layers[depth[t]] ||= []).push(t) })
  // Long layers wrap onto extra rows, so a 24 part tender stays readable.
  const rows = []
  layers.filter(Boolean).forEach((layer) => {
    for (let i = 0; i < layer.length; i += MAX_PER_ROW) rows.push(layer.slice(i, i + MAX_PER_ROW))
  })
  const widest = Math.max(1, ...rows.map((r) => r.length))
  const width = PAD * 2 + widest * BOX_W + (widest - 1) * GAP_X
  const pos = {}
  rows.forEach((row, r) => {
    const rowW = row.length * BOX_W + (row.length - 1) * GAP_X
    const x0 = (width - rowW) / 2
    row.forEach((t, i) => { pos[t] = { x: x0 + i * (BOX_W + GAP_X), y: PAD + r * (BOX_H + GAP_Y), row: r } })
  })
  const height = PAD * 2 + rows.length * BOX_H + (rows.length - 1) * GAP_Y
  return { pos, width, height }
}

function edgePath(a, b) {
  const x1 = a.x + BOX_W / 2
  const x2 = b.x + BOX_W / 2
  if (b.y > a.y) {
    const y1 = a.y + BOX_H
    const y2 = b.y
    const my = (y1 + y2) / 2
    return `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2 - 2}`
  }
  // Same row or upwards (a cycle): loop out to the side.
  const y1 = a.y + BOX_H / 2
  const y2 = b.y + BOX_H / 2
  const side = b.x >= a.x ? 1 : -1
  const sx = side > 0 ? a.x + BOX_W : a.x
  const ex = side > 0 ? b.x : b.x + BOX_W
  return `M${sx},${y1} C${sx + 40 * side},${y1 - 50} ${ex - 40 * side},${y2 - 50} ${ex},${y2}`
}

function Stepper({ label, value, min, max, onChange }) {
  return (
    <label className="wi-step">
      <span>{label}</span>
      <input type="range" min={min} max={max} step="1" value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <b>{value}</b>
    </label>
  )
}

/**
 * The model as boxes and arrows, and a what-if panel: change a count and the
 * solver checks every set-up those numbers allow, in well under a second. Parts
 * that cannot do their job in some set-up turn red.
 */
export default function ModelDiagram({ job, model, selected, onSelect, onUseInStep2, staticMode = false }) {
  const { actors, relies } = model
  const { pos, width, height } = useMemo(() => layout(actors, relies), [actors, relies])
  const [whatIf, setWhatIf] = useState(false)
  const [counts, setCounts] = useState({})
  const [answer, setAnswer] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const seq = useRef(0)

  const base = useMemo(() => Object.fromEntries(actors.map((a) => [a.type, {
    lo: a.lo ?? 0, hi: Math.max(1, a.hi ?? 1),
  }])), [actors])
  const current = (t) => counts[t] || base[t]
  const variable = actors.filter((a) => a.hi_unknown || (a.hi ?? 1) !== (a.lo ?? 0) || (a.lo ?? 0) === 0)

  // Ask the solver after the reader stops moving a slider. Older answers are dropped.
  const countsKey = JSON.stringify(counts)
  useEffect(() => {
    if (!whatIf || !job?.id) return undefined
    const mine = ++seq.current
    setBusy(true)
    const t = window.setTimeout(async () => {
      try {
        const r = await apiFetch('/api/whatif', { method: 'POST', body: JSON.stringify({ id: job.id, counts }) })
        if (mine !== seq.current) return
        if (r.state === 'error') { setError((r.errors || []).join(' ')); setAnswer(null) } else { setError(''); setAnswer(r) }
      } catch (err) {
        if (mine === seq.current) setError(err.message)
      } finally {
        if (mine === seq.current) setBusy(false)
      }
    }, 150)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [countsKey, whatIf, job?.id])

  const brokenBy = Object.fromEntries((whatIf && answer?.broken ? answer.broken : []).map((b) => [b.actor, b]))
  const setCount = (t, key, v) => {
    const c = { ...current(t), [key]: v }
    if (key === 'lo' && c.hi < v) c.hi = Math.max(1, v)
    if (key === 'hi' && c.lo > v) c.lo = v
    setCounts((s) => ({ ...s, [t]: c }))
  }
  const changed = Object.keys(counts).filter((t) => counts[t].lo !== base[t].lo || counts[t].hi !== base[t].hi)

  return (
    <section className={`wsx-card wsx-pad diagram-card${whatIf ? ' wi-on' : ''}`}>
      <div className="wsx-cardhead diagram-head">
        <b>{whatIf ? 'What if the counts were different?' : 'How the parts depend on each other'}</b>
        <div className="diagram-tools">
          {!whatIf && <span className="diagram-legend"><i className="lg-arrow" /> relies on <i className="lg-miss" /> count not stated</span>}
          {staticMode
            ? <span className="pilot-only-tag" title="The what-if solver runs on the pilot server">What-if runs in the pilot</span>
            : (
              <button type="button" className={`btn btn-sm ${whatIf ? 'btn-secondary' : 'btn-primary'}`} onClick={() => { setWhatIf((v) => !v); setError('') }}>
                {whatIf ? 'Close what-if' : 'Try what-if'}
              </button>
            )}
        </div>
      </div>

      {whatIf && (
        <div className={`wi-status ${error ? 'err' : answer ? (answer.ok ? 'ok' : 'bad') : ''}`} role="status">
          {busy && <span className="spin tiny" />}
          {error ? error
            : answer ? (answer.ok
              ? `All ${answer.configurations?.toLocaleString()} set-ups work. Every part can do its job.`
              : `${answer.broken.length} part${answer.broken.length === 1 ? '' : 's'} can fail, in ${answer.configurations?.toLocaleString()} possible set-ups. Red boxes show where.`)
              : 'Checking…'}
        </div>
      )}
      {whatIf && answer && !answer.ok && !error && (
        <ul className="wi-broken">
          {answer.broken.map((b) => (
            <li key={b.actor}>
              <b>{b.label}</b> can fail. {b.reasons.length ? b.reasons.join(' ') : b.headlines[0]}
            </li>
          ))}
        </ul>
      )}

      <div className={`diagram-wrap${whatIf ? ' with-panel' : ''}`}>
        <div className="diagram-scroll">
          <svg className="diagram" viewBox={`0 0 ${width} ${height}`} role="img"
               style={{ width: '100%', maxWidth: width, minWidth: Math.min(width, 620), height: 'auto' }}
               aria-label={`Diagram of ${actors.length} parts and what they rely on`}>
            <defs>
              <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0,0 L10,5 L0,10 z" className="arr-head" />
              </marker>
            </defs>
            {actors.map((a) => (relies[a.type] || []).map((t) => (pos[a.type] && pos[t] ? (
              <path key={`${a.type}-${t}`} d={edgePath(pos[a.type], pos[t])}
                    className={`edge${selected && (selected === a.type || selected === t) ? ' hl' : ''}${brokenBy[a.type] ? ' broken' : ''}`}
                    markerEnd="url(#arr)" />
            ) : null)))}
            {actors.map((a) => {
              const p = pos[a.type]
              if (!p) return null
              const c = whatIf ? current(a.type) : { lo: a.lo ?? 0, hi: a.hi ?? 1 }
              const broken = brokenBy[a.type]
              const cls = ['node', a.hi_unknown && !whatIf ? 'missing' : '', broken ? 'broken' : '',
                selected === a.type ? 'sel' : '', whatIf && answer && !broken ? 'fine' : ''].filter(Boolean).join(' ')
              return (
                <g key={a.type} className={cls} transform={`translate(${p.x},${p.y})`} onClick={() => onSelect?.(a.type)}
                   tabIndex={0} role="button" aria-label={`${a.label || a.type}, ${countText(c.lo, c.hi, a.hi_unknown && !whatIf)}`}
                   onKeyDown={(e) => { if (e.key === 'Enter') onSelect?.(a.type) }}>
                  <title>{(a.label || a.type) + (broken ? `\n${broken.reasons[0] || broken.headlines[0]}` : '')}</title>
                  <rect width={BOX_W} height={BOX_H} rx="12" />
                  <text x="14" y="26" className="n-label">{clip(a.label || a.type, 24)}</text>
                  <text x="14" y="48" className="n-count">{countText(c.lo, c.hi, a.hi_unknown && !whatIf)}</text>
                  {broken && <text x={BOX_W - 14} y="48" className="n-flag" textAnchor="end">can fail</text>}
                </g>
              )
            })}
          </svg>
        </div>

        {whatIf && (
          <aside className="wi-panel">
            <p className="wi-hint">Move a count. The solver checks every set-up it allows.</p>
            <div className="wi-list">
              {variable.map((a) => {
                const c = current(a.type)
                return (
                  <div key={a.type} className={`wi-row${brokenBy[a.type] ? ' broken' : ''}`}>
                    <b title={a.label}>{clip(a.label || a.type, 34)}</b>
                    <Stepper label="Fewest" value={c.lo} min={0} max={Math.max(3, c.hi)} onChange={(v) => setCount(a.type, 'lo', v)} />
                    <Stepper label="Most" value={c.hi} min={1} max={Math.min(20, Math.max(6, c.hi + 2))} onChange={(v) => setCount(a.type, 'hi', v)} />
                    {brokenBy[a.type] && <p className="wi-why">{brokenBy[a.type].reasons[0] || brokenBy[a.type].headlines[0]}</p>}
                  </div>
                )
              })}
            </div>
            <div className="wi-actions">
              <button type="button" className="btn btn-ghost btn-sm" disabled={!changed.length} onClick={() => setCounts({})}>Reset</button>
              <button type="button" className="btn btn-primary btn-sm" disabled={!changed.length}
                      onClick={() => onUseInStep2?.(Object.fromEntries(changed.map((t) => [t, counts[t]])))}>
                Use these numbers in Step 2
              </button>
            </div>
          </aside>
        )}
      </div>
    </section>
  )
}
