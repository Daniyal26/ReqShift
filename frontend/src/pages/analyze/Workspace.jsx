import { useEffect, useMemo, useRef, useState } from 'react'
import Step2 from '../Step2.jsx'
import Clarifications from './Clarifications.jsx'
import Compare from './Compare.jsx'
import ModelDiagram from './ModelDiagram.jsx'
import { ConfidenceBadge, FindingsList, GapReport, SeverityPill } from './Report.jsx'
import { useReview } from './review.js'
import { KIND_LABEL, SEVERITIES, fmt, plural, prettyDate } from './format.js'

// Same limit app.py enforces. Used for the "set-ups" meter on the overview.
const MAX_CONFIGURATIONS = 20000

const NAV = [
  { id: 'overview', label: 'Overview', icon: 'home' },
  { id: 'gaps', label: 'Gaps', icon: 'list' },
  { id: 'letter', label: 'Clarifications', icon: 'mail' },
  { id: 'model', label: 'Model', icon: 'grid' },
  { id: 'solver', label: 'Solver', icon: 'check' },
  { id: 'compare', label: 'Compare revisions', icon: 'swap' },
]

const TITLES = { overview: 'Overview', gaps: 'Gaps', letter: 'Clarifications', model: 'Model', solver: 'Solver', compare: 'Compare revisions' }

function Icon({ name }) {
  const p = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
      {name === 'home' && <path {...p} d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z" />}
      {name === 'list' && <path {...p} d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01" />}
      {name === 'grid' && <path {...p} d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />}
      {name === 'check' && <path {...p} d="M12 3 4 7v5c0 4.5 3.4 8.3 8 9 4.6-.7 8-4.5 8-9V7zM8.5 12l2.5 2.5 4.5-5" />}
      {name === 'plus' && <path {...p} d="M12 5v14M5 12h14" />}
      {name === 'mail' && <path {...p} d="M4 6h16v12H4zM4 7l8 6 8-6" />}
      {name === 'swap' && <path {...p} d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7" />}
      {name === 'file' && <path {...p} d="M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM14 3v5h5" />}
    </svg>
  )
}

const sevRank = (s) => { const i = SEVERITIES.indexOf(s); return i < 0 ? 9 : i }
const clip = (s, n) => (!s ? '' : s.length > n ? `${s.slice(0, n - 1)}…` : s)

function countWords(a) {
  const lo = a.lo ?? 0
  if (a.hi_unknown) return `${lo}–?`
  const hi = a.hi ?? lo
  return lo === hi ? String(lo) : `${lo}–${hi}`
}

function countStatus(a) {
  if (a.hi_unknown) return ['missing', 'Not stated']
  if (a.hi_supplied || a.lo_supplied) return ['supplied', 'You supplied']
  if (a.hi_stated && a.lo_stated !== false) return ['stated', 'Stated']
  return ['assumed', 'Assumed']
}

function ExportMenu({ onDownload, busy, annotated }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  const trigger = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    const escape = (e) => {
      if (e.key !== 'Escape') return
      setOpen(false)
      trigger.current?.focus({ preventScroll: true })
    }
    document.addEventListener('keydown', escape)
    document.addEventListener('pointerdown', close)
    document.addEventListener('focusin', close)
    return () => {
      document.removeEventListener('keydown', escape)
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('focusin', close)
    }
  }, [open])
  const pick = (f) => { setOpen(false); onDownload(f) }
  return (
    <div className="wsx-export" ref={ref}>
      <button type="button" className="wsx-export-main" disabled={!!busy} onClick={() => pick('pdf')}>
        {busy ? <span className="spin light" /> : null} Export gap report
      </button>
      <button
        ref={trigger}
        type="button"
        className="wsx-export-more"
        aria-label="Other formats"
        aria-haspopup="menu"
        aria-expanded={open}
        disabled={!!busy}
        onClick={() => setOpen((o) => !o)}
      >
        <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
      </button>
      {open && (
        <div className="wsx-menu" role="menu">
          <button type="button" role="menuitem" onClick={() => pick('pdf')}><b>PDF</b><span>To read and share</span></button>
          <button type="button" role="menuitem" onClick={() => pick('docx')}><b>Word</b><span>To edit and comment</span></button>
          <button type="button" role="menuitem" onClick={() => pick('md')}><b>Markdown</b><span>For tickets and wikis</span></button>
          {annotated && (
            <button type="button" role="menuitem" onClick={() => pick('annotated-pdf')}><b>Annotated PDF</b><span>Your document with every gap highlighted</span></button>
          )}
          <button type="button" role="menuitem" onClick={() => pick('letter-docx')}><b>Clarification letter</b><span>Word, ready to send</span></button>
        </div>
      )}
    </div>
  )
}

