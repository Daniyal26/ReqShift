import { useCallback, useEffect, useRef, useState } from 'react'
import { NavLink, PageHero } from '../components.jsx'
import { CONTACT_EMAIL, SAMPLE_REPORT, useBackend } from '../site.js'
import { useNavigation } from '../navigation.js'
import {
  checkAccess,
  deleteJob,
  downloadReport,
  getBackends,
  getExample,
  getExamples,
  getJob,
  readPdf,
  startAnalysis,
} from '../api.js'
import Workspace from './analyze/Workspace.jsx'
import { AccessGate, MyAnalyses } from './analyze/Pilot.jsx'
import { elapsed, estimateMinutes, exampleTitle, plural } from './analyze/format.js'
import '../workspace.css'

const LAST_JOB = 'reqshift.lastJob'

function remember(value) {
  try {
    if (value) localStorage.setItem(LAST_JOB, JSON.stringify(value))
    else localStorage.removeItem(LAST_JOB)
  } catch { /* private window or blocked storage: the page still works */ }
}

function recall() {
  try { return JSON.parse(localStorage.getItem(LAST_JOB) || 'null') } catch { return null }
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '')
    reader.onerror = () => reject(new Error('That file could not be read.'))
    reader.readAsDataURL(file)
  })
}

const wordCount = (t) => (t.trim() ? t.trim().split(/\s+/).length : 0)

