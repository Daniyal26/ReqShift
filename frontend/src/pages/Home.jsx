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

const applications = [
  ['welding', 'Robotic welding cells', 'If a transport vehicle is reassigned, can a robot still receive the raw part it needs?', 'Industrial welding equipment', 'SRS-4100 · WC-3', 'welding_cell.txt'],
  ['bottling', 'Bottling & packaging', 'If a filling head is removed for cleaning, which configurations can still complete a production run?', 'Filling and corking stations on a wine bottling line', 'SRS-7720 · BL-2', 'bottling_line.txt'],
  ['integration', 'Machine integration', 'Which controller goals depend on equipment that the specification allows to be absent?', 'Rows of machine tools in an industrial engineering laboratory', 'SRS-2085 · MAC-300', 'modular_assembly_cell.txt'],
]

// Figures from the two worked examples: the BL-2 sample report and the public OPTCL tender.
const figures = [
  ['16', 'Configurations checked', 'Every set-up the reviewed BL-2 model allows.'],
  ['4 of 16', 'Blocked', 'The controller cannot finish when no filling head is present.'],
  ['2', 'Critical gaps', 'Found in a 210-word bottling-line specification.'],
  ['18', 'Clarification questions', 'Written for an 83-page public substation tender.'],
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
  return <p className="ih-label">{children}</p>
}

function Action({ to, children, secondary = false, extra }) {
  return <NavLink to={to} extra={extra} className={`ih-action${secondary ? ' ih-secondary' : ''}`}>
    {children}<span aria-hidden="true">{secondary ? '↗' : '→'}</span>
  </NavLink>
}

function Hero() {
  return (
    <section className="ih-hero" aria-labelledby="industrial-title">
      <picture className="ih-hero-media">
        <source media="(max-width: 650px)" srcSet="/industrial/hero-small.webp" />
        <img src="/industrial/hero.webp" width="1560" height="1041" alt="" fetchPriority="high" decoding="async" />
      </picture>
      <div className="ih-hero-copy">
        <Label>The factory for engineering specifications.</Label>
        <h1 id="industrial-title">Find the gaps<br />before you build.</h1>
        <nav className="ih-chips" aria-label="Explore the example specifications">
          {applications.map(([key, title]) => <NavLink key={key} to="home" extra={`example-${key}`}>{title}</NavLink>)}
          <NavLink to="tenders">Tender clarifications</NavLink>
        </nav>
        <p>Turn engineering specifications into models you can check. Trace missing requirements to their source and see which machine configurations they could block.</p>
        <div className="ih-actions">
          <Action to="analyze">Analyse a specification</Action>
          <a className="ih-action ih-secondary" href={DEMO_BOOKING_URL} target="_blank" rel="noopener noreferrer">Book a demo<span aria-hidden="true">↗</span></a>
        </div>
      </div>
    </section>
  )
}

function Examples() {
  return (
    <section className="ih-strip" aria-label="Worked examples">
      <div className="ih-wrap">
        <Label>Worked examples</Label>
        <ul>
          {applications.map(([key, title, , , code]) => <li key={key}><NavLink to="home" extra={`example-${key}`}><small>{code}</small>{title}</NavLink></li>)}
          <li><NavLink to="tenders"><small>OPTCL · 83 pages</small>Substation tender</NavLink></li>
        </ul>
      </div>
    </section>
  )
}

function Ways() {
  return (
    <section className="ih-section">
      <div className="ih-wrap ih-block">
        <div className="ih-section-title">
          <Label>Two ways in</Label>
          <h2>One reading of the document. Two deliverables.</h2>
          <p>Review a specification before design starts, or turn a tender into the questions you need answered before the deadline.</p>
        </div>
        <div className="ih-ways">
          <article className="ih-way">
            <Photo name="problem" alt="A bottling plant seen from above: conveyors, crates and a filling station" className="ih-way-media" />
            <p className="ih-way-tag"><span>01</span> Engineering review</p>
            <div className="ih-way-copy">
              <h3>Find the missing quantity before it becomes a design assumption.</h3>
              <p>A gap report ranked by what each missing number can break, with the sentence and page behind every finding.</p>
              <div className="ih-way-links">
                <NavLink to="analyze">Open the workspace <span aria-hidden="true">→</span></NavLink>
                <NavLink to="how">How it works <span aria-hidden="true">→</span></NavLink>
              </div>
            </div>
          </article>
          <article className="ih-way ih-way-letter">
            <figure className="ih-letter">
              <figcaption><span>Clarification letter</span><span>OPTCL · p. 49</span></figcaption>
              <q>There must be redundant Inverter to feed power in case of one inverter fails.</q>
              <p>The specification does not state how many UPS inverters are required. The number given near it counts the single inverter that fails in the failover case, not the units themselves. Please confirm the number required.</p>
            </figure>
            <p className="ih-way-tag"><span>02</span> Tender clarifications</p>
            <div className="ih-way-copy">
              <h3>Your clarification questions, before the deadline.</h3>
              <p>Every count the tender never states, written up as a question to the customer with the section and page it refers to.</p>
              <div className="ih-way-links">
                <NavLink to="tenders">For tender teams <span aria-hidden="true">→</span></NavLink>
                <NavLink to="sample">See a sample analysis <span aria-hidden="true">→</span></NavLink>
              </div>
            </div>
          </article>
        </div>
        <dl className="ih-figures">
          {figures.map(([value, label, note]) => <div key={label}><dt>{label}</dt><dd><b>{value}</b><span>{note}</span></dd></div>)}
        </dl>
      </div>
    </section>
  )
}

