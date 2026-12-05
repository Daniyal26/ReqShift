import { useMemo, useRef, useState } from 'react'
import { reanalyze } from '../api.js'
import { FindingsList, SeverityPill } from './analyze/Report.jsx'
import { fmt, plural, rangeWords } from './analyze/format.js'

// Same limits app.py enforces (MAX_INSTANCES, MAX_CONFIGURATIONS). Checked here as
// well, live, so the reader sees whether the proof can run before pressing anything.
const MAX_INSTANCES = 20
const MAX_CONFIGURATIONS = 20000

// Only a missing COUNT can be answered by typing a number. Capacity and timing gaps
// need a sentence in the document, so they are listed but get no inputs.
const answerable = (gap) => (gap.kind || 'cardinality') === 'cardinality'

const blank = (v) => v === undefined || v === null || String(v).trim() === ''

function compact(n) {
  if (n < 1e6) return fmt(n)
  const units = [[1e12, 'trillion'], [1e9, 'billion'], [1e6, 'million']]
  if (n >= 1e15) return 'more than a thousand trillion'
  const [div, word] = units.find(([d]) => n >= d)
  return `${(n / div).toFixed(n / div < 10 ? 1 : 0)} ${word}`
}

/**
 * Step 2 of the two-step flow. Step 1 lists the quantities the document never
 * states. Here the reader supplies them and /api/reanalyze re-proves the SAME model
 * with those bounds. No language model is called, so it answers in seconds.
 */
