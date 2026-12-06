import { useState } from 'react'
import { NavLink } from '../components.jsx'
import { DEMO_BOOKING_URL, SAMPLE_REPORT } from '../site.js'
import { LiveExampleStrip } from './Analyze.jsx'
import EngineeringDemo from './EngineeringDemo.jsx'
import SpecificationField from './SpecificationField.jsx'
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
      <div className="ih-hero-stage">
        <SpecificationField />
        <div className="ih-datum" aria-hidden="true"><span>Fig. 01 / Source clauses</span><span>Configuration space / Out</span></div>
        <div className="ih-hero-copy">
          <Label>Engineering requirements analysis</Label>
          <h1 id="industrial-title">The factory for <span>engineering specifications.</span></h1>
          <p>Find missing requirements in engineering documents. Trace each gap to its source and check which machine configurations it could block.</p>
          <div className="ih-actions">
            <Action to="analyze">Analyse a specification</Action>
            <a className="ih-action ih-secondary" href={DEMO_BOOKING_URL} target="_blank" rel="noopener noreferrer">Book a demo<span aria-hidden="true">↗</span></a>
          </div>
        </div>
      </div>
      <div className="ih-index">
        <p>Explore the engineering examples</p>
        <div>{applications.map(([image, title], i) => <NavLink key={image} to="home" extra={`example-${image}`}><small>0{i+1}</small>{title}<span aria-hidden="true">↘</span></NavLink>)}</div>
      </div>
    </section>
  )
}

function Problem() {
  return (
    <section className="ih-problem">
      <div className="ih-wrap ih-block">
        <Label>01 / The missing requirement</Label>
        <h2>A specification can name every machine. <span>And still leave the system undefined.</span></h2>
        <div className="ih-case">
          <figure><Photo name="hero" alt="Robotic arms spot-welding a car body on an automotive assembly line" />
            <figcaption>Field example 01 <span>Robotic welding cell / WC-3</span></figcaption>
          </figure>
          <div className="ih-case-panel"><SpecificationFinding /></div>
        </div>
        <div className="ih-case-foot"><p>Four robots is a maximum. How many must stay online during retooling?</p><NavLink to="how">How the review works <span aria-hidden="true">↗</span></NavLink></div>
      </div>
    </section>
  )
}

function Capabilities() {
  return (
    <section className="ih-capabilities" id="signal">
      <div className="ih-wrap ih-block">
        <Label>02 / Method</Label>
        <div className="ih-section-title"><h2>From the written clause <span>to a checkable model.</span></h2><p>Keep three things distinct: what the document says, what the engineer decides and what the solver proves.</p></div>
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
      <Label>03 / Interactive walkthrough</Label>
      <div className="ih-section-title"><h2>Inside a bottling-line review. <span>One document, six steps.</span></h2><p>Follow the BL-2 specification from a source sentence to sixteen possible configurations. Select a step or play the tour.</p></div>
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
        <Label>04 / Application index</Label>
        <div className="ih-section-title"><h2>Different machines. <span>The same question of dependency.</span></h2><p>Three examples of the questions an engineering team can ask before integration.</p></div>
        <div className="ih-atlas">{applications.map(([image, title, copy, alt], i) => <article id={`example-${image}`} key={image}>
          <Photo name={image} alt={alt} />
          <div><small>Fig. 0{i + 1} / Example application</small><h3>{title}</h3><p>{copy}</p></div>
        </article>)}</div>
        <a className="ih-credit-link" href="/industrial/credits.html">Photography credits ↗</a>
      </div>
    </section>
  )
}

function Evidence() {
  return (
    <section className="ih-confidence"><div className="ih-wrap ih-block">
      <Label>05 / Evidence chain</Label>
      <h2>A proof about a model <span>isn’t a fact about a machine.</span></h2>
      <dl className="ih-evidence">
        <div><dt><small>01 / Document</small>Source evidence</dt><dd>Start with the exact sentence and, when available, the PDF page that supports it.</dd></div>
        <div><dt><small>02 / Engineer</small>Reviewed assumptions</dt><dd>The extracted model is a draft. Check it and supply the quantities your team can stand behind.</dd></div>
        <div><dt><small>03 / Solver</small>Model results</dt><dd>A configuration can be blocked in the model without proving a defect in the plant. Unsupported assumptions stay visible.</dd></div>
      </dl>
    </div></section>
  )
}

function Report() {
  return (
    <section className="ih-report-band" id="report">
      <div className="ih-wrap ih-block ih-report">
        <div className="ih-proof-sheet"><a href={SAMPLE_REPORT} target="_blank" rel="noopener noreferrer" aria-label="Open the original two-page bottling-line sample PDF">
          <img src="/sample-report-cover.webp" width="953" height="1348" alt="First page of the BL-2 gap report, listing Capping Unit and Pallet Shuttle as critical gaps" loading="lazy" />
        </a><span>Page 01 / 02 · Original report</span></div>
        <div className="ih-text"><Label>06 / Sample deliverable</Label><h2>See what makes it <span>into the report.</span></h2>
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
      <div><Label>07 / Document handling</Label><h2>Know where your <span>specification goes.</span></h2><NavLink to="security" className="ih-text-link">Read the handling notes <span aria-hidden="true">→</span></NavLink></div>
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
        <div><Label>08 / FAQ</Label><h2>Before you <span>start a review.</span></h2></div>
        <div>{faq.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
      </div></section>
      <section className="ih-close"><Photo name="problem" alt="Conveyors crossing a bottling hall" /><div className="ih-wrap ih-block"><Label>Start a requirements review</Label><h2>What does your next specification leave unanswered?</h2><Action to="analyze">Analyse a specification</Action></div></section>
    </div>
  )
}