function Capabilities() {
  return (
    <section className="ih-section" id="signal">
      <div className="ih-wrap ih-block">
        <div className="ih-section-title ih-title-row">
          <div><Label>The platform</Label><h2>From a source document to a checked configuration.</h2></div>
          <Action to="home" extra="workflow" secondary>Explore the walkthrough</Action>
        </div>
        <ol className="ih-process">
          <li>
            <div className="ih-stage-surface"><div className="ih-mock"><small>Source document · SRS-7720</small><h4>Bottling line specification</h4><p>“<mark>Multiple capping units</mark> may be fitted depending on throughput requirements.”</p><div className="ih-mock-foot"><span>§ 2.2 · Line composition</span><b>Range not stated</b></div></div></div>
            <div className="ih-feature-copy"><small>01 / Extract</small><h3>Read the specification.</h3><p>Turn technical text into a draft of the actors, goals and dependencies. See the sentence behind a missing count.</p></div>
          </li>
          <li>
            <div className="ih-stage-surface"><div className="ih-mock"><small>Engineering review · Sample bounds</small><h4>Equipment ranges</h4><table><thead><tr><th>Actor</th><th>Min</th><th>Max</th></tr></thead><tbody><tr><th>Capping unit</th><td>1</td><td>2</td></tr><tr><th>Pallet shuttle</th><td>1</td><td>2</td></tr></tbody></table><div className="ih-mock-foot">Supplied by the engineer, not by the source.</div></div></div>
            <div className="ih-feature-copy"><small>02 / Review</small><h3>Make the assumptions explicit.</h3><p>Compare the draft to the original clause. Correct unsupported interpretations and supply the operating ranges your team accepts.</p></div>
          </li>
          <li>
            <div className="ih-stage-surface"><div className="ih-mock"><small>GoalShift · BL-2 example</small><h4>Configuration check</h4><div className="ih-counts"><b>16 <small>checked</small></b><b>4 <small>blocked</small></b></div><div className="ih-mini-matrix" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} className={i < 4 ? 'blocked' : undefined}>{i < 4 ? '×' : '✓'}</i>)}</div></div></div>
            <div className="ih-feature-copy"><small>03 / Verify</small><h3>Check the consequences.</h3><p>The solver checks the reviewed model. In this example, a missing filling head keeps the controller from finishing the run.</p></div>
          </li>
        </ol>
      </div>
    </section>
  )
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

function Problem() {
  return (
    <section className="ih-section">
      <div className="ih-wrap ih-block">
        <div className="ih-panel ih-case">
          <div className="ih-case-copy">
            <Label>From the welding cell specification</Label>
            <h2>“The cell may operate with up to four welding robots.”</h2>
            <p>A maximum is clear. A minimum is not. Here’s what that looks like in a review.</p>
            <small>Field example 01 <span>Robotic welding cell / WC-3</span></small>
          </div>
          <SpecificationFinding />
        </div>
      </div>
    </section>
  )
}

function Walkthrough() {
  const [examplesRequested, setExamplesRequested] = useState(false)
  return (
    <section className="ih-section" id="workflow">
      <div className="ih-wrap ih-block">
        <div className="ih-section-title"><Label>Interactive walkthrough</Label><h2>Take a bottling line through review.</h2><p>Follow one requirement from its original sentence to the solver result. Choose a step or play the six-stage tour.</p></div>
        <EngineeringDemo />
        <details className="ih-examples" onToggle={(event) => {
          if (event.currentTarget.open) setExamplesRequested(true)
        }}>
          <summary>Try a source document in the workspace</summary>
          {examplesRequested && <LiveExampleStrip />}
        </details>
      </div>
    </section>
  )
}

