import { useEffect, useMemo, useState } from 'react'
import { KIND_LABEL, SEVERITIES, SEVERITY_LABEL, fmt, plural, prettyDate } from './format.js'

const gapId = (g, i) => `gap-${String(g.actor || 'x').replace(/[^A-Za-z0-9]/g, '')}-${g.kind || 'c'}-${i}`

export function SeverityPill({ severity }) {
  return <span className={`sev-pill sev-${severity}`}>{SEVERITY_LABEL[severity] || severity}</span>
}

const CONF_LABEL = { confirmed: 'Confirmed', likely: 'Likely', possible: 'Possible' }

// Shown only when the document was read more than once.
export function ConfidenceBadge({ gap }) {
  if (!gap?.confidence || (gap.readings || 1) < 2) return null
  return (
    <span className={`conf-badge c-${gap.confidence}`} title={`Found in ${gap.seen_in} of ${gap.readings} readings of the document.`}>
      {CONF_LABEL[gap.confidence]} · {gap.seen_in}/{gap.readings}
    </span>
  )
}

export function Quote({ text, page }) {
  if (!text) return null
  return (
    <blockquote className="rs-quote">
      <span className="rs-quote-text">“{text}”</span>
      {page ? <span className="page-chip">Page {page}</span> : null}
    </blockquote>
  )
}

function Doubts({ doubts }) {
  if (!doubts?.length) return null
  return (
    <div className="doubt">
      <div className="doubt-head">
        <span className="doubt-tag">Unconfirmed</span>
        <span>How serious this is depends on a link our checks could not confirm.</span>
      </div>
      <details>
        <summary>Show why</summary>
        {doubts.map((d, i) => (
          <div key={i} className="doubt-item">
            <p><b>{d.link}.</b> Doubted because {d.why}.{d.note ? ` ${d.note}` : ''}</p>
            <Quote text={d.quote} page={d.page} />
          </div>
        ))}
      </details>
    </div>
  )
}

function FixBlock({ fix, onSet, check, checking }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  if (!fix) return null
  const lo = Number(fix.lo)
  const hi = Number(fix.hi)
  const badNumbers = fix.checkable && (!Number.isInteger(lo) || !Number.isInteger(hi) || lo < 0 || hi < lo || hi > 20)
  const placeholder = /\[[^\]]+\]/.test(fix.sentence || '')

  if (fix.status === 'dismissed') {
    return (
      <div className="fix fix-dismissed">
        <span>Proposed fix dismissed.</span>
        <button type="button" className="link-btn" onClick={() => onSet({ status: 'open' })}>Show it again</button>
      </div>
    )
  }

  if (fix.status === 'accepted') {
    const closed = check?.closed?.length || 0
    const remaining = check?.remaining?.length || 0
    return (
      <div className="fix fix-accepted">
        <div className="fix-head">
          <span className="fix-tag ok">✓ Fix accepted</span>
          <button type="button" className="link-btn" onClick={() => onSet({ status: 'open' })}>Undo</button>
        </div>
        <p className="fix-sentence">{fix.sentence}</p>
        {fix.checkable && check === undefined ? (
          <p className="fix-result muted">In the pilot, the solver checks this fix against every set-up.</p>
        ) : fix.checkable ? (
          <p className="fix-result">
            {checking ? <><span className="spin tiny" /> The solver is checking every accepted fix…</>
              : check ? (remaining === 0
                ? <>Solver: with every accepted fix, <b>no problems remain</b>{closed ? ` (${closed} closed)` : ''}.</>
                : <>Solver: with every accepted fix, {closed ? `${closed} problem${closed === 1 ? ' is' : 's are'} closed and ` : ''}<b>{remaining} remain{remaining === 1 ? 's' : ''}</b>. See Solver.</>)
                : null}
          </p>
        ) : (
          <p className="fix-result muted">A wording change. The solver cannot check capacities or times, only counts.</p>
        )}
      </div>
    )
  }

  return (
    <div className="fix">
      <div className="fix-head">
        <span className="fix-tag">Proposed fix</span>
        {fix.checkable && <span className="fix-hint">Checked by the solver when you accept it</span>}
      </div>
      {editing ? (
        <div className="clar-edit">
          <textarea className="input" rows={3} value={draft} autoFocus onChange={(e) => setDraft(e.target.value)} />
          <div className="clar-edit-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => { onSet({ sentence: draft.trim() || null }); setEditing(false) }}>Save</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <p className="fix-sentence">{fix.sentence}</p>
      )}
      {fix.checkable && !editing && (
        <div className="fix-numbers">
          <label>Fewest
            <input className="input" type="number" min="0" step="1" value={fix.lo ?? ''}
                   onChange={(e) => onSet({ lo: e.target.value === '' ? '' : Number(e.target.value), sentence: null })} />
          </label>
          <label>Most
            <input className="input" type="number" min="0" step="1" value={fix.hi ?? ''}
                   onChange={(e) => onSet({ hi: e.target.value === '' ? '' : Number(e.target.value), sentence: null })} />
          </label>
          {badNumbers && <span className="row-error">Whole numbers, the most at least the fewest, and at most 20.</span>}
        </div>
      )}
      {!editing && (
        <div className="fix-actions">
          <button type="button" className="btn btn-primary btn-sm" disabled={badNumbers}
                  title={placeholder ? 'Replace the part in [brackets] first' : undefined}
                  onClick={() => (placeholder ? (setDraft(fix.sentence), setEditing(true)) : onSet({ status: 'accepted' }))}>
            {placeholder ? 'Fill in and accept' : 'Accept'}
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setDraft(fix.sentence); setEditing(true) }}>Edit wording</button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onSet({ status: 'dismissed' })}>Dismiss</button>
        </div>
      )}
    </div>
  )
}

