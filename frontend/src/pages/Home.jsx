import { useState } from 'react'
import { NavLink } from '../components.jsx'
import { DEMO_BOOKING_URL, SAMPLE_REPORT } from '../site.js'
import { LiveExampleStrip } from './Analyze.jsx'
import EngineeringDemo from './EngineeringDemo.jsx'
import './industrial-home.css'

// Verbatim from SRS-4100 Rev C, §4.2. An upper bound does not establish a minimum.
const robotQuote = 'The cell may operate with up to four welding robots.'
const faq = [
  ['What is ReqShift?', 'ReqShift analyses engineering requirements. It turns a specification into a draft goal model, identifies missing quantities, and checks what different equipment configurations would mean for that model. It does not monitor or control machines.'],
  ['Which documents can I analyse?', 'Use a PDF with selectable text, upload a plain-text or Markdown file, or paste a requirements excerpt into the workspace. Image-only scans need OCR first. For Word documents, export a PDF or paste the text.'],
  ['How does an analysis work?', 'A language model proposes actors, goals and dependencies from the text. Start with a gap report, inspect the source evidence, then supply missing counts. A solver can check the revised model without asking the language model to read the document again.'],
  ['Does AI make the final engineering decision?', 'No. The extraction is a proposal. Engineers decide which assumptions to accept, correct or reject. An unsupported interpretation needs a review decision, not a more confident explanation.'],
  ['What does the solver verify?', 'It tests whether the actors present in each allowed configuration can meet their goals under the model’s dependencies. A blocked configuration is a result about that model, not an observation from the production floor.'],
  ['Is a successful result a safety certification?', 'No. The result is limited to the rules, quantities and dependencies that were modelled. It cannot certify equipment, confirm regulatory compliance or replace physical validation.'],
  ['What happens to uploaded documents?', 'The backend reads the document and sends requirement text to the configured AI provider for extraction. Running jobs are held in memory; completed job snapshots can be cached on the server for recovery. A report download or an explicit save is a separate action.'],
]

function Photo({ name, alt, priority = false, ...props }) {
  return (
    <picture {...props}>
      <source media="(max-width: 650px)" srcSet={`/industrial/${name}-small.webp`} />
      <img src={`/industrial/${name}.webp`} alt={alt} loading={priority ? 'eager' : 'lazy'}
           fetchPriority={priority ? 'high' : undefined} decoding="async" />
    </picture>
  )
}

function Label({ children }) {
  return <p className="ih-label"><i aria-hidden="true" />{children}</p>
}

function Action({ to, children, secondary = false, extra }) {
  return <NavLink to={to} extra={extra} className={`ih-action${secondary ? ' ih-secondary' : ''}`}>
    {children}<span aria-hidden="true">{secondary ? '↗' : '→'}</span>
  </NavLink>
}

function SpecificationFinding() {
  const [source, setSource] = useState(false)
  return <div className="ih-finding">
    <header><span>Specification review</span><span>WC-3 · Rev C</span></header>
    <div className="ih-finding-body" key={source ? 'source' : 'finding'} id="ih-finding-detail">
      {source ? <>
        <span className="ih-flag">Source excerpt · §4.2</span>
        <strong>Cell composition</strong>
        <q>{robotQuote} Robots are removed from the cell for scheduled maintenance and for retooling between product variants, and the cell is expected to continue operating with a reduced complement.</q>
      </> : <>
        <span className="ih-flag">Open requirement</span>
        <strong>Minimum welding robot count</strong>
        <q>{robotQuote}</q>
        <div className="ih-bounds"><span>Max <b>4</b></span><span>Min <b>Not stated</b></span></div>
      </>}
    </div>
    <div className="ih-finding-foot"><small>SRS-4100 <span>/</span> §4.2</small>
      <button type="button" onClick={() => setSource(!source)} aria-controls="ih-finding-detail" aria-expanded={source}>
        {source ? 'Back to finding' : 'Read clause'} <span aria-hidden="true">{source ? '↶' : '↗'}</span>
      </button>
    </div>
  </div>
}

