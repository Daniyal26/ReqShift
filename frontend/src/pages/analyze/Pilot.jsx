import { useEffect, useState } from 'react'
import { checkAccess, deleteJob, listJobs, setAccessCode } from '../../api.js'
import { CONTACT_EMAIL } from '../../site.js'
import { prettyDate } from './format.js'

/** Asked once on the hosted pilot. The code is then sent with every request. */
export function AccessGate({ onOpen }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e) => {
    e.preventDefault()
    if (!code.trim()) return
    setBusy(true)
    setError('')
    setAccessCode(code.trim())
    try {
      const r = await checkAccess()
      if (r.ok) onOpen(r)
      else { setAccessCode(''); setError('That code is not valid. Check it, or ask us for one.') }
    } catch (err) {
      setAccessCode('')
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="workspace-controls card-flat access-gate" onSubmit={submit}>
      <span className="eyebrow-sm">Pilot access</span>
      <h2>Enter your access code</h2>
      <p className="muted">
        ReqShift is in a closed pilot. Your code keeps your documents separate from everyone else's. You only
        need to enter it once on this device.
      </p>
      <div className="access-row">
        <input className="input" value={code} onChange={(e) => setCode(e.target.value)} placeholder="Access code"
               autoComplete="off" spellCheck="false" aria-label="Access code" autoFocus />
        <button className="btn btn-primary" type="submit" disabled={busy || !code.trim()}>
          {busy ? <span className="spin light" /> : null} Continue
        </button>
      </div>
      {error && <div className="alert alert-bad show">{error}</div>}
      <p className="muted small">
        No code yet? {CONTACT_EMAIL
          ? <a href={`mailto:${CONTACT_EMAIL}?subject=ReqShift%20pilot`}>Ask for one</a>
          : 'Ask the ReqShift team for one.'}
      </p>
    </form>
  )
}

/** Earlier analyses on this server, the reader's own only when codes are in use. */
export function MyAnalyses({ onOpen, refreshKey }) {
  const [jobs, setJobs] = useState([])
  const [confirm, setConfirm] = useState(null)
  const [error, setError] = useState('')

  const load = () => listJobs().then((r) => setJobs(r.jobs || [])).catch(() => setJobs([]))
  useEffect(() => { load() }, [refreshKey])

  if (!jobs.length) return null
  const remove = async (id) => {
    try {
      await deleteJob(id)
      setConfirm(null)
      load()
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <section className="card-flat my-analyses">
      <div className="my-head">
        <h3>Your analyses</h3>
        <span className="muted">{jobs.length}</span>
      </div>
      {error && <div className="alert alert-bad show">{error}</div>}
      <ul>
        {jobs.slice(0, 8).map((j) => (
          <li key={j.id}>
            <button type="button" className="my-open" onClick={() => onOpen(j.id)}>
              <b>{j.doc_name}</b>
              <span>{prettyDate(j.created)} · {j.gaps} gap{j.gaps === 1 ? '' : 's'}</span>
            </button>
            {confirm === j.id ? (
              <span className="my-confirm">
                Delete for good?
                <button type="button" className="link-btn danger" onClick={() => remove(j.id)}>Delete</button>
                <button type="button" className="link-btn" onClick={() => setConfirm(null)}>Keep</button>
              </span>
            ) : (
              <button type="button" className="link-btn" onClick={() => setConfirm(j.id)}>Delete</button>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
