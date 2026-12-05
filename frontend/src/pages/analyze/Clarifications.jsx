import { useState } from 'react'
import { ConfidenceBadge, SeverityPill } from './Report.jsx'

function Row({ q, index, total, onChange, onMove }) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(q.question)

  const save = () => {
    const text = draft.trim()
    onChange({ question: text || q.question })
    setEditing(false)
  }

  return (
    <li className={`clar-row${q.include ? '' : ' off'}`}>
      <label className="clar-check" title={q.include ? 'Leave this question out of the letter' : 'Include this question in the letter'}>
        <input type="checkbox" checked={q.include} onChange={(e) => onChange({ include: e.target.checked })} />
        <span className="clar-n">{q.include ? q.n : '–'}</span>
      </label>
      <div className="clar-body">
        <div className="clar-meta">
          <SeverityPill severity={q.severity} />
          <ConfidenceBadge gap={{ confidence: q.confidence, seen_in: q.seen_in, readings: q.readings }} />
          <b>{q.label}</b>
          {(q.section || q.page) && (
            <span className="clar-where">
              {q.section && <span>{q.section}</span>}
              {q.page ? <span className="page-chip">Page {q.page}</span> : null}
            </span>
          )}
        </div>
        {editing ? (
          <div className="clar-edit">
            <textarea
              className="input"
              rows={4}
              value={draft}
              autoFocus
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save()
                if (e.key === 'Escape') { setDraft(q.question); setEditing(false) }
              }}
            />
            <div className="clar-edit-actions">
              <button type="button" className="btn btn-primary btn-sm" onClick={save}>Save</button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setDraft(q.question); setEditing(false) }}>Cancel</button>
            </div>
          </div>
        ) : (
          <button type="button" className="clar-text" onClick={() => { setDraft(q.question); setEditing(true) }} title="Click to edit">
            {q.question}
            {q.edited && <em className="clar-edited">edited</em>}
          </button>
        )}
        {q.quote && <p className="clar-quote">“{q.quote.length > 220 ? `${q.quote.slice(0, 217)}…` : q.quote}”</p>}
      </div>
      <div className="clar-move">
        <button type="button" aria-label="Move up" disabled={index === 0} onClick={() => onMove(-1)}>↑</button>
        <button type="button" aria-label="Move down" disabled={index === total - 1} onClick={() => onMove(1)}>↓</button>
      </div>
    </li>
  )
}

/**
 * The gaps as a clarification letter a supplier sends before the bid deadline.
 * The reader edits the wording, leaves questions out and sets the order. The
 * download is built from exactly this list.
 */
export default function Clarifications({ job, review, onDownload, downloading }) {
  const { questions, setQuestions, resetQuestions } = review
  const included = questions.filter((q) => q.include).length
  const touched = questions.some((q) => q.edited || !q.include)

  // Renumber the included questions in their current order.
  let n = 0
  const numbered = questions.map((q) => ({ ...q, n: q.include ? ++n : null }))

  const update = (i, patch) => setQuestions(numbered.map((q, j) => (j === i ? { ...q, ...patch } : q)))
  const move = (i, d) => {
    const list = [...numbered]
    const [item] = list.splice(i, 1)
    list.splice(i + d, 0, item)
    setQuestions(list)
  }

  return (
    <>
      <div className="wsx-heading clar-head">
        <div>
          <small>Clarification letter</small>
          <h2>{included} question{included === 1 ? '' : 's'} to send before the deadline.</h2>
          <p className="wsx-lede">
            Every gap, worded as a question to the customer, with the section and page it refers to. Click a
            question to edit it, untick it to leave it out, and use the arrows to change the order.
          </p>
        </div>
        <div className="clar-actions">
          <button type="button" className="btn btn-primary" disabled={!included || !!downloading} onClick={() => onDownload('letter-docx')}>
            {downloading === 'letter-docx' ? <span className="spin light" /> : null} Download letter (Word)
          </button>
          <button type="button" className="btn btn-secondary btn-sm" disabled={!included || !!downloading} onClick={() => onDownload('letter-pdf')}>
            {downloading === 'letter-pdf' ? <span className="spin" /> : null} PDF
          </button>
          {touched && <button type="button" className="btn btn-ghost btn-sm" onClick={resetQuestions}>Reset</button>}
        </div>
      </div>
      {questions.length === 0 ? (
        <p className="wsx-empty">No gaps, so there is nothing to ask. Every count this analysis needs is stated.</p>
      ) : (
        <ol className="clar-list">
          {numbered.map((q, i) => (
            <Row key={q.id} q={q} index={i} total={numbered.length} onChange={(p) => update(i, p)} onMove={(d) => move(i, d)} />
          ))}
        </ol>
      )}
      <p className="wsx-note">
        The letter has placeholders for your company, the recipient and a reply date. Fill them in before sending.
        {job.page_count ? '' : ' This document was pasted, so the questions have no page numbers.'}
      </p>
    </>
  )
}
