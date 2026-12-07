import { useEffect, useState } from 'react'
import { NavLink } from '../components.jsx'
import { useNavigation } from '../navigation.js'
import Workspace from './analyze/Workspace.jsx'
import '../workspace.css'

// Downloads prepared from the same analysis with `export.py`, served from public/.
const PREPARED = {
  pdf: '/sample-report.pdf',
  docx: '/sample-report.docx',
  'letter-docx': '/sample-clarification-letter.docx',
  'letter-pdf': '/sample-clarification-letter.pdf',
}

function save(href, name) {
  const link = document.createElement('a')
  link.href = href
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
}

/**
 * The real results workspace on a saved analysis of a short example specification.
 * It needs no backend, so it works on the public website: everything is clickable,
 * and the few steps that need the solver server say so instead of failing.
 */
export default function SamplePage() {
  const { navigate } = useNavigation()
  const [job, setJob] = useState(null)
  const [error, setError] = useState('')
  const [note, setNote] = useState('')

  useEffect(() => {
    fetch('/sample-job.json').then((r) => (r.ok ? r.json() : Promise.reject(new Error('missing'))))
      .then(setJob).catch(() => setError('The sample could not be loaded. Please reload the page.'))
  }, [])

  const download = (format, extras) => {
    if (format === 'md') {
      const url = URL.createObjectURL(new Blob([job.gaps_markdown || ''], { type: 'text/markdown' }))
      save(url, 'ReqShift_sample_report.md')
      setTimeout(() => URL.revokeObjectURL(url), 2000)
      setNote('Saved ReqShift_sample_report.md')
      return
    }
    const href = PREPARED[format]
    if (!href) { setNote('That download is available in the pilot.'); return }
    const edited = extras?.questions?.some((q) => q.include === false) || extras?.fixes?.length
    save(href, href.slice(1))
    setNote(edited
      ? `Saved ${href.slice(1)}. This is the prepared sample; in the pilot the download includes your edits.`
      : `Saved ${href.slice(1)}`)
  }

  return (
    <section className="block workspace-block ws sample-page" style={{ paddingTop: 28 }}>
      <div className="wrap wrap-wide">
        <div className="sample-banner">
          <div>
            <b>Sample analysis</b> of a short example specification: a bottling line with four kinds of machine.
            Click through every section. Your edits stay in this browser.
          </div>
          <div className="sample-actions">
            <NavLink to="tenders" className="btn btn-secondary btn-sm">For tender teams</NavLink>
            <NavLink to="pricing" className="btn btn-primary btn-sm">Request a pilot</NavLink>
          </div>
        </div>
        {error && <div className="alert alert-bad show">{error}</div>}
        {!job && !error && <p className="muted"><span className="spin tiny" /> Loading the sample…</p>}
        {job && (
          <Workspace
            job={job}
            finished
            staticMode
            proof={null}
            setProof={() => {}}
            onDownload={download}
            downloading=""
            downloadNote={note}
            onProofChange={() => {}}
            onNew={() => navigate('analyze')}
          />
        )}
      </div>
    </section>
  )
}
