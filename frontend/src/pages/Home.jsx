import { useState } from 'react'
import { NavLink } from '../components.jsx'
import { DEMO_BOOKING_URL, SAMPLE_REPORT, useBackend } from '../site.js'
import { useNavigation } from '../navigation.js'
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

function Photo({ name, alt, ...props }) {
  return (
    <picture {...props}>
      <source media="(max-width: 650px)" srcSet={`/industrial/${name}-small.webp`} />
      <img src={`/industrial/${name}.webp`} alt={alt} loading="lazy" decoding="async" />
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
        <div className="ih-studio"><img width="760" height="620" src="/industrial/model-studio.svg" fetchPriority="high" alt="An illustrated model workshop turns source documents into checked configurations." /></div>
        <div className="ih-hero-copy">
          <Label>The factory for engineering specifications.</Label>
          <h1 id="industrial-title">Find the gaps<br />before you build.</h1>
          <p>Turn engineering specifications into models you can check. Trace missing requirements to their source and see which machine configurations they could block.</p>
          <div className="ih-actions">
            <Action to="analyze">Analyse a specification</Action>
            <a className="ih-action ih-secondary" href={DEMO_BOOKING_URL} target="_blank" rel="noopener noreferrer">Book a demo<span aria-hidden="true">↗</span></a>
          </div>
        </div>
      </div>
      <div className="ih-index">
        <p>Explore the example specifications</p>
        <div>{applications.map(([image, title], i) => <NavLink key={image} to="home" extra={`example-${image}`}><IndustryMark index={i}/>{title}</NavLink>)}</div>
      </div>
    </section>
  )
}

function IndustryMark({index}) {
  const paths = [
    'M3 21h11M6 20l2-6 6-4-4-4 3-3 6 6-1 4-6 4-1 3M17 7l3-3 2 2-3 3',
    'M4 20h17M5 17v-6l2-3V4h3v4l2 3v6zM15 17v-5l1-2V7h3v3l1 2v5z',
    'M2 20V9l6 3V7l7 4V4h4l2 16zM6 16h1m3 0h1m4 0h1',
  ]
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[index]}/></svg>
}

function Problem() {
  return (
    <section className="ih-problem">
      <div className="ih-wrap ih-block">
        <Label>From the welding cell specification</Label>
        <h2>“The cell may operate with up to four welding robots.”</h2>
        <p className="ih-problem-caption">A maximum is clear. A minimum is not. Here’s what that looks like in a review.</p>
        <div className="ih-case">
          <figure><Photo name="hero" alt="Robotic arms spot-welding a car body on an automotive assembly line" />
            <figcaption>Field example 01 <span>Robotic welding cell / WC-3</span></figcaption>
          </figure>
          <div className="ih-case-panel"><SpecificationFinding /></div>
        </div>
      </div>
    </section>
  )
}

function Capabilities() {
  return (
    <section className="ih-capabilities" id="signal">
      <div className="ih-wrap ih-block">
        <div className="ih-section-title"><Label>The platform</Label><h2>From a source document to a checked configuration.</h2><Action to="home" extra="workflow">Explore the walkthrough</Action></div>
        <ol className="ih-process">
          <li><div className="ih-stage-surface ih-read"><div className="ih-mock"><small>Source document · SRS-7720</small><h4>Bottling line specification</h4><p>“<mark>Multiple capping units</mark> may be fitted depending on throughput requirements.”</p><div className="ih-mock-foot"><span>§ 2.2 · Line composition</span><b>Range not stated</b></div></div></div><div className="ih-feature-copy"><small>01 / Extract</small><h3>Read the specification.</h3><p>Turn technical text into a draft of the actors, goals and dependencies. See the sentence behind a missing count.</p></div></li>
          <li><div className="ih-stage-surface ih-review"><div className="ih-mock"><small>Engineering review · Sample bounds</small><h4>Equipment ranges</h4><table><thead><tr><th>Actor</th><th>Min</th><th>Max</th></tr></thead><tbody><tr><th>Capping unit</th><td>1</td><td>2</td></tr><tr><th>Pallet shuttle</th><td>1</td><td>2</td></tr></tbody></table><div className="ih-mock-foot">Supplied by the engineer, not by the source.</div></div></div><div className="ih-feature-copy"><small>02 / Review</small><h3>Make the assumptions explicit.</h3><p>Compare the draft to the original clause. Correct unsupported interpretations and supply the operating ranges your team accepts.</p></div></li>
          <li><div className="ih-stage-surface ih-verify"><div className="ih-mock"><small>GoalShift · BL-2 example</small><h4>Configuration check</h4><div className="ih-counts"><b>16 <small>checked</small></b><b>4 <small>blocked</small></b></div><div className="ih-mini-matrix" aria-hidden="true">{Array.from({length:16},(_,i)=><i key={i}>{i<4?'×':'✓'}</i>)}</div></div></div><div className="ih-feature-copy"><small>03 / Verify</small><h3>Check the consequences.</h3><p>The solver checks the reviewed model. In this example, a missing filling head keeps the controller from finishing the run.</p></div></li>
        </ol>
      </div>
    </section>
  )
}