function Stat({ label, value, sub, tone, meter }) {
  return (
    <div className="wsx-stat">
      <small>{label}</small>
      <b>{value}</b>
      {meter !== undefined ? (
        <>
          <span className={`wsx-meter${meter > 1 ? ' over' : ''}`}><i style={{ width: `${Math.max(3, Math.min(1, meter) * 100)}%` }} /></span>
          {sub && <span className="wsx-stat-sub">{sub}</span>}
        </>
      ) : (
        <span className={`wsx-stat-sub${tone ? ` ${tone}` : ''}`}>{sub}</span>
      )}
    </div>
  )
}

function Overview({ job, proof, model, go, openGap, review }) {
  // Gaps only one of several readings found stay out of the headline numbers.
  const gaps = (job.gaps || []).filter((g) => g.confidence !== 'possible')
  const possible = (job.gaps || []).length - gaps.length
  const confirmed = gaps.filter((g) => g.confidence === 'confirmed').length
  const readings = (job.gaps || [])[0]?.readings || 1
  const actors = model.actors
  const counts = Object.fromEntries(SEVERITIES.map((s) => [s, gaps.filter((g) => g.severity === s).length]))
  const urgent = counts.critical + counts.high
  const quoted = gaps.filter((g) => g.quote).length
  const paged = gaps.filter((g) => g.page).length
  const missing = actors.filter((a) => a.hi_unknown).length

  const fixed = review.check?.after ? { findings: review.check.after.findings, summary: review.check.after.summary } : null
  const result = proof || fixed || (job.state === 'done' ? { findings: job.findings || [], summary: job.summary || {} } : null)
  const checked = result?.summary?.configurations
  const space = actors.reduce((n, a) => n * (Math.max(0, (a.hi ?? 0) - (a.lo ?? 0)) + 1), 1)

  const top = gaps
    .map((g, i) => [g, i])
    .sort((a, b) => sevRank(a[0].severity) - sevRank(b[0].severity) || a[1] - b[1])
    .slice(0, 6)

  const shownActors = [...actors].sort((a, b) => (b.hi_unknown ? 1 : 0) - (a.hi_unknown ? 1 : 0)).slice(0, 7)
  const askable = new Set(gaps.filter((g) => (g.kind || 'cardinality') === 'cardinality').map((g) => g.actor)).size

  const proved = result?.summary?.proved ?? (result?.findings || []).filter((f) => f.tag === 'proved').length
  const unconfirmed = result?.summary?.unconfirmed ?? (result?.findings || []).filter((f) => f.tag === 'unconfirmed').length

  const headline = gaps.length === 0
    ? 'Every count the design needs is stated.'
    : urgent
      ? `${plural(gaps.length, 'gap')} found. ${fmt(urgent)} need a decision before design.`
      : `${plural(gaps.length, 'gap')} found. None of them is critical.`

  return (
    <>
      <div className="wsx-heading">
        <small>Requirement review</small>
        <h2>{headline}</h2>
      </div>

      <div className="wsx-stats">
        <Stat
          label="Gaps found"
          value={fmt(gaps.length)}
          sub={readings > 1
            ? `${confirmed} confirmed by all ${readings} readings`
            : urgent ? [counts.critical && `${counts.critical} critical`, counts.high && `${counts.high} high`].filter(Boolean).join(' · ') : 'None critical or high'}
          tone={readings > 1 ? '' : urgent ? 'bad' : 'good'}
        />
        <Stat
          label="Quotes linked"
          value={fmt(quoted)}
          sub={paged ? `${fmt(paged)} with a page number` : 'Each gap traced to a sentence'}
        />
        <Stat
          label="Parts in model"
          value={fmt(actors.length)}
          sub={missing ? `${plural(missing, 'count')} not stated` : 'Every count stated'}
          tone={missing ? 'warn' : 'good'}
        />
        {checked ? (
          <Stat label="Set-ups checked" value={fmt(checked)} meter={1} sub="Every one, by the solver" />
        ) : (
          <Stat
            label="Set-ups possible"
            value={space > 1e9 ? 'Over a billion' : fmt(space)}
            meter={space / MAX_CONFIGURATIONS}
            sub={space <= MAX_CONFIGURATIONS ? 'Within what the solver checks' : `Over the ${fmt(MAX_CONFIGURATIONS)} limit`}
          />
        )}
      </div>

      <div className="wsx-lower">
        <section className="wsx-card">
          <div className="wsx-cardhead"><b>Gaps with evidence</b><span>Source linked</span></div>
          {top.length === 0 && <p className="wsx-empty">No missing counts. Every number this analysis needs is in the document.</p>}
          {top.map(([g, i]) => (
            <button key={i} type="button" className="wsx-row" onClick={() => openGap(g.actor)}>
              <span className={`wsx-dot d-${g.severity}`} />
              <span className="wsx-row-main">
                <b>{g.label || g.actor}</b>
                <small>
                  {g.page ? `p. ${g.page} · ` : ''}{KIND_LABEL[g.kind || 'cardinality'] || 'Count'} · {g.quote ? `“${clip(g.quote, 90)}”` : clip(g.to_decide || g.question, 90)}
                </small>
              </span>
              <span className="wsx-row-tags"><ConfidenceBadge gap={g} /><SeverityPill severity={g.severity} /></span>
            </button>
          ))}
          {(gaps.length > top.length || possible > 0) && (
            <button type="button" className="wsx-more" onClick={() => go('gaps')}>
              See all {plural(gaps.length, 'gap')}{possible ? `, and ${possible} only one reading found` : ''} <span aria-hidden="true">→</span>
            </button>
          )}
        </section>

        <div className="wsx-side-col">
          {gaps.length > 0 && (
            <section className="wsx-card wsx-letter-card">
              <div className="wsx-cardhead"><b>Clarification letter</b><span>Ready to send</span></div>
              <p className="wsx-letter-n">
                <b>{review.questions.filter((q) => q.include).length}</b> questions to the customer, with section and page.
              </p>
              {(() => {
                const fixable = review.allFixes.filter((f) => !f.id.startsWith('finding-'))
                const done = fixable.filter((f) => f.status === 'accepted').length
                return (
                  <div className="wsx-fixes">
                    <span>{done} of {fixable.length} gaps fixed</span>
                    <span className="wsx-meter"><i style={{ width: `${Math.max(3, fixable.length ? (done / fixable.length) * 100 : 0)}%` }} /></span>
                  </div>
                )
              })()}
              <button type="button" className="wsx-more" onClick={() => go('letter')}>
                Review the questions <span aria-hidden="true">→</span>
              </button>
            </section>
          )}
          <section className="wsx-card">
            <div className="wsx-cardhead"><b>Model</b><span>{plural(actors.length, 'part')} · {plural(model.links, 'link')}</span></div>
            {shownActors.map((a) => (
              <div key={a.type} className={`wsx-field${a.hi_unknown ? ' missing' : ''}`}>
                <span title={a.label || a.type}>{clip(a.label || a.type, 38)}</span>
                <b>{countWords(a)}</b>
              </div>
            ))}
            <button type="button" className="wsx-more" onClick={() => go('model')}>
              Open the model <span aria-hidden="true">→</span>
            </button>
          </section>

          <section className="wsx-card">
            <div className="wsx-cardhead"><b>Solver</b><span>{job.engine === 'smt' ? 'z3 SMT' : 'GoalShift SAT'}</span></div>
            {result ? (
              <>
                <div className="wsx-chips">
                  {result.summary?.problems === 0 || (proved === 0 && unconfirmed === 0)
                    ? <span className="chip ok">No problems</span>
                    : <>
                        {proved > 0 && <span className="chip bad">{plural(proved, 'problem')} proved</span>}
                        {unconfirmed > 0 && <span className="chip warn">{fmt(unconfirmed)} unconfirmed</span>}
                      </>}
                  {checked ? <span className="chip">{plural(checked, 'set-up')}</span> : null}
                </div>
                <p className="wsx-note">{proof ? 'With the numbers you supplied.' : fixed ? 'With your accepted fixes.' : 'On the system as the document specifies it.'}</p>
              </>
            ) : (
              <>
                <div className="wsx-chips">
                  <span className="chip">Not run yet</span>
                  {askable > 0 && <span className="chip warn">{plural(askable, 'count')} to fill in</span>}
                </div>
                <p className="wsx-note">Fill in the missing counts and the solver checks every set-up they allow.</p>
              </>
            )}
            <button type="button" className="wsx-more" onClick={() => go('solver')}>
              {result ? 'See the findings' : 'Fill in the numbers'} <span aria-hidden="true">→</span>
            </button>
          </section>
        </div>
      </div>
    </>
  )
}

