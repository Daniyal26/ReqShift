import { useEffect, useState } from 'react'
import { apiFetch, authHeaders } from '../../api.js'
import { prettyDate } from './format.js'
import { SeverityPill } from './Report.jsx'

const clip = (s, n) => (!s ? '' : s.length > n ? `${s.slice(0, n - 1)}…` : s)

function Item({ g, onOpen }) {
  const [open, setOpen] = useState(false)
  const quote = (g.source_the_number_came_from || '').toLowerCase().startsWith('implied') ? '' : g.source_the_number_came_from
  return (
    <li className="cmp-item">
      <button type="button" onClick={() => (onOpen ? onOpen(g.actor) : setOpen((v) => !v))}>
        <SeverityPill severity={g.severity} />
        <b>{g.label}</b>
        {g.page ? <span className="page-chip">Page {g.page}</span> : null}
      </button>
      {(open || !onOpen) && quote ? <p className="clar-quote">“{clip(quote, 200)}”</p> : null}
    </li>
  )
}

/**
 * Revision B against revision A of the same specification. Gaps the new revision
 * closed, gaps it left open, and gaps it introduced. Gaps only one reading found
 * are left out on both sides, so noise is not reported as a change.
 */
export default function Compare({ job, openGap }) {
  const [jobs, setJobs] = useState(null)
  const [other, setOther] = useState('')
  const [thisIsNewer, setThisIsNewer] = useState(true)
  const [result, setResult] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    apiFetch('/api/jobs').then((r) => setJobs((r.jobs || []).filter((x) => x.id !== job.id)))
      .catch((e) => setError(e.message))
  }, [job.id])

  const pair = () => (thisIsNewer ? { a: other, b: job.id } : { a: job.id, b: other })

  useEffect(() => {
    if (!other) { setResult(null); return }
    setBusy(true)
    setError('')
    apiFetch('/api/compare', { method: 'POST', body: JSON.stringify(pair()) })
      .then(setResult).catch((e) => setError(e.message)).finally(() => setBusy(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [other, thisIsNewer])

  const downloadPdf = async () => {
    const res = await fetch('/api/compare', { method: 'POST', headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ ...pair(), format: 'pdf' }) })
    if (!res.ok) { setError('The comparison PDF could not be made.'); return }
    const url = URL.createObjectURL(await res.blob())
    const link = document.createElement('a')
    link.href = url
    link.download = (res.headers.get('Content-Disposition') || '').match(/filename="([^"]+)"/)?.[1] || 'ReqShift_revision_comparison.pdf'
    document.body.appendChild(link); link.click(); link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 2000)
  }

  // Items from this analysis can open their gap card; the other side expands in place.
  const opener = (side) => ((side === 'b') === thisIsNewer ? openGap : null)

  return (
    <>
      <div className="wsx-heading">
        <small>Revisions</small>
        <h2>What did the new revision fix?</h2>
        <p className="wsx-lede">
          Pick the analysis of the other revision of this specification. ReqShift matches the gaps of both and shows
          which ones the new revision closes, which stay open, and which are new.
        </p>
      </div>

      <section className="wsx-card wsx-pad cmp-pick">
        {jobs === null && !error && <p className="muted"><span className="spin tiny" /> Loading your analyses…</p>}
        {jobs && jobs.length === 0 && (
          <p className="wsx-empty">There is no other finished analysis on this server yet. Analyse the other revision first, then come back here.</p>
        )}
        {jobs && jobs.length > 0 && (
          <div className="cmp-controls">
            <label className="fieldf">
              <span>Compare with</span>
              <select className="input" value={other} onChange={(e) => setOther(e.target.value)}>
                <option value="">Choose an analysis…</option>
                {jobs.map((x) => (
                  <option key={x.id} value={x.id}>{clip(x.doc_name, 60)} · {prettyDate(x.created)} · {x.gaps} gaps</option>
                ))}
              </select>
            </label>
            <label className="checkline">
              <input type="checkbox" checked={thisIsNewer} onChange={(e) => setThisIsNewer(e.target.checked)} />
              This analysis is the newer revision
            </label>
          </div>
        )}
        {error && <div className="alert alert-bad show">{error}</div>}
      </section>

      {busy && <p className="muted"><span className="spin tiny" /> Comparing…</p>}
      {result && !busy && (
        <>
          <div className="cmp-summary">
            <p>
              The new revision closes <b>{result.closed.length}</b> of the {result.old_total} gaps in the earlier one
              {result.new.length ? <>, and introduces <b>{result.new.length}</b> new</> : ''}.
            </p>
            <button type="button" className="btn btn-secondary btn-sm" onClick={downloadPdf}>Download comparison (PDF)</button>
          </div>
          <div className="cmp-cols">
            <section className="cmp-col closed">
              <h3>Closed <span>{result.closed.length}</span></h3>
              {result.closed.length ? <ul>{result.closed.map((x, i) => <Item key={i} g={x.old} onOpen={opener('a')} />)}</ul>
                : <p className="muted">None of the earlier gaps is answered yet.</p>}
            </section>
            <section className="cmp-col open">
              <h3>Still open <span>{result.still_open.length}</span></h3>
              {result.still_open.length ? <ul>{result.still_open.map((x, i) => <Item key={i} g={x.new} onOpen={opener('b')} />)}</ul>
                : <p className="muted">Nothing left open.</p>}
            </section>
            <section className="cmp-col added">
              <h3>New <span>{result.new.length}</span></h3>
              {result.new.length ? <ul>{result.new.map((x, i) => <Item key={i} g={x.new} onOpen={opener('b')} />)}</ul>
                : <p className="muted">No new gaps.</p>}
            </section>
          </div>
        </>
      )}
    </>
  )
}