function GapCard({ gap, id, fix, onFix, check, checking }) {
  const kind = gap.kind || 'cardinality'
  const wrongUnit = gap.verdict === 'wrong_unit'
  return (
    <article className={`gap-card sev-edge-${gap.severity}`} id={id}>
      <header className="gap-card-head">
        <SeverityPill severity={gap.severity} />
        <span className="kind-tag">{KIND_LABEL[kind] || kind}</span>
        <ConfidenceBadge gap={gap} />
      </header>
      <h4>{gap.label || gap.actor}</h4>
      <div className="gap-grid">
        <div>
          <span className="field-label">What is missing</span>
          <p>{gap.question}</p>
        </div>
        <div>
          <span className="field-label">Why it matters</span>
          <p>{gap.why_it_matters}</p>
        </div>
      </div>
      {gap.quote && (
        <div className="gap-source">
          <span className="field-label">Where the document mentions it</span>
          <Quote text={gap.quote} page={gap.page} />
        </div>
      )}
      {wrongUnit && (
        <p className="gap-extra warn-text">
          A number was read from the document for this ({gap.claimed_bound_that_failed}), but it counts
          {' '}{gap.says || 'something else'}, not this part. Anyone reading quickly could make the same mistake.
        </p>
      )}
      {!wrongUnit && gap.says && <p className="gap-extra">The document says: {gap.says}</p>}
      {!wrongUnit && gap.note && <p className="gap-extra">{gap.note}</p>}
      {gap.effect_says && <p className="gap-extra">{gap.effect_says}</p>}
      <div className="to-decide">
        <span className="decide-icon" aria-hidden="true">✓</span>
        <p><b>To decide.</b> {gap.to_decide}</p>
      </div>
      <Doubts doubts={gap.doubts} />
      <FixBlock fix={fix} onSet={onFix} check={check} checking={checking} />
    </article>
  )
}