function ModelView({ job, model, onUseInStep2, staticMode }) {
  const sources = job.trace?.actors || {}
  const [selected, setSelected] = useState(null)
  const pick = (t) => {
    setSelected((s) => (s === t ? null : t))
    window.setTimeout(() => document.getElementById(`part-${t}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 30)
  }
  return (
    <>
      <div className="wsx-heading">
        <small>The model</small>
        <h2>{plural(model.actors.length, 'part')} the system is built from.</h2>
        <p className="wsx-lede">
          Drafted from the document, then checked. Each count shows whether the document states it. A count that is not
          stated is a gap, and the solver assumes the widest range the text allows.
        </p>
      </div>
      {model.actors.length > 0 && (
        <ModelDiagram job={job} model={model} selected={selected} onSelect={pick} onUseInStep2={onUseInStep2} staticMode={staticMode} />
      )}
      <div className="wsx-table-wrap">
        <table className="wsx-table">
          <thead>
            <tr><th>Part</th><th>How many</th><th>In the document</th><th>Relies on</th></tr>
          </thead>
          <tbody>
            {model.actors.map((a) => {
              const [cls, word] = countStatus(a)
              const relies = model.relies[a.type] || []
              return (
                <tr key={a.type} id={`part-${a.type}`} className={selected === a.type ? 'sel' : ''} onClick={() => setSelected(a.type)}>
                  <td>
                    <b>{a.label || a.type}</b>
                    {sources[a.type] && <span className="wsx-src">“{clip(sources[a.type], 220)}”</span>}
                  </td>
                  <td className="wsx-count">{countWords(a)}</td>
                  <td><span className={`wsx-status s-${cls}`}>{word}</span></td>
                  <td className="wsx-relies">{relies.length
                      ? <>
                          {relies.slice(0, 3).map((t) => model.byType[t]?.label || t).join(', ')}
                          {relies.length > 3 && <span className="muted" title={relies.slice(3).map((t) => model.byType[t]?.label || t).join(', ')}> and {relies.length - 3} more</span>}
                        </>
                      : <span className="muted">Nothing</span>}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </>
  )
}

function FixesCard({ review, go }) {
  const { accepted, check, checking, checkError, setFix, offline } = review
  const suggested = (check?.suggested || []).filter((s) => !accepted.some((a) => a.actor === s.actor))
  if (!accepted.length && !suggested.length) {
    return (
      <section className="wsx-card wsx-pad">
        <div className="wsx-cardhead"><b>Your accepted fixes</b><span>None yet</span></div>
        <p className="wsx-empty">Accept a proposed fix on any gap card and the solver proves the system again with it.</p>
        <button type="button" className="wsx-more" onClick={() => go('gaps')}>Go to the gaps <span aria-hidden="true">→</span></button>
      </section>
    )
  }
  const remaining = check?.remaining || []
  return (
    <section className={`wsx-card wsx-pad fixes-card${check && !remaining.length ? ' all-clear' : ''}`}>
      <div className="wsx-cardhead">
        <b>Your accepted fixes</b>
        <span>{checking ? 'Checking…' : check ? `${(check.after?.summary?.configurations || 0).toLocaleString()} set-ups checked` : ''}</span>
      </div>
      {checkError && <div className="alert alert-bad show">{checkError}</div>}
      {offline && <p className="wsx-note">In the pilot, the solver proves the system again with every fix you accept.</p>}
      <ul className="fixes-list">
        {accepted.map((f) => (
          <li key={f.id}>
            <span className="fix-tag ok">✓</span>
            <span>{f.sentence}{!f.checkable && <em className="muted"> (wording only)</em>}</span>
            <button type="button" className="link-btn" onClick={() => setFix(f.id, { status: 'open' })}>Undo</button>
          </li>
        ))}
      </ul>
      {check && (
        remaining.length === 0
          ? <div className="finding-ok"><span aria-hidden="true">✓</span> With these fixes, every part can do its job in every set-up. {check.closed?.length ? `${check.closed.length} problem${check.closed.length === 1 ? ' is' : 's are'} closed.` : ''}</div>
          : <div className="fixes-remaining">
              <b>{remaining.length} problem{remaining.length === 1 ? '' : 's'} remain{remaining.length === 1 ? 's' : ''}:</b>
              <ul>{remaining.map((r) => <li key={r}>{r}</li>)}</ul>
            </div>
      )}
      {suggested.length > 0 && (
        <div className="fixes-suggested">
          <b>Suggested by the solver</b>
          {suggested.map((s) => (
            <div key={s.id} className="fix">
              <p className="fix-sentence">{s.sentence}</p>
              <p className="fix-result muted">Because: {s.because}</p>
              <div className="fix-actions">
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setFix(s.id, { status: 'accepted', proposal: s })}>Accept</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

function SolverView({ job, proof, setProof, onProofChange, go, review, seed, staticMode }) {
  return (
    <>
      <div className="wsx-heading">
        <small>The solver</small>
        <h2>Check what works.</h2>
        <p className="wsx-lede">
          The solver tries every set-up the counts allow and reports any part that cannot do its job. No AI is involved
          in this step, so every result is a proof, not an opinion.
        </p>
      </div>
      {job.spec && <FixesCard review={review} go={go} />}
      {job.state === 'done' && (
        <section className="wsx-card wsx-pad">
          <div className="wsx-cardhead"><b>The system as the document specifies it</b><span>{job.engine === 'smt' ? 'z3 SMT' : 'GoalShift SAT'}</span></div>
          <FindingsList findings={job.findings || []} summary={job.summary} />
        </section>
      )}
      {staticMode ? (
        <section className="wsx-card wsx-pad pilot-only">
          <b>Step 2 runs in the pilot.</b> There you type the real counts and the solver checks every set-up they
          allow, in seconds. This sample shows the result it starts from.
        </section>
      ) : job.spec ? (
        <Step2
          key={`${job.id}-${seed?.at || 0}`}
          job={job}
          seed={seed?.counts}
          proof={proof}
          onProved={(r) => { setProof(r); onProofChange() }}
          onReset={() => { setProof(null); onProofChange() }}
        />
      ) : (
        <section className="wsx-card wsx-pad">
          <p className="wsx-empty">This analysis kept no model, so there is nothing for the solver to check.</p>
          <button type="button" className="wsx-more" onClick={() => go('gaps')}>Back to the gaps <span aria-hidden="true">→</span></button>
        </section>
      )}
    </>
  )
}

/**
 * The analysis workspace, laid out like the product preview on the home page:
 * a sidebar with the document and sections, a top bar with the export, and the
 * section itself. While a run is in progress, `children` (the progress card) fills
 * the main area and the sections stay locked.
 */
export default function Workspace({
  job, finished, statusText, proof, setProof, onDownload, downloading, downloadNote, onProofChange, onNew, onDelete, children,
  staticMode = false,
}) {
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [section, setSection] = useState('overview')
  const [step2Seed, setStep2Seed] = useState(null)
  const review = useReview(finished ? job : null, { offline: staticMode })
  const download = (format) => onDownload(format, review.extras)
  const [focus, setFocus] = useState(null)
  const mainRef = useRef(null)

  const model = useMemo(() => {
    const spec = job.spec || {}
    const actors = spec.actors || []
    const byType = Object.fromEntries(actors.map((a) => [a.type, a]))
    const owner = Object.fromEntries((spec.goals || []).map((g) => [g.name, g.owner]))
    const relies = {}
    let links = 0
    for (const d of spec.deps || []) {
      const from = owner[d.from]
      const to = owner[d.to]
      if (!from || !to || from === to) continue
      relies[from] = relies[from] || []
      if (!relies[from].includes(to)) { relies[from].push(to); links += 1 }
    }
    return { actors, byType, relies, links }
  }, [job.spec])

  const go = (id) => {
    setSection(id)
    window.requestAnimationFrame(() => {
      const top = mainRef.current?.getBoundingClientRect().top ?? 0
      if (top < 0) window.scrollBy({ top: top - 90, behavior: 'smooth' })
    })
  }
  const openGap = (actor) => { setSection('gaps'); setFocus({ actor, n: Date.now() }) }

  const sureGaps = (job.gaps || []).filter((g) => g.confidence !== 'possible')
  const gapCount = sureGaps.length
  const urgent = sureGaps.filter((g) => g.severity === 'critical' || g.severity === 'high').length

  return (
    <div className="wsx">
      <aside className="wsx-side">
        <div className="wsx-doc">
          <span className="wsx-doc-ico"><Icon name="file" /></span>
          <span className="wsx-doc-text">
            <b title={job.doc_name || 'Pasted requirements'}>{job.doc_name || 'Pasted requirements'}</b>
            <small>
              {[job.page_count ? plural(job.page_count, 'page') : '', job.created ? prettyDate(job.created) : '']
                .filter(Boolean).join(' · ') || (job.words ? plural(job.words, 'word') : 'Specification')}
            </small>
          </span>
        </div>
        <nav className="wsx-nav" aria-label="Report sections">
          {NAV.filter((n) => !(staticMode && n.id === 'compare')).map((n) => (
            <button
              key={n.id}
              type="button"
              className={section === n.id && finished ? 'active' : ''}
              aria-current={section === n.id && finished ? 'page' : undefined}
              disabled={!finished}
              onClick={() => go(n.id)}
            >
              <Icon name={n.icon} />
              <span>{n.label}</span>
              {n.id === 'gaps' && finished && gapCount > 0 && <em className={urgent ? 'hot' : ''}>{gapCount}</em>}
              {n.id === 'letter' && finished && gapCount > 0 && <em>{review.questions.filter((q) => q.include).length}</em>}
              {n.id === 'solver' && finished && proof && <em className="ok">✓</em>}
            </button>
          ))}
        </nav>
        <div className="wsx-side-foot">
          <button type="button" className="wsx-new" onClick={onNew}><Icon name="plus" /> New analysis</button>
          {finished && onDelete && (confirmDelete ? (
            <div className="wsx-delete-confirm" role="alert">
              <span>Delete this analysis and its uploaded PDF for good?</span>
              <button type="button" className="link-btn danger" onClick={onDelete}>Delete</button>
              <button type="button" className="link-btn" onClick={() => setConfirmDelete(false)}>Keep</button>
            </div>
          ) : (
            <button type="button" className="wsx-delete" onClick={() => setConfirmDelete(true)}>Delete this analysis</button>
          ))}
        </div>
      </aside>

      <main className="wsx-main" ref={mainRef}>
        <div className="wsx-top">
          <div className="wsx-crumb">
            <span>{clip(job.doc_name || 'Pasted requirements', 48)}</span>
            <i>/</i>
            <b>{finished ? TITLES[section] : 'Analysing'}</b>
          </div>
          {finished
            ? <ExportMenu onDownload={download} busy={downloading} annotated={job.has_upload} />
            : statusText && <span className="wsx-status-live">{statusText}</span>}
        </div>
        {downloadNote && finished && <div className="wsx-download-note">{downloadNote}</div>}

        <div className="wsx-content">
          {!finished && children}
          {finished && section === 'overview' && <Overview job={job} proof={proof} model={model} go={go} openGap={openGap} review={review} />}
          {finished && section === 'gaps' && <GapReport job={job} bare focus={focus} review={review} />}
          {finished && section === 'compare' && <Compare job={job} openGap={openGap} />}
          {finished && section === 'letter' && <Clarifications job={job} review={review} onDownload={download} downloading={downloading} />}
          {finished && section === 'model' && (
            <ModelView job={job} model={model} staticMode={staticMode}
                       onUseInStep2={(counts) => { setStep2Seed({ counts, at: Date.now() }); go('solver') }} />
          )}
          {finished && section === 'solver' && (
            <SolverView job={job} proof={proof} setProof={setProof} onProofChange={onProofChange} go={go} review={review} seed={step2Seed} staticMode={staticMode} />
          )}
        </div>
      </main>
    </div>
  )
}