function Walkthrough() {
  const [examplesRequested, setExamplesRequested] = useState(false)
  return (
    <section className="ih-wrap ih-block" id="workflow">
      <div className="ih-section-title"><Label>Interactive walkthrough</Label><h2>Take a bottling line through review.</h2><p>Follow one requirement from its original sentence to the solver result. Choose a step or play the six-stage tour.</p></div>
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
  ['welding', 'Robotic welding cells', 'If a transport vehicle is reassigned, can a robot still receive the raw part it needs?', 'Industrial welding equipment', 'SRS-4100 · WC-3', 'welding_cell.txt'],
  ['bottling', 'Bottling & packaging', 'If a filling head is removed for cleaning, which configurations can still complete a production run?', 'Filling and corking stations on a wine bottling line', 'SRS-7720 · BL-2', 'bottling_line.txt'],
  ['integration', 'Machine integration', 'Which controller goals depend on equipment that the specification allows to be absent?', 'Rows of machine tools in an industrial engineering laboratory', 'SRS-2085 · MAC-300', 'modular_assembly_cell.txt'],
]

function UseCases({ section, live }) {
  const selected = Math.max(0, applications.findIndex(([key]) => `example-${key}` === section))
  const [image, title, copy, alt, code, example] = applications[selected]
  return (
    <section className="ih-apps">
      <div className="ih-wrap ih-block">
        <div className="ih-section-title"><Label>Industrial applications</Label><h2>Different machines. Real design questions.</h2><p>Explore three example specifications to see how dependencies change from one system to the next.</p></div>
        <div id={`example-${image}`} className="ih-gallery">
          <nav className="ih-picker" aria-label="Choose an example application">{applications.map(([key,label],i)=><NavLink key={key} to="home" extra={`example-${key}`} className={i===selected?'selected':undefined}><IndustryMark index={i}/>{label}{i===selected && <span className="rs-visually-hidden"> (selected)</span>}</NavLink>)}</nav>
          <article className={`ih-story ih-story-${image}`} key={image}>
            <div className="ih-story-copy"><small>{code}</small><h3>{title}</h3><p>{copy}</p>{live
              ? <NavLink to="analyze" extra={{example}}>Open this specification <span aria-hidden="true">→</span></NavLink>
              : <NavLink to={image==='bottling'?'home':'how'} extra={image==='bottling'?'workflow':undefined}>{image==='bottling'?'Explore the walkthrough':'Explore the review method'} <span aria-hidden="true">→</span></NavLink>}</div>
            <Photo name={image} alt={alt} />
          </article>
        </div>
        <a className="ih-credit-link" href="/industrial/credits.html">Photography credits ↗</a>
      </div>
    </section>
  )
}

function Evidence() {
  return (
    <section className="ih-confidence"><div className="ih-wrap ih-block">
      <div className="ih-section-title"><Label>Evidence chain</Label><h2>Know what the analysis actually proves.</h2></div>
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
        <div className="ih-text"><Label>Original sample report</Label><h2>See what makes it into the report.</h2>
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

function StartReview({live}) {
  const [draft,setDraft] = useState('')
  const { navigate } = useNavigation()
  return <section className="ih-close">
    <div className="ih-end-art ih-end-source" aria-hidden="true"><i/><i/><i/></div>
    <div className="ih-end-art ih-end-result" aria-hidden="true">{Array.from({length:16},(_,i)=><i key={i}/>)}</div>
    <div className="ih-wrap ih-block">
    <Label>Start a review</Label><h2>What does your specification leave unanswered?</h2>
    {live ?
      <form className="ih-composer" onSubmit={e=>{e.preventDefault(); navigate('analyze',draft.trim()?{draft}:{input:'file'})}}>
        <label htmlFor="ih-draft">Start with a requirements excerpt</label>
        <textarea id="ih-draft" placeholder="Paste a clause from your engineering specification…" rows="2" value={draft} onChange={e=>setDraft(e.target.value)}/>
        <div><span>Review in the workspace before running analysis.</span><button className="ih-action" type="submit">Open workspace <span aria-hidden="true">↗</span></button></div>
      </form> : <div className="ih-composer ih-sample-launch"><small>Worked example · Bottling line BL-2</small><p>Two missing equipment ranges. Sixteen configurations to check.</p><div><a href={DEMO_BOOKING_URL} target="_blank" rel="noopener noreferrer">Book a demo ↗</a><a className="ih-action" href={SAMPLE_REPORT} target="_blank" rel="noopener noreferrer">Read the sample report ↗</a></div></div>}
  </div></section>
}

export default function Home({section}) {
  const live = useBackend().status === 'live'
  return (
    <div className="industrial-home">
      <Hero /><Capabilities /><Problem /><Walkthrough /><UseCases section={section} live={live}/><Evidence /><Report /><Handling />
      <section className="ih-faq"><div className="ih-wrap ih-block ih-two-col">
        <div><Label>FAQ</Label><h2>Before you start a review.</h2></div>
        <div>{faq.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
      </div></section>
      <StartReview live={live} />
    </div>
  )
}