function Hero() {
  return (
    <section className="ih-hero" aria-labelledby="industrial-title">
      <div className="ih-wrap ih-hero-grid">
        <div className="ih-hero-copy">
          <Label>Engineering requirements analysis</Label>
          <h1 id="industrial-title">Find the gaps in your engineering specifications<span>.</span></h1>
          <p className="ih-tagline">The factory for engineering specifications.</p>
          <p>Trace missing requirements to the source and check which configurations they could block before commissioning.</p>
          <div className="ih-actions">
            <Action to="analyze">Analyse a specification</Action>
            <a className="ih-action ih-secondary" href={DEMO_BOOKING_URL} target="_blank" rel="noopener noreferrer">Book a demo<span aria-hidden="true">↗</span></a>
          </div>
        </div>
        <figure className="ih-hero-plate">
          <Photo name="hero" alt="Orange industrial robots spot-welding car bodies on an automotive assembly line" priority />
          <figcaption className="ih-plate-label"><span>Body shop</span> / Spot welding</figcaption>
          <SpecificationFinding />
        </figure>
      </div>
      <div className="ih-wrap ih-sequence" aria-label="Analysis sequence">
        <span><b>01</b> Technical specification</span><i /><span><b>02</b> Reviewed goal model</span><i /><span><b>03</b> Configuration check</span>
      </div>
    </section>
  )
}

function Problem() {
  return (
    <section className="ih-wrap ih-block ih-problem">
      <div className="ih-machine">
        <Photo name="problem" alt="Conveyors and crates crossing a brewery filling hall" />
        <div className="ih-extract"><small>Source excerpt · SRS-7720 / §2.2</small><q>The number of shuttles assigned to the line <mark>varies with plant scheduling.</mark></q></div>
      </div>
      <div className="ih-text">
        <Label>The engineering problem</Label>
        <h2>The equipment is specified. The quantity isn’t.</h2>
        <p>On bottling line BL-2, a controller can only count a crate as removed when a pallet shuttle confirms collection. The specification never says how many shuttles must be available.</p>
        <p>That’s a design decision hiding in an ordinary sentence. If the model permits zero shuttles, the controller can be present without being able to finish its run.</p>
      </div>
    </section>
  )
}

function Capabilities() {
  return (
    <section className="ih-capabilities" id="signal">
      <div className="ih-wrap ih-block">
        <div className="ih-section-title"><div><Label>Inside ReqShift</Label><h2>From a clause to a configuration.</h2></div><p>Four steps keep the source, the engineer’s decisions and the solver’s conclusions distinct.</p></div>
        <ol className="ih-process">
          <li><div className="ih-mini ih-paper" aria-hidden="true"><span>§ 2.2</span><i /><i /><i /></div><small>01 / Read</small><h3>Structure the text.</h3><p>Extract actors, goals and dependencies while retaining the supporting sentences.</p></li>
          <li><div className="ih-mini ih-gap-mini" aria-hidden="true"><q>Multiple capping units</q><span>Range: not stated</span></div><small>02 / Find gaps</small><h3>Expose missing counts.</h3><p>See which limits the document leaves open and which other actors depend on them.</p></li>
          <li><div className="ih-mini ih-range" aria-hidden="true"><span>Min <b>1</b></span><i>—</i><span>Max <b>2</b></span></div><small>03 / Review</small><h3>Set the assumptions.</h3><p>Check the draft against the evidence. Keep what is supported, correct the counts and challenge the rest.</p></li>
          <li><div className="ih-mini ih-matrix" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} className={i < 4 ? 'is-blocked' : ''} />)}</div><small>04 / Verify</small><h3>Check the consequences.</h3><p>Test the reviewed model with the solver. See which configurations meet their goals and why others are blocked.</p></li>
        </ol>
      </div>
    </section>
  )
}

function Walkthrough() {
  const [examplesRequested, setExamplesRequested] = useState(false)
  return (
    <section className="ih-wrap ih-block" id="workflow">
      <div className="ih-section-title"><div><Label>Product walkthrough</Label><h2>Follow a specification through review.</h2></div><p>Inspect a worked example step by step. Every number belongs to the example, not to an estimate of your plant.</p></div>
      <EngineeringDemo />
      <details className="ih-examples" onToggle={(event) => {
        if (event.currentTarget.open) setExamplesRequested(true)
      }}>
        <summary>Try a source document in the workspace</summary>
        {examplesRequested && <LiveExampleStrip />}
      </details>
    </section>
  )
}