export default function Step2({ job, proof, onProved, onReset, seed }) {
  // Numbers carried over from the what-if diagram, as if the reader had typed them.
  const [draft, setDraft] = useState(() => (seed
    ? Object.fromEntries(Object.entries(seed).map(([t, v]) => [t, { lo: String(v.lo), hi: String(v.hi) }]))
    : {}))
  const [bad, setBad] = useState({})
  const [error, setError] = useState('')
  const [running, setRunning] = useState(false)
  const rowRefs = useRef({})

  const spec = job.spec
  const actors = useMemo(
    () => Object.fromEntries((spec?.actors || []).map((a) => [a.type, a])),
    [spec],
  )

  // One row per actor. The gap list can mention the same actor more than once.
  const askable = useMemo(() => {
    const seen = new Set()
    const rows = (job.gaps || []).filter((g) => {
      if (!answerable(g) || !actors[g.actor] || seen.has(g.actor) || g.from_other_reading) return false
      seen.add(g.actor)
      return true
    })
    // Parts the what-if changed that have no gap of their own still get a row.
    for (const t of Object.keys(seed || {})) {
      if (!seen.has(t) && actors[t]) {
        seen.add(t)
        rows.push({ actor: t, label: actors[t].label || t, severity: 'low', kind: 'cardinality', seeded: true })
      }
    }
    return rows
  }, [job.gaps, actors, seed])
  const askableTypes = useMemo(() => new Set(askable.map((g) => g.actor)), [askable])

  // The parsed value of every row the reader has touched, or an error for that row.
  const parsed = useMemo(() => {
    const out = {}
    for (const [type, v] of Object.entries(draft)) {
      if (blank(v.lo) && blank(v.hi)) continue
      const lo = blank(v.lo) ? 0 : Number(v.lo)
      const hi = blank(v.hi) ? lo : Number(v.hi)
      const label = actors[type]?.label || type
      let problem = ''
      if (!Number.isInteger(lo) || !Number.isInteger(hi) || lo < 0) problem = 'Counts must be whole numbers, zero or more.'
      else if (hi < lo) problem = `The most ${label} cannot be fewer than the fewest.`
      else if (hi > MAX_INSTANCES) problem = `${label} at ${hi} is more than the solver can check one by one. Give the range you actually care about.`
      // GoalShift encodes "at least one" but not "at least two" (engine.py refuses a
      // lower bound above 1). z3 counts, so it takes any number.
      else if (lo > 1 && (job.engine || 'sat') !== 'smt') problem = `The fewest can only be 0 or 1 in this check. Enter 1 if at least one ${label} is always present. The most can be up to ${MAX_INSTANCES}.`
      out[type] = { lo, hi, problem }
    }
    return out
  }, [draft, actors, job.engine])

  const space = useMemo(() => {
    let n = 1
    for (const a of spec?.actors || []) {
      const v = parsed[a.type] && !parsed[a.type].problem ? parsed[a.type] : a
      n *= Math.max(0, (v.hi ?? 0) - (v.lo ?? 0)) + 1
    }
    return n
  }, [spec, parsed])

  // The smallest the space can get if the reader pins every row to one exact number.
  // Parts the document already bounds keep their ranges, and no one can change those
  // here, so this is the honest test of whether step 2 can ever run on this model.
  const floor = useMemo(() => {
    let n = 1
    for (const a of spec?.actors || []) {
      if (askableTypes.has(a.type)) continue
      n *= Math.max(0, (a.hi ?? 0) - (a.lo ?? 0)) + 1
    }
    return n
  }, [spec, askableTypes])

  const otherGaps = (job.gaps || []).filter((g) => !answerable(g))
  if (!spec || !askable.length) return null

  const filledTypes = Object.keys(parsed).filter((t) => !parsed[t].problem)
  const hasProblem = Object.values(parsed).some((v) => v.problem)
  const tooLarge = floor > MAX_CONFIGURATIONS
  const ready = (filledTypes.length > 0 || hasProblem) && space <= MAX_CONFIGURATIONS

  const setField = (type, key, value) => {
    setDraft((d) => ({ ...d, [type]: { ...(d[type] || {}), [key]: value } }))
    setBad((b) => ({ ...b, [type]: false }))
    setError('')
  }

  const focusRow = (type) => {
    const el = rowRefs.current[type]
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    el.querySelector('input')?.focus({ preventScroll: true })
  }

  const submit = async () => {
    const wrong = Object.entries(parsed).filter(([, v]) => v.problem)
    if (wrong.length) {
      setBad(Object.fromEntries(wrong.map(([t]) => [t, true])))
      setError(wrong[0][1].problem)
      focusRow(wrong[0][0])
      return
    }
    if (space > MAX_CONFIGURATIONS) {
      setError(`Those numbers allow ${compact(space)} set-ups, more than the ${fmt(MAX_CONFIGURATIONS)} the solver can check. Narrow some ranges, ideally to one exact number.`)
      return
    }

    // Always start from the document's own model, so answering twice does not
    // stack one set of answers on top of another.
    const next = JSON.parse(JSON.stringify(spec))
    const clean = {}
    next.actors.forEach((a) => {
      const v = parsed[a.type]
      if (!v) return
      clean[a.type] = { lo: v.lo, hi: v.hi }
      a.lo = v.lo
      a.hi = v.hi
      // Stated now, by the person who knows. This also lifts the "unconfirmed"
      // mark from findings that rested on the missing number.
      a.hi_stated = true
      a.hi_supplied = true
      a.lo_stated = true
      a.lo_supplied = true
      delete a.hi_unknown
    })

    setRunning(true)
    setError('')
    try {
      const r = await reanalyze({
        spec: next,
        trace: job.trace || {},
        engine: job.engine || 'sat',
        supplied: clean,
      })
      if (r.state === 'error') {
        setError((r.errors || ['That did not work.']).join(' '))
        return
      }
      onProved({ ...r, spec: next, supplied: clean })
      window.setTimeout(() => document.getElementById('proof-result')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80)
    } catch (err) {
      setError(err.message)
    } finally {
      setRunning(false)
    }
  }

  return (
    <section className="step2 card-flat" id="step2">
      <div className="step2-head">
        <span className="step-badge">Step 2</span>
        <div>
          <h2>Fill in what the document leaves out</h2>
          <p>
            Give the fewest and most of each part the system can have at once. The solver then checks every
            possible set-up with your numbers. Nothing is sent to the AI, and it usually takes seconds.
          </p>
        </div>
      </div>

      {tooLarge ? (
        <div className="step2-unavailable">
          <b>Not available for this document.</b> It describes {plural((spec.actors || []).length, 'part')}, and
          even with every missing count filled in, the parts the document already bounds still allow
          {' '}{compact(floor)} set-ups. The solver checks at most {fmt(MAX_CONFIGURATIONS)}. The gap report above
          is the result for this document. Step 2 is for smaller systems, or for a section of a larger one.
        </div>
      ) : (
        <>
          <ul className="step2-list">
            {askable.map((g) => {
              const a = actors[g.actor]
              const v = draft[g.actor] || {}
              const p = parsed[g.actor]
              return (
                <li
                  key={g.actor}
                  ref={(el) => { rowRefs.current[g.actor] = el }}
                  className={`step2-row${bad[g.actor] || p?.problem ? ' bad' : ''}${p && !p.problem ? ' set' : ''}`}
                >
                  <div className="step2-text">
                    <div className="step2-title">
                      {g.seeded ? <span className="kind-tag">From what-if</span> : <SeverityPill severity={g.severity} />}
                      <strong>{g.label || g.actor}</strong>
                    </div>
                    <small>
                      Currently assumed: <b>{rangeWords(a.lo, a.hi)}</b>
                      {a.hi_unknown ? ', because the document gives no number.' : '.'}
                    </small>
                  </div>
                  <label className="step2-num">
                    <span>Fewest</span>
                    <input
                      className="input"
                      type="number"
                      min="0"
                      step="1"
                      inputMode="numeric"
                      placeholder={String(a.lo ?? 0)}
                      value={v.lo ?? ''}
                      aria-label={`Fewest number of ${g.label || g.actor}`}
                      onChange={(e) => setField(g.actor, 'lo', e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter' && ready && !running) submit() }}
                    />
                  </label>
                  <label className="step2-num">
                    <span>Most</span>
                    <input
                      className="input"
                      type="number"
                      min="0"
                      step="1"
                      inputMode="numeric"
                      placeholder={a.hi_unknown ? 'unknown' : String(a.hi ?? 1)}
                      value={v.hi ?? ''}
                      aria-label={`Most number of ${g.label || g.actor}`}
                      onChange={(e) => setField(g.actor, 'hi', e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter' && ready && !running) submit() }}
                    />
                  </label>
                  {(bad[g.actor] || p?.problem) && p?.problem && <p className="row-error">{p.problem}</p>}
                </li>
              )
            })}
          </ul>

          {otherGaps.length > 0 && (
            <details className="step2-other">
              <summary>
                {plural(otherGaps.length, 'more gap')} cannot be answered with a count here
              </summary>
              <p className="muted">These need a sentence in the document, such as a capacity or a time limit.</p>
              <ul>
                {otherGaps.map((g, i) => (
                  <li key={`${g.actor}-${g.kind}-${i}`}>
                    <strong>{g.label || g.actor}.</strong> {g.to_decide}
                  </li>
                ))}
              </ul>
            </details>
          )}

          {error && <div className="alert alert-bad show" role="alert">{error}</div>}

          <div className="step2-foot">
            <div className={`space-meter ${hasProblem ? 'over' : filledTypes.length === 0 ? 'idle' : space <= MAX_CONFIGURATIONS ? 'ok' : 'over'}`}>
              {hasProblem
                ? 'Fix the row marked in red first.'
                : filledTypes.length === 0
                ? 'Fill in at least one row. Rows left blank stay open gaps.'
                : space <= MAX_CONFIGURATIONS
                  ? `${plural(filledTypes.length, 'row')} filled. The solver will check ${plural(space, 'set-up')}.`
                  : `These numbers allow ${compact(space)} set-ups. The limit is ${fmt(MAX_CONFIGURATIONS)}, so narrow some ranges.`}
            </div>
            <button className="btn btn-primary" type="button" disabled={!ready || running} onClick={submit}>
              {running ? <><span className="spin light" /> Checking…</> : 'Check with my numbers'}
            </button>
          </div>
        </>
      )}

      {proof && (
        <div className="proof-result" id="proof-result">
          <div className="proof-head">
            <div>
              <span className="eyebrow-sm">Result with your numbers</span>
              <p className="muted">
                {Object.entries(proof.supplied).map(([t, v]) => `${actors[t]?.label || t}: ${rangeWords(v.lo, v.hi)}`).join(' · ')}
              </p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={onReset}>Clear my numbers</button>
          </div>
          <FindingsList findings={proof.findings} summary={proof.summary} />
          <p className="muted">The downloads now include this result.</p>
        </div>
      )}
    </section>
  )
}