function StartHere({ items, onJump }) {
  if (!items?.length) return null
  return (
    <section className="start-here">
      <div className="start-here-head">
        <span className="eyebrow-sm">Start here</span>
        <p>If you read nothing else, read {items.length === 1 ? 'this one' : `these ${items.length}`}.</p>
      </div>
      <ol>
        {items.map((item, i) => (
          <li key={i}>
            <button type="button" onClick={() => onJump(item.actor)}>
              <span className="start-num">{i + 1}</span>
              <span className="start-body">
                <span className="start-title">
                  <SeverityPill severity={item.severity} /> <b>{item.label}</b>
                </span>
                <span className="start-text">
                  Needed by {item.supplies}. {item.tail}
                </span>
                {item.source && (
                  <span className="start-quote">
                    “{item.source.length > 160 ? `${item.source.slice(0, 157)}…` : item.source}”
                    {item.page ? <span className="page-chip">Page {item.page}</span> : null}
                  </span>
                )}
              </span>
              <span className="start-arr" aria-hidden="true">→</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}

export function DownloadBar({ onDownload, busy, note }) {
  return (
    <div className="download-bar">
      <button className="btn btn-primary" type="button" disabled={!!busy} onClick={() => onDownload('pdf')}>
        {busy === 'pdf' ? <span className="spin light" /> : <DocIcon />} Download PDF
      </button>
      <button className="btn btn-secondary" type="button" disabled={!!busy} onClick={() => onDownload('docx')}>
        {busy === 'docx' ? <span className="spin" /> : <DocIcon />} Word
      </button>
      <button className="btn btn-ghost btn-sm" type="button" disabled={!!busy} onClick={() => onDownload('md')}>
        Markdown
      </button>
      {note && <span className="download-note">{note}</span>}
    </div>
  )
}

function DocIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3v12m0 0-4.5-4.5M12 15l4.5-4.5M4 19h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function GapReport({ job, downloads, onNew, bare = false, focus = null, review = null }) {
  const allGaps = job.gaps || []
  const means = job.severity_means || {}
  const [filter, setFilter] = useState(null)
  const [open, setOpen] = useState({ critical: true, high: true })
  const [showPossible, setShowPossible] = useState(false)
  const possibleCount = allGaps.filter((g) => g.confidence === 'possible').length
  const visible = (g) => showPossible || g.confidence !== 'possible'
  const gaps = allGaps.filter(visible)

  const counts = useMemo(() => {
    const c = Object.fromEntries(SEVERITIES.map((s) => [s, 0]))
    gaps.forEach((g) => { c[g.severity] = (c[g.severity] || 0) + 1 })
    return c
  }, [gaps])

  const ids = useMemo(() => allGaps.map((g, i) => gapId(g, i)), [allGaps])

  const jump = (actor) => {
    const i = allGaps.findIndex((g) => g.actor === actor)
    if (i < 0) return
    if (!visible(allGaps[i])) setShowPossible(true)
    const sev = allGaps[i].severity
    setFilter(null)
    setOpen((o) => ({ ...o, [sev]: true }))
    window.setTimeout(() => {
      const el = document.getElementById(ids[i])
      if (!el) return
      el.scrollIntoView({ behavior: 'smooth', block: 'center' })
      el.classList.add('flash')
      window.setTimeout(() => el.classList.remove('flash'), 1600)
    }, 60)
  }

  // Opened from the overview with one gap in mind: show it.
  useEffect(() => {
    if (focus?.actor) jump(focus.actor)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus])

  const screen = job.screen || {}
  const outOfScope = screen.in_scope === false

  return (
    <div className="gap-report">
      {!bare && <header className="report-head card-flat">
        <div className="report-head-main">
          {onNew && (
            <button type="button" className="back-link" onClick={onNew}>
              <span aria-hidden="true">←</span> Analyze another document
            </button>
          )}
          <span className="eyebrow-sm">Specification gap report</span>
          <h2 className="report-title">{job.doc_name || 'Pasted requirements'}</h2>
          <p className="report-meta">
            {prettyDate(job.created)}
            {job.page_count ? ` · ${plural(job.page_count, 'page')}` : ''}
            {job.words ? ` · ${plural(job.words, 'word')} analysed` : ''}
          </p>
        </div>
        {downloads}
      </header>}

      {gaps.length === 0 ? (
        <div className="card-flat empty-gaps">
          <h3>No missing counts found</h3>
          <p>Every count this analysis needs is stated in the document.</p>
        </div>
      ) : (
        <>
          <div className="sev-summary" role="group" aria-label="Filter by severity">
            <button
              type="button"
              className={`sev-tile total ${filter === null ? 'active' : ''}`}
              onClick={() => setFilter(null)}
            >
              <b>{fmt(gaps.length)}</b>
              <span>Gaps found</span>
            </button>
            {SEVERITIES.map((s) => (
              <button
                key={s}
                type="button"
                className={`sev-tile t-${s} ${filter === s ? 'active' : ''} ${counts[s] ? '' : 'zero'}`}
                disabled={!counts[s]}
                title={means[s]}
                onClick={() => {
                  setFilter(filter === s ? null : s)
                  setOpen((o) => ({ ...o, [s]: true }))
                }}
              >
                <b>{counts[s]}</b>
                <span>{SEVERITY_LABEL[s]}</span>
              </button>
            ))}
          </div>
          <p className="report-intro">
            Each gap is a number or fact the design needs that the document never states. Somebody will decide it
            during design, and right now that decision is not written down. Every item is checkable: search the
            document and see.
          </p>

          {possibleCount > 0 && (
            <div className="possible-toggle">
              <span>
                The document was read {allGaps[0]?.readings || 3} times. {possibleCount} gap{possibleCount === 1 ? '' : 's'} appeared
                in one reading only, so {possibleCount === 1 ? 'it is' : 'they are'} less certain.
              </span>
              <button type="button" className="link-btn" onClick={() => setShowPossible((v) => !v)}>
                {showPossible ? 'Hide them' : `Show ${possibleCount === 1 ? 'it' : 'them'}`}
              </button>
            </div>
          )}

          {outOfScope && (
            <div className="scope-note">
              <b>Scope note.</b> This document does not read like a specification for a system whose parts can vary,
              so some of these gaps may be deliberate. {screen.reason}
            </div>
          )}

          {filter === null && <StartHere items={job.gaps_lead} onJump={jump} />}

          {SEVERITIES.filter((s) => counts[s] && (filter === null || filter === s)).map((s) => {
            const list = allGaps.map((g, i) => [g, i]).filter(([g]) => visible(g) && g.severity === s)
            const expanded = open[s] || filter === s
            return (
              <section key={s} className="sev-group">
                <div className="sev-group-head">
                  <h3>
                    <span className={`dot dot-${s}`} />
                    {SEVERITY_LABEL[s]} <span className="count">{list.length}</span>
                  </h3>
                  <p>{means[s]}</p>
                </div>
                {expanded ? (
                  <div className="gap-list">
                    {list.map(([g, i]) => {
                      const proposal = job.fixes?.[i]
                      return (
                        <GapCard
                          key={ids[i]}
                          id={ids[i]}
                          gap={g}
                          fix={review && proposal ? review.fixFor(proposal.id, proposal) : null}
                          onFix={(v) => review.setFix(proposal.id, v)}
                          check={review?.offline ? undefined : review?.check}
                          checking={review?.checking}
                        />
                      )
                    })}
                  </div>
                ) : (
                  <button
                    type="button"
                    className="show-group"
                    onClick={() => setOpen((o) => ({ ...o, [s]: true }))}
                  >
                    Show {plural(list.length, `${s} gap`)}
                    <span aria-hidden="true">↓</span>
                  </button>
                )}
              </section>
            )
          })}
          <p className="report-foot">
            Every item above reports something the document does <b>not</b> contain. That is checkable: search the
            document and see.
          </p>
        </>
      )}
    </div>
  )
}

const TAG_LABEL = { proved: 'Proved', unconfirmed: 'Unconfirmed', note: 'Note' }

export function FindingsList({ findings, summary }) {
  if (!findings) return null
  const problems = findings.filter((f) => f.tag !== 'note')
  return (
    <div className="rs-findings">
      {summary?.configurations ? (
        <p className="findings-intro">
          The solver checked every one of <b>{fmt(summary.configurations)}</b> possible set-ups of the system.
          {summary.problems ? (
            <>
              {' '}{plural(summary.proved || 0, 'problem is', 'problems are')} proved
              {summary.unconfirmed ? `, and ${fmt(summary.unconfirmed)} rest on something the document does not state` : ''}.
            </>
          ) : null}
        </p>
      ) : null}
      {problems.length === 0 && (
        <div className="finding-ok">
          <span aria-hidden="true">✓</span> No problems found with these numbers. Every part can do its job in every
          set-up the numbers allow.
        </div>
      )}
      {findings.map((f, i) => (
        <article key={i} className={`finding-card tag-${f.tag || 'proved'}`}>
          <span className={`finding-tag t-${f.tag || 'proved'}`}>{TAG_LABEL[f.tag] || 'Proved'}</span>
          <h4>{f.headline}</h4>
          {(f.lines || []).map((line, j) => <p key={j}>{line}</p>)}
          {f.rests_on?.length ? (
            <details className="finding-doubt">
              <summary>Why this is unconfirmed</summary>
              {f.rests_on.map((r, j) => (
                <div key={j} className="doubt-item">
                  <p>{r.note}</p>
                  <Quote text={r.quote} page={r.page} />
                </div>
              ))}
            </details>
          ) : null}
        </article>
      ))}
    </div>
  )
}