function RequestActions({ primary = true }) {
  return (
    <div className="on-request-actions">
      {CONTACT_EMAIL ? (
        <a className={`btn ${primary ? 'btn-primary' : 'btn-secondary'} btn-lg`}
           href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('ReqShift pilot')}`}>
          Send a specification <span className="arr">→</span>
        </a>
      ) : (
        <NavLink to="pricing" className={`btn ${primary ? 'btn-primary' : 'btn-secondary'} btn-lg`}>
          About the pilot <span className="arr">→</span>
        </NavLink>
      )}
      <a className="btn btn-secondary btn-lg" href={SAMPLE_REPORT} target="_blank" rel="noopener">
        See a sample report
      </a>
    </div>
  )
}

// Shown where the workspace would be, when no analysis backend is reachable.
function OnRequest() {
  return (
    <div className="on-request card-flat">
      <span className="eyebrow-sm">Pilot</span>
      <h2>Analyses run on request during the pilot.</h2>
      <p>
        There’s no analysis backend connected to this page. Start with the bottling-line report
        to see the source evidence, the missing quantities and the configuration check.
      </p>
      <ul className="get-list compact">
        <li><b>No upload is active here.</b> A connected workspace processes documents on its backend.</li>
        <li><b>Check the evidence.</b> Each critical gap in the sample quotes the engineering specification.</li>
      </ul>
      <RequestActions />
      {CONTACT_EMAIL && <p className="muted">Or write to <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p>}
    </div>
  )
}

export function LiveExampleStrip() {
  const [examples, setExamples] = useState([])
  const [error, setError] = useState('')
  const { navigate } = useNavigation()
  const backend = useBackend()


  useEffect(() => {
    let alive = true
    getExamples()
      .then((data) => { if (alive) setExamples((data.examples || []).slice(0, 3)) })
      .catch((err) => { if (alive) setError(err.message) })
    return () => { alive = false }
  }, [])

  if (backend.status === 'offline') {
    return (
      <div className="sample-strip card-flat">
        <div>
          <strong>Explore the bottling-line sample.</strong>
          <p>Source examples open in a connected workspace. On this site you can read the original two-page gap report.</p>
        </div>
        <RequestActions primary={false} />
      </div>
    )
  }

  if (error && backend.status === 'live') {
    return <div className="live-examples alert alert-bad show">{error}</div>
  }

  return (
    <div className="live-examples">
      {examples.length === 0 && <div className="card">Loading examples…</div>}
      {examples.map((item) => (
        <button
          key={item.name}
          className="live-example card"
          type="button"
          onClick={() => navigate('analyze', { example: item.name })}
        >
          <span className="pill pill-forest">{item.words.toLocaleString()} words</span>
          <strong>{exampleTitle(item.title)}</strong>
          <small>{item.subtitle}</small>
          <span className="arr">Open in workspace →</span>
        </button>
      ))}
    </div>
  )
}

function UploadIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function FileIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" />
      <path d="M14 3v5h5M9 13h6M9 17h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

function DocChip({ name, pages, words, onClear, notes }) {
  return (
    <div className="doc-chip">
      <span className="doc-chip-icon"><FileIcon /></span>
      <div className="doc-chip-body">
        <b>{name}</b>
        <span>
          {pages ? `${plural(pages, 'page')} · ` : ''}{plural(words, 'word')}
          <span className="ok-mark"> · Read ✓</span>
        </span>
        {notes?.length > 0 && (
          <details className="doc-notes">
            <summary>Reading details</summary>
            <ul>{notes.map((n) => <li key={n}>{n}</li>)}</ul>
          </details>
        )}
      </div>
      {onClear && <button type="button" className="btn btn-ghost btn-sm" onClick={onClear}>Replace</button>}
    </div>
  )
}

const ERROR_COPY = {
  backend: 'ReqShift could not reach its AI service to read the document. This is usually temporary. Please try again in a few minutes.',
  budget: 'This document needed more AI reading than one analysis is allowed. The analysis stopped before running up a large bill. Contact us to analyse it.',
  malformed: 'The model drafted from this document was not usable. Running the analysis again usually fixes this.',
  invalid: 'The model drafted from this document could not be checked. The draft has been kept, so the ReqShift team can look at it without reading the document again.',
  crash: 'Something went wrong on our side. The work done so far has been kept.',
}

export default function AnalyzePage({ section }) {
  const [backends, setBackends] = useState(null)
  const [examples, setExamples] = useState([])
  const [mode, setMode] = useState(section?.draft ? 'paste' : 'file')
  const [exampleName, setExampleName] = useState('')
  const [text, setText] = useState(() => section?.draft || '')
  const [doc, setDoc] = useState(null)            // {name, pages, words, notes, page_texts, source}
  const [gapsOnly, setGapsOnly] = useState(true)
  const [screen, setScreen] = useState(true)
  const [verify, setVerify] = useState(true)
  const [explain, setExplain] = useState(false)
  const [engine, setEngine] = useState('sat')
  const [fixture, setFixture] = useState('')
  const [readings, setReadings] = useState(3)        // independent readings, gap report  // fixture mode only: '' picks one by the document
  const [job, setJob] = useState(null)
  const [proof, setProof] = useState(null)
  const [starting, setStarting] = useState(false)
  const [reading, setReading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')
  const [downloading, setDownloading] = useState('')
  const [downloadNote, setDownloadNote] = useState('')
  const [startedAt, setStartedAt] = useState(null)
  const [seconds, setSeconds] = useState(0)
  const fileInput = useRef(null)
  // An explicit new input must not be replaced by an older, asynchronously
  // restored job. Draft text stays in component state, never in the URL.
  const resumeOnMount = useRef(!(section?.example || section?.draft || section?.input))

  const view = job ? 'result' : 'input'
  const backend = useBackend()
  const offline = backend.status === 'offline'
  const running = job?.state === 'running'
  const finished = job?.state === 'done' || job?.state === 'gaps_only'

  /* ---------- load server facts, and resume the last job after a refresh ---------- */
  useEffect(() => {
    let alive = true
    getBackends()
      .then((data) => {
        if (!alive) return
        setBackends(data)
        if (data.smt === false) setEngine((value) => (value === 'smt' ? 'sat' : value))
      })
      .catch((err) => { if (alive) setError(err.message) })
    getExamples()
      .then((data) => { if (alive) setExamples(data.examples || []) })
      .catch(() => {})
    const last = resumeOnMount.current ? recall() : null
    if (last?.id) {
      getJob(last.id)
        .then((data) => {
          if (!alive) return
          setJob(data)
          setStartedAt(last.startedAt || Date.now())
        })
        .catch(() => remember(null))
    }
    return () => { alive = false }
  }, [])

  /* ---------- poll a running job ---------- */
  useEffect(() => {
    if (!job?.id || job.state !== 'running') return undefined
    let cancelled = false
    const poll = async () => {
      try {
        const next = await getJob(job.id)
        if (!cancelled) setJob(next)
      } catch (err) {
        if (!cancelled) {
          setJob((j) => ({ ...j, state: 'lost' }))
          setError(err.message)
        }
      }
    }
    const timer = window.setInterval(poll, 1500)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [job?.id, job?.state])

  useEffect(() => {
    if (!running || !startedAt) return undefined
    const tick = () => setSeconds(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)))
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [running, startedAt])

  /* ---------- input ---------- */
  const loadExample = useCallback(async (name) => {
    if (!name) return
    setError('')
    try {
      const data = await getExample(name)
      const body = data.text || ''
      setText(body)
      setDoc({ name: `${exampleTitle(name)} (example)`, words: wordCount(body), source: 'example' })
      setMode('example')
    } catch (err) {
      setError(err.message)
    }
  }, [])

  useEffect(() => {
    if (!section?.example) return
    setJob(null)
    setExampleName(section.example)
    loadExample(section.example)
  }, [section?.example, loadExample])

  const loadFile = async (file) => {
    setError('')
    if (!file) return
    if (/\.(docx?|xlsx?|pptx?)$/i.test(file.name)) {
      setError('Word and Office files cannot be read yet. Save the document as PDF, or paste the text.')
      return
    }
    if (/\.pdf$/i.test(file.name)) {
      if (file.size > 25 * 1024 * 1024) {
        setError('That PDF is larger than 25 MB. Send the relevant chapters as a smaller PDF.')
        return
      }
      setReading(true)
      try {
        const data = await fileToBase64(file)
        const result = await readPdf(file.name, data)
        setText(result.text || '')
        setDoc({ name: result.name, pages: result.pages, words: result.words, notes: result.notes, upload_id: result.upload_id,
                 page_texts: result.page_texts, source: 'file' })
      } catch (err) {
        setError(err.message)
      } finally {
        setReading(false)
      }
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('That text file is larger than 2 MB. Paste the relevant sections instead.')
      return
    }
    try {
      const content = await file.text()
      setText(content)
      setDoc({ name: file.name, words: wordCount(content), source: 'file' })
    } catch {
      setError('That file could not be read.')
    }
  }

  const clearDoc = () => {
    setDoc(null)
    setText('')
    setExampleName('')
  }

  const switchMode = (next) => {
    setMode(next)
    setError('')
    if (next !== mode) clearDoc()
  }

  /* ---------- run ---------- */
  const run = async (overrides = {}) => {
    if (!text.trim()) {
      setError('Upload a document, paste requirements or choose an example first.')
      return
    }
    setError('')
    setProof(null)
    setDownloadNote('')
    setStarting(true)
    const now = Date.now()
    const only = overrides.gapsOnly ?? gapsOnly
    try {
      const name = doc?.name || (mode === 'paste' ? 'Pasted requirements' : 'Specification')
      const started = await startAnalysis({
        text: text.trim(),
        engine,
        gaps_only: only,
        screen: overrides.screen === undefined ? screen : overrides.screen,
        verify,
        explain,
        doc_name: name,
        pages: doc?.page_texts || null,
        fixture: fixture || undefined,
        upload_id: doc?.upload_id || undefined,
        readings,
      })
      const pending = { id: started.id, state: 'running', stage: 'read', stages: [],
                        doc_name: name, words: wordCount(text), gaps_only: only,
                        page_count: doc?.pages || null }
      setJob(pending)
      setStartedAt(now)
      setSeconds(0)
      remember({ id: started.id, startedAt: now })
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      setError(err.message)
    } finally {
      setStarting(false)
    }
  }

  // Hosted pilot: is an access code needed, and is the one in this browser valid?
  const [access, setAccess] = useState(null)       // {required, ok, retention_days}
  useEffect(() => {
    if (backend.status !== 'live') return
    checkAccess().then(setAccess).catch(() => setAccess({ required: true, ok: false }))
  }, [backend.status])
  const locked = !!access?.required && !access?.ok
  const [listKey, setListKey] = useState(0)

  const openJob = async (id) => {
    try {
      const data = await getJob(id)
      setProof(null)
      setJob(data)
      remember({ id, startedAt: Date.now() })
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (err) {
      setError(err.message)
    }
  }

  const deleteCurrent = async () => {
    if (!job?.id) return
    try { await deleteJob(job.id) } catch (err) { setError(err.message); return }
    try { localStorage.removeItem(`reqshift.review.${job.id}`) } catch { /* blocked */ }
    setListKey((k) => k + 1)
    newAnalysis()
  }

  const newAnalysis = () => {
    setJob(null)
    setProof(null)
    setError('')
    setDownloadNote('')
    remember(null)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const download = async (format, extras) => {
    if (!job?.id) return
    setDownloading(format)
    setDownloadNote('')
    try {
      const name = await downloadReport(job.id, format, proof ? {
        findings: proof.findings, summary: proof.summary, supplied: proof.supplied, markdown: proof.markdown,
      } : null, extras)
      setDownloadNote(`Saved ${name}`)
    } catch (err) {
      setDownloadNote(err.message)
    } finally {
      setDownloading('')
    }
  }

  /* ---------- derived ---------- */
  const extractor = backends?.backends?.[0] || ''
  const fixtures = backends?.fixtures || []
  const words = doc?.words || wordCount(text)
  const readFactor = (job ? (job.readings_asked || 1) : readings) > 1 ? 1.35 : 1
  const [estLo0, estHi0] = estimateMinutes(job?.words || words, job ? job.gaps_only !== false : gapsOnly)
  const estLo = Math.round(estLo0 * readFactor)
  const estHi = Math.max(estLo + 1, Math.round(estHi0 * readFactor))
  const stages = job?.stages || []
  const currentStage = finished ? stages.length : stages.findIndex((s) => s.id === job?.stage)

  return (
    <>
      {view === 'input' ? (
        <PageHero eyebrow="Analysis workspace" title="Review an engineering specification.">
          <p>
            {offline ? 'Explore a sample deliverable or read how the pilot works.' :
              'Start with the source document. Inspect the missing quantities, review their evidence and check the model with your own bounds.'}
          </p>
        </PageHero>
      ) : <div className="ws-top-space" />}

      <section className="block workspace-block ws" style={{ paddingTop: 12 }}>
        <div className={`wrap${view === 'result' ? ' wrap-wide' : ''}`}>
          {fixtures.length > 0 && (
            <div className="fixture-banner" role="status">
              <b>Fixture mode.</b> Results are replayed from saved analyses, not analysed. Step 2 and the
              downloads run for real.
              {job?.fixture && <span> Showing: {fixtures.find((f) => f.name === job.fixture)?.title || job.fixture}.</span>}
            </div>
          )}
          {view === 'input' && (
            <div className="workspace-grid">
              {offline ? <OnRequest /> : locked ? <AccessGate onOpen={(r) => {
                setAccess(r)
                setListKey((k) => k + 1)
                // Loaded before the code was entered, so refused then: load them now.
                getExamples().then((d) => setExamples(d.examples || [])).catch(() => {})
                getBackends().then(setBackends).catch(() => {})
              }} /> : <div className="workspace-controls card-flat">
                <h2>Your specification</h2>

                {backends && !extractor && (
                  <div className="alert alert-bad show">
                    Analysis is not available on this server right now, because it is not connected to its AI service.
                    <span className="admin-hint">For the administrator: sign in to the Claude CLI, or set ANTHROPIC_API_KEY, then restart the server.</span>
                  </div>
                )}

                <div className="mode-tabs" role="tablist" aria-label="How to provide the document">
                  {[['file', 'Upload a file'], ['paste', 'Paste text'], ['example', 'Try an example']].map(([id, label]) => (
                    <button key={id} type="button" role="tab" aria-selected={mode === id}
                            className={mode === id ? 'active' : ''} onClick={() => switchMode(id)}>
                      {label}
                    </button>
                  ))}
                </div>

                {mode === 'file' && !doc && (
                  <label
                    className={`dropzone${dragging ? ' over' : ''}${reading ? ' busy' : ''}`}
                    onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={(e) => {
                      e.preventDefault()
                      setDragging(false)
                      loadFile(e.dataTransfer.files?.[0])
                    }}
                  >
                    <input
                      ref={fileInput}
                      type="file"
                      accept=".pdf,.txt,.md"
                      onChange={(event) => {
                        loadFile(event.target.files?.[0])
                        event.target.value = ''
                      }}
                    />
                    {reading ? (
                      <>
                        <span className="spin big" />
                        <b>Reading your document…</b>
                        <span>Large PDFs take a few seconds.</span>
                      </>
                    ) : (
                      <>
                        <span className="drop-icon"><UploadIcon /></span>
                        <b>Drop your specification here</b>
                      <span>or <u>choose a file</u> · Text-based PDF up to 25 MB · TXT or Markdown up to 2 MB</span>
                      </>
                    )}
                  </label>
                )}

                {mode === 'example' && (
                  <div className="fieldf">
                    <label htmlFor="examplePick">Example document</label>
                    <select
                      className="input"
                      id="examplePick"
                      value={exampleName}
                      onChange={(event) => {
                        setExampleName(event.target.value)
                        loadExample(event.target.value)
                      }}
                    >
                      <option value="">Choose an example…</option>
                      {examples.map((item) => (
                        <option key={item.name} value={item.name}>
                          {exampleTitle(item.title)} · {item.words.toLocaleString()} words
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {mode === 'paste' && (
                  <div className="fieldf">
                    <label htmlFor="specText">Requirements text</label>
                    <textarea
                      className="input spec-text"
                      id="specText"
                      value={text}
                      onChange={(event) => setText(event.target.value)}
                      rows={11}
                      placeholder="Paste the requirements you want checked…"
                    />
                    <small className="hint">{text.trim() ? `${plural(wordCount(text), 'word')}` : 'Nothing pasted yet'}</small>
                  </div>
                )}

                {doc && mode !== 'paste' && (
                  <>
                    <DocChip name={doc.name} pages={doc.pages} words={doc.words} notes={doc.notes}
                             onClear={mode === 'file' ? clearDoc : null} />
                    <details className="text-peek">
                      <summary>Check or edit the text that will be analysed</summary>
                      <textarea
                        className="input spec-text"
                        id="specText"
                        value={text}
                        onChange={(event) => setText(event.target.value)}
                        rows={10}
                      />
                    </details>
                  </>
                )}

                {error && <div className="alert alert-bad show" role="alert">{error}</div>}

                <div className="run-row">
                  <button className="btn btn-primary btn-lg" type="button" onClick={() => run()}
                          disabled={starting || reading || !text.trim() || (backends && !extractor)}>
                    {starting ? <><span className="spin light" /> Starting…</> : <>Analyze document <span className="arr">→</span></>}
                  </button>
                  {text.trim() && (
                    <span className="estimate">Takes about {estLo} to {estHi} minutes for {plural(words, 'word')}.</span>
                  )}
                </div>

                {access?.required && (
                  <p className="data-promise">
                    Your document is kept for {access.retention_days || 30} days, then deleted, and you can delete it sooner.
                    It is read by Anthropic's Claude model, which does not train on it.
                  </p>
                )}

                <details className="advanced">
                  <summary>Advanced settings</summary>
                  <div className="workspace-options">
                    <label className="checkline">
                      <input type="checkbox" checked={gapsOnly} onChange={(e) => setGapsOnly(e.target.checked)} />
                      Gap report only (recommended)
                    </label>
                    <label className="checkline">
                      <input type="checkbox" checked={screen} onChange={(e) => setScreen(e.target.checked)} />
                      Check the document is in scope
                    </label>
                    <label className="checkline">
                      <input type="checkbox" checked={verify} onChange={(e) => setVerify(e.target.checked)} />
                      Double-check the AI's model
                    </label>
                    <label className="checkline">
                      <input type="checkbox" checked={explain} onChange={(e) => setExplain(e.target.checked)} disabled={gapsOnly} />
                      Add a written summary (full analysis only)
                    </label>
                    <label className="checkline">
                      Solver
                      <select className="input" value={engine} onChange={(e) => setEngine(e.target.value)}>
                        <option value="sat">GoalShift SAT</option>
                        <option value="smt" disabled={backends?.smt === false}>z3 SMT</option>
                      </select>
                    </label>
                  </div>
                  <label className="checkline">
                    Readings
                    <select className="input" value={readings} onChange={(e) => setReadings(Number(e.target.value))}>
                      <option value={3}>3 readings (recommended): marks how sure each gap is</option>
                      <option value={1}>1 reading (faster)</option>
                    </select>
                  </label>
                  {fixtures.length > 0 && (
                    <label className="checkline fixture-pick">
                      Saved analysis to replay
                      <select className="input" value={fixture} onChange={(e) => setFixture(e.target.value)}>
                        <option value="">Match the document</option>
                        {fixtures.map((f) => <option key={f.name} value={f.name}>{f.title}</option>)}
                      </select>
                    </label>
                  )}
                  <p className="server-facts">
                    Server: AI service {extractor ? <b>connected ({extractor})</b> : <b>not connected</b>}
                    {' · '}z3 {backends?.smt ? 'available' : 'not installed'}
                  </p>
                </details>
              </div>}

              <div className="workspace-side">
              {!offline && !locked && <MyAnalyses onOpen={openJob} refreshKey={listKey} />}
              <aside className="workspace-explain card-flat">
                <span className="eyebrow-sm">What you get</span>
                <h3>A gap report you can check.</h3>
                <ul className="get-list">
                  <li><b>Missing quantities in the draft model</b>, such as how many controllers, drives or sensors the specification allows.</li>
                  <li><b>Ranked by what it can break.</b> Critical means another part depends on it and the document allows it to be missing entirely.</li>
                  <li><b>The sentence and page</b> each gap comes from, so you can check it yourself in seconds.</li>
                  <li><b>A clarification letter</b> with one question per gap, ready to send before the bid deadline.</li>
                  <li><b>A PDF or Word report</b>, or your own PDF with every gap highlighted.</li>
                </ul>
                <p className="muted">
                  An AI model reads your document, three times by default, to draft the parts and how they depend on
                  each other. Gaps every reading agrees on lead the report. Every finding is then derived by a solver,
                  not written by the AI.
                </p>
              </aside>
              </div>
            </div>
          )}

          {view === 'result' && (
            <Workspace
              job={job}
              finished={finished}
              statusText={running ? `Analysing · ${elapsed(seconds)}` : finished ? '' : 'Stopped'}
              proof={proof}
              setProof={setProof}
              onDownload={download}
              downloading={downloading}
              downloadNote={downloadNote}
              onProofChange={() => setDownloadNote('')}
              onNew={newAnalysis}
              onDelete={deleteCurrent}
            >
              {running && (
                <div className="progress-card card-flat">
                  <div className="progress-head">
                    <h2>Analysing your specification</h2>
                    <p>
                      Usually {estLo} to {estHi} minutes for a document this size. You can close this page.
                      The report will be here when you come back.
                    </p>
                  </div>
                  {job.waiting_for_readings && (
                    <p className="muted">The main reading is finished. Waiting for the other readings to compare against.</p>
                  )}
                  <ol className="run-stages">
                    {stages.map((item, index) => (
                      <li key={item.id} className={index < currentStage ? 'past' : index === currentStage ? 'now' : ''}>
                        <span className="bead">{index < currentStage ? '✓' : index === currentStage ? <span className="spin light tiny" /> : index + 1}</span>
                        <span>{item.label}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {job.state === 'lost' && (
                <div className="card-flat result-msg">
                  <h2>That analysis was interrupted</h2>
                  <p>{error || 'The server stopped before it finished.'} Please run it again.</p>
                  <button className="btn btn-primary" type="button" onClick={newAnalysis}>Start again</button>
                </div>
              )}

              {job.state === 'out_of_scope' && (
                <div className="card-flat result-msg">
                  <h2>This document may not be a system specification</h2>
                  <p>{job.reason || 'The scope check stopped this document.'}</p>
                  <p className="muted">The gap report still works on documents like this, and lists exactly the counts that are missing.</p>
                  <button className="btn btn-primary" type="button" onClick={() => { setJob(null); setGapsOnly(true); run({ gapsOnly: true }) }} disabled={!text.trim()}>
                    Make the gap report
                  </button>
                </div>
              )}

              {job.state === 'error' && (
                <div className="card-flat result-msg">
                  <h2>The analysis did not finish</h2>
                  <p>{ERROR_COPY[job.error_kind] || ERROR_COPY.crash}</p>
                  <details className="tech-details">
                    <summary>Technical details</summary>
                    <ul className="error-list">
                      {(job.errors || [job.error || 'Unknown error']).map((item) => <li key={item}>{item}</li>)}
                    </ul>
                    {job.kept_model && <p className="muted">Kept model: <span className="mono">{job.kept_model}</span></p>}
                  </details>
                  <button className="btn btn-primary" type="button" onClick={newAnalysis}>Try again</button>
                </div>
              )}

            </Workspace>
          )}
        </div>
      </section>
    </>
  )
}