const applications = [
  ['welding', 'Robotic welding cells', 'If a transport vehicle is reassigned, can a robot still receive the raw part it needs?', 'Industrial welding equipment'],
  ['bottling', 'Bottling & packaging', 'If a filling head is removed for cleaning, which configurations can still complete a production run?', 'Filling and corking stations on a wine bottling line'],
  ['integration', 'Machine integration', 'Which controller goals depend on equipment that the specification allows to be absent?', 'Rows of machine tools in an industrial engineering laboratory'],
]

function UseCases() {
  return (
    <section className="ih-apps">
      <div className="ih-wrap ih-block">
        <div className="ih-section-title"><div><Label>Industrial applications</Label><h2>Questions worth asking before integration.</h2></div><p>Example applications for a requirements review, not customer case studies.</p></div>
        <div className="ih-atlas">{applications.map(([image, title, copy, alt], i) => <article key={image}>
          <Photo name={image} alt={alt} />
          <div><small>Application / 0{i + 1}</small><h3>{title}</h3><p>{copy}</p></div>
        </article>)}</div>
        <a className="ih-credit-link" href="/industrial/credits.html">Photography credits ↗</a>
      </div>
    </section>
  )
}

function Evidence() {
  return (
    <section className="ih-wrap ih-block ih-two-col">
      <div><Label>Engineering confidence</Label><h2>A proof about a model is not a fact about a machine.</h2></div>
      <dl className="ih-evidence">
        <div><dt>Source evidence</dt><dd>A quote and, where available, a PDF page let you check what the specification actually says.</dd></div>
        <div><dt>Human judgement</dt><dd>The extracted model is a draft. Inspect its assumptions and supply the quantities your team is prepared to stand behind.</dd></div>
        <div><dt>Solver findings</dt><dd>The solver checks the model it receives. Findings that rest on unsupported assumptions can be marked unconfirmed rather than presented as defects in the document.</dd></div>
      </dl>
    </section>
  )
}

function Report() {
  return (
    <section className="ih-report-band" id="report">
      <div className="ih-wrap ih-block ih-report">
        <div className="ih-proof-sheet"><a href={SAMPLE_REPORT} target="_blank" rel="noopener noreferrer" aria-label="Open the original two-page bottling-line sample PDF">
          <img src="/sample-report-cover.webp" width="953" height="1348" alt="First page of the BL-2 gap report, listing Capping Unit and Pallet Shuttle as critical gaps" loading="lazy" />
        </a><span>Page 01 / 02 · Original report</span></div>
        <div className="ih-text"><Label>Sample deliverable</Label><h2>Read the bottling-line gap report.</h2>
          <p>Two critical gaps in a 210-word specification: the capping-unit count and the pallet-shuttle count. Each finding pairs a source sentence with a decision for the engineer.</p>
          <p>Page two shows what happened after the reader supplied both ranges: the controller is blocked in 4 of 16 configurations because a filling head can still be absent.</p>
          <a className="ih-action" href={SAMPLE_REPORT} target="_blank" rel="noopener noreferrer">Open the sample PDF <span aria-hidden="true">↗</span></a>
        </div>
      </div>
    </section>
  )
}

function Handling() {
  return (
    <section className="ih-wrap ih-block ih-handling">
      <div><Label>Document handling</Label><h2>Know where your specification goes.</h2><NavLink to="security" className="ih-text-link">Read the handling notes <span aria-hidden="true">→</span></NavLink></div>
      <ol><li><b>01 / Processing</b><p>The backend reads the document. Extraction uses the configured AI provider; credentials stay on the server.</p></li>
        <li><b>02 / Job state</b><p>Running jobs live in memory. The server can cache completed jobs on disk so a result can be recovered.</p></li>
        <li><b>03 / Deliverables</b><p>Downloading a report or explicitly saving a run is a separate action. No account is required in the workspace.</p></li></ol>
    </section>
  )
}

export default function Home() {
  return (
    <div className="industrial-home">
      <Hero /><Problem /><Capabilities /><Walkthrough /><UseCases /><Evidence /><Report /><Handling />
      <section className="ih-faq"><div className="ih-wrap ih-block ih-two-col">
        <div><Label>Common questions</Label><h2>Before you analyse a specification.</h2></div>
        <div>{faq.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
      </div></section>
      <section className="ih-close"><div className="ih-wrap ih-block"><Label>Start a requirements review</Label><h2>Find the gaps before your next engineering decision.</h2><p>Bring a technical specification. See what it leaves unanswered.</p><Action to="analyze">Analyse a specification</Action></div></section>
    </div>
  )
}