function UseCases({ section, live }) {
  return (
    <section className="ih-section">
      <div className="ih-wrap ih-block">
        <div className="ih-section-title"><Label>Industrial applications</Label><h2>Different machines. Real design questions.</h2><p>Explore three example specifications to see how dependencies change from one system to the next.</p></div>
        <div className="ih-stories">
          {applications.map(([image, title, copy, alt, code, example]) => {
            const selected = section === `example-${image}`
            return (
              <article key={image} id={`example-${image}`} className={`ih-story${selected ? ' selected' : ''}`}>
                <Photo name={image} alt={alt} />
                <small>{code}</small>
                <h3>{title}{selected && <span className="rs-visually-hidden"> (selected)</span>}</h3>
                <p>{copy}</p>
                {live
                  ? <NavLink to="analyze" extra={{ example }}>Open this specification <span aria-hidden="true">→</span></NavLink>
                  : <NavLink to={image === 'bottling' ? 'home' : 'how'} extra={image === 'bottling' ? 'workflow' : undefined}>{image === 'bottling' ? 'Explore the walkthrough' : 'Explore the review method'} <span aria-hidden="true">→</span></NavLink>}
              </article>
            )
          })}
        </div>
        <a className="ih-credit-link" href="/industrial/credits.html">Photography credits ↗</a>
      </div>
    </section>
  )
}

function Evidence() {
  return (
    <section className="ih-section"><div className="ih-wrap ih-block">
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
    <section className="ih-section" id="report">
      <div className="ih-wrap ih-block ih-report">
        <div className="ih-proof-sheet"><a href={SAMPLE_REPORT} target="_blank" rel="noopener noreferrer" aria-label="Open the original two-page bottling-line sample PDF">
          <img src="/sample-report-cover.webp" width="953" height="1348" alt="First page of the BL-2 gap report, listing Capping Unit and Pallet Shuttle as critical gaps" loading="lazy" />
        </a><span>Page 01 / 02 · Original report</span></div>
        <div className="ih-text"><Label>Original sample report</Label><h2>See what makes it into the report.</h2>
          <p>Two critical gaps in a 210-word specification: the capping-unit count and the pallet-shuttle count. Each finding pairs a source sentence with a decision for the engineer.</p>
          <p>Page two shows what happened after the reader supplied both ranges: the controller is blocked in 4 of 16 configurations because a filling head can still be absent.</p>
          <div className="ih-actions">
            <a className="ih-action" href={SAMPLE_REPORT} target="_blank" rel="noopener noreferrer">Open the sample PDF <span aria-hidden="true">↗</span></a>
            <Action to="sample" secondary>Click through the analysis</Action>
          </div>
        </div>
      </div>
    </section>
  )
}

function Handling() {
  return (
    <section className="ih-section">
      <div className="ih-wrap ih-block">
        <div className="ih-panel ih-handling">
          <div><Label>Document handling</Label><h2>Know where your specification goes.</h2><Action to="security" secondary>Read the handling notes</Action></div>
          <ol><li><b>01 / Processing</b><p>The backend reads the document. Extraction uses the configured AI provider; credentials stay on the server.</p></li>
            <li><b>02 / Job state</b><p>Running jobs live in memory. The server can cache completed jobs on disk so a result can be recovered.</p></li>
            <li><b>03 / Deliverables</b><p>Downloading a report or explicitly saving a run is a separate action. No account is required in the workspace.</p></li></ol>
        </div>
      </div>
    </section>
  )
}

function StartReview({ live }) {
  const [draft, setDraft] = useState('')
  const { navigate } = useNavigation()
  return <section className="ih-section ih-close">
    <div className="ih-wrap ih-block">
      <div><Label>Start a review</Label><h2>What does your specification leave unanswered?</h2></div>
      {live ?
        <form className="ih-composer" onSubmit={(e) => { e.preventDefault(); navigate('analyze', draft.trim() ? { draft } : { input: 'file' }) }}>
          <label htmlFor="ih-draft">Start with a requirements excerpt</label>
          <textarea id="ih-draft" placeholder="Paste a clause from your engineering specification…" rows="3" value={draft} onChange={(e) => setDraft(e.target.value)} />
          <div><span>Review in the workspace before running analysis.</span><button className="ih-action" type="submit">Open workspace <span aria-hidden="true">→</span></button></div>
        </form> : <div className="ih-composer ih-sample-launch"><small>Worked example · Bottling line BL-2</small><p>Two missing equipment ranges. Sixteen configurations to check.</p><div><a className="ih-action ih-secondary" href={DEMO_BOOKING_URL} target="_blank" rel="noopener noreferrer">Book a demo <span aria-hidden="true">↗</span></a><a className="ih-action" href={SAMPLE_REPORT} target="_blank" rel="noopener noreferrer">Read the sample report <span aria-hidden="true">↗</span></a></div></div>}
    </div>
  </section>
}

export default function Home({ section }) {
  const live = useBackend().status === 'live'
  return (
    <div className="industrial-home">
      <Hero /><Examples /><Ways /><Capabilities /><Problem /><Walkthrough /><UseCases section={section} live={live} /><Evidence /><Report /><Handling />
      <section className="ih-section ih-faq"><div className="ih-wrap ih-block ih-two-col">
        <div><Label>FAQ</Label><h2>Before you start a review.</h2></div>
        <div>{faq.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
      </div></section>
      <StartReview live={live} />
    </div>
  )
}
