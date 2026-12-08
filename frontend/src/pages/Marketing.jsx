import { ArrowIcon, NavLink } from '../components.jsx'
import { CONTACT_EMAIL, DEMO_BOOKING_URL, SAMPLE_REPORT } from '../site.js'

export { default as HomePage } from './Home.jsx'

function Label({ children }) {
  return <p className="rs-label">{children}</p>
}

function SampleLink({ children = 'Read the sample report', primary = false }) {
  return (
    <a className={primary ? 'rs-button rs-button-primary' : 'rs-text-link'} href={SAMPLE_REPORT} target="_blank" rel="noopener">
      {children} <span className="rs-format">PDF</span>
    </a>
  )
}

function PageIntro({ label, title, children, actions, aside, tone }) {
  return (
    <section className={`rs-intro rs-tone-${tone}`}>
      <div className="rs-container rs-intro-inner">
        <div className="rs-intro-summary">
          <Label>{label}</Label>
          <h1>{title}</h1>
          <p className="rs-intro-copy">{children}</p>
          {actions && <div className="rs-inline-actions">{actions}</div>}
        </div>
        <div className="rs-intro-aside">{aside}</div>
      </div>
    </section>
  )
}

function Ledger({ label, title, children, rows }) {
  return (
    <section className="rs-section">
      <div className="rs-container rs-ledger">
        <div className="rs-ledger-heading">
          <Label>{label}</Label>
          <h2>{title}</h2>
          {children}
        </div>
        <ol className="rs-rows">
          {rows.map(([heading, copy], i) => (
            <li key={heading}>
              <span className="rs-row-number" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <div><h3>{heading}</h3><p>{copy}</p></div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function Related({ label, children }) {
  return (
    <div className="rs-related">
      <div className="rs-container rs-related-inner"><span>{label}</span>{children}</div>
    </div>
  )
}

function SourceNote() {
  return (
    <figure className="rs-source-note">
      <figcaption><span className="rs-doc-title"><PageGlyph /> Source excerpt</span><span>SRS-7720 · Rev A</span></figcaption>
      <blockquote>“<mark>Multiple</mark> capping units may be fitted depending on throughput requirements.”</blockquote>
      <div className="rs-annotation">
        <span className="rs-label">Review question</span>
        <p>Can the line run with no capping unit? What is the maximum fitted at once?</p>
      </div>
    </figure>
  )
}

function PageGlyph() {
  return <svg width="20" height="22" viewBox="0 0 20 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 2h8l6 6v14H3zM11 2v6h6M6.5 12.5h7m-7 4h5" />
  </svg>
}

function ProcessingNote() {
  return <div className="rs-processing-note">
    <div className="rs-mini-header"><span className="rs-doc-title"><PageGlyph /> Processing map</span></div>
    <div className="rs-processing-flow">
      <div className="rs-flow-node"><strong>Browser</strong><small>Document or text</small></div>
      <div className="rs-flow-arrow" aria-hidden="true"><ArrowIcon /></div>
      <div className="rs-flow-node"><strong>Backend</strong><small>Extract and check</small></div>
    </div>
    <p><span className="rs-dot" aria-hidden="true" />Live extraction also uses the configured AI service.</p>
  </div>
}

function ReviewRoles() {
  return <div className="rs-review-note">
    <p className="rs-mini-header">Who does what?</p>
    <dl className="rs-roles">
      <div><dt><i className="rs-role-shape" aria-hidden="true" />Language model</dt><dd>Read</dd></div>
      <div><dt><i className="rs-role-shape" aria-hidden="true" />Engineer</dt><dd>Decide</dd></div>
      <div><dt><i className="rs-role-shape" aria-hidden="true" />Solver</dt><dd>Check</dd></div>
    </dl>
  </div>
}

export function HowPage() {
  return (
    <div className="rs-public">
      <PageIntro label="How it works" tone="method" title="From a clause to a checkable model." aside={<SourceNote />}
        actions={<SampleLink primary />}>
        A specification can say what a component does without saying how many must be present. Follow that distinction through the bottling line example.
      </PageIntro>
      <Ledger label="Review sequence" title="What happens to the clause" rows={[
        ['Read the source', 'Start with a text-based PDF, a text file or pasted requirements. For PDFs, ReqShift keeps page text so a matched quotation can point back to its page.'],
        ['Expose the missing quantity', 'The AI drafts components, goals and dependencies. The audit checks the draft against the text. “Multiple” is evidence that capping units exist, not a stated operating range.'],
        ['Supply the engineering decision', 'The gap report names the missing bounds and the component that depends on them. In the sample, the reader supplies one to two capping units and one to two pallet shuttles.'],
        ['Check the revised model', 'The solver reruns on the edited model without another AI call. In the sample, a controller can still be blocked when no filling head is present. The result is about that model and those bounds.'],
      ]} />
      <Related label="Try the workflow"><NavLink to="analyze" className="rs-text-link">Analyse a specification <ArrowIcon /></NavLink></Related>
    </div>
  )
}

export function SecurityPage() {
  return (
    <div className="rs-public">
      <PageIntro label="Security" tone="security" title="Where your specification goes." aside={<ProcessingNote />}
        actions={<NavLink className="rs-text-link" to="privacy">Read the privacy notes <ArrowIcon /></NavLink>}>
        Your document passes through three places: your browser, the ReqShift server and, for the reading step, Anthropic&apos;s Claude model. Each handles a different part of the review.
      </PageIntro>
      <section className="rs-section">
        <div className="rs-container rs-path-section">
          <div className="rs-section-heading"><Label>Document handling</Label><h2>The processing path</h2></div>
          <ol className="rs-path">
            <li><span className="rs-path-id">01 / Browser</span><h3>Submit a document</h3><p>The browser sends the PDF to the backend for text extraction, or sends the requirements text when you start a run.</p></li>
            <li><span className="rs-path-id">02 / Extraction</span><h3>Draft and audit</h3><p>The server sends the document&apos;s text to Anthropic&apos;s API to draft the parts and how they depend on each other. Anthropic does not train its models on data sent through its commercial API.</p></li>
            <li><span className="rs-path-id">03 / Solver</span><h3>Check the model</h3><p>The backend runs the solver against the model. Rechecking the quantities you supply does not send them to a language model.</p></li>
          </ol>
        </div>
      </section>
      <Ledger label="Storage" title="What remains after a run" rows={[
        ['How long', 'On the hosted pilot, the uploaded PDF and the analysis are deleted automatically after 30 days. Delete this analysis removes them at once, with everything built from them.'],
        ['Who can see it', 'Each pilot customer has an access code. An analysis belongs to the code that started it; any other code gets “not found”. The ReqShift team does not open documents unless you ask for support.'],
        ['In your browser', 'Your edits to questions and fixes, the last analysis you opened and your access code stay in your own browser storage.'],
        ['On-premise', 'If you cannot upload at all, ReqShift can run inside your own network, where only the call to the AI model leaves it.'],
      ]} />
      <Related label="Data handling"><NavLink to="privacy" className="rs-text-link">Read the privacy notes <ArrowIcon /></NavLink></Related>
    </div>
  )
}

function PilotBrief() {
  return (
    <aside className="rs-brief" aria-label="Sample pilot deliverable">
      <div className="rs-brief-heading"><span className="rs-doc-title"><PageGlyph /> Example deliverable</span><span className="rs-doc-mark">2-page PDF</span></div>
      <h2>Bottling line gap report</h2>
      <p>Two missing equipment ranges, the clauses behind them, and a second check with the reader’s numbers.</p>
      <dl>
        <div><dt>Input</dt><dd>Control requirements</dd></div>
        <div><dt>Review</dt><dd>Equipment operating bounds</dd></div>
      </dl>
      <SampleLink />
    </aside>
  )
}

export function PricingPage() {
  return (
    <div className="rs-public">
      <PageIntro label="Pilot" tone="pilot" title="Plan a review around one document." aside={<PilotBrief />}
        actions={<>
          <a className="rs-button rs-button-primary" href={DEMO_BOOKING_URL} target="_blank" rel="noopener">Book a demo <span aria-hidden="true">↗</span></a>
          {CONTACT_EMAIL && <a className="rs-text-link" href={`mailto:${CONTACT_EMAIL}?subject=ReqShift%20pilot`}>Discuss a pilot <ArrowIcon /></a>}
        </>}>
        Choose a specification your team knows. Use the gap report to decide which quantities need a written requirement and who can supply them.
      </PageIntro>
      <Ledger label="Pilot scope" title="Bring the people behind the numbers" rows={[
        ['Choose a bounded system', 'A machine cell, production line or charging site is a useful starting point. Use a document you have permission to process; an anonymised revision is enough.'],
        ['Review the quoted evidence', 'Read the missing quantities alongside the original clauses. A process owner can distinguish an unstated requirement from a range deliberately left open.'],
        ['Recheck the decisions', 'Supply agreed bounds and rerun the model. Review the resulting configurations before changing the specification or commissioning tests.'],
      ]} />
      <Related label="Before sharing a file"><NavLink to="security" className="rs-text-link">See how documents are handled <ArrowIcon /></NavLink></Related>
    </div>
  )
}

export function AboutPage() {
  return (
    <div className="rs-public">
      <PageIntro label="About ReqShift" tone="about" title="Engineering review starts with the missing number." aside={<ReviewRoles />}>
        ReqShift is the requirements-reading front end for GoalShift. It connects a sentence in a specification to the assumptions a solver needs before it can check a design.
      </PageIntro>
      <section className="rs-section rs-principle">
        <div className="rs-container rs-about">
          <div className="rs-ledger-heading">
            <Label>Design principle</Label><h2>Reading and proving are different jobs.</h2>
          </div>
          <div className="rs-about-copy">
            <p>A language model can recognise that a controller depends on a filling head. It cannot decide how many filling heads the plant is required to keep online.</p>
            <p>ReqShift makes that decision visible. The engineer reviews the source and supplies the operating range. GoalShift checks the resulting model; an experimental z3 engine handles models with certain numeric constraints. The result identifies the engine used.</p>
            <p>A verified consequence of a model is not a guarantee about the plant. An incorrect dependency or a missing component can change the conclusion.</p>
            <NavLink to="how" className="rs-text-link">Follow a worked example <ArrowIcon /></NavLink>
          </div>
        </div>
      </section>
    </div>
  )
}

function DocumentPage({ kind, title, tail, intro, sections, other, otherLabel }) {
  return (
    <article className="rs-public rs-document">
      <div className="rs-container">
        <header className="rs-document-mast">
          <Label>{kind}</Label>
          <h1>{title} <span>{tail}</span></h1>
          <p className="rs-intro-copy">{intro}</p>
        </header>
        <div className="rs-document-grid">
          <aside className="rs-document-rail">
            <p>Related pages</p>
            <nav aria-label="Reference pages">
              <NavLink to="security">Security</NavLink>
              <NavLink to="privacy">Privacy policy</NavLink>
              <NavLink to="terms">Terms of use</NavLink>
            </nav>
          </aside>
          <div className="rs-document-body">
            {sections.map(([heading, body], i) => (
              <section key={heading}>
                <span className="rs-row-number" aria-hidden="true">§ {String(i + 1).padStart(2, '0')}</span>
                <h2>{heading}</h2><p>{body}</p>
              </section>
            ))}
            <NavLink className="rs-text-link" to={other}>{otherLabel} <ArrowIcon /></NavLink>
          </div>
        </div>
      </div>
    </article>
  )
}

export function TermsPage() {
  return <DocumentPage kind="Use of the workspace" title="Terms" tail="of use" intro="ReqShift supports engineering review. Its reports describe a particular model and the information supplied to it."
    sections={[
      ['Documents you can submit', 'Only submit documents you are authorised to process with the backend and its configured AI service. Check the handling arrangements for your deployment before using sensitive specifications.'],
      ['Responsibility for a decision', 'Check quotations, assumptions and model structure against the source. Initial runs may rely on provisional bounds. A solver result does not establish that the real system is safe, complete or fit for service. Engineering approval remains with the responsible team.'],
      ['Software and licensing', 'ReqShift is proprietary software provided as is. Evaluation access does not grant a right to copy or redistribute it. GoalShift is a separate work, imported by ReqShift and released under the MIT licence.'],
    ]} other="privacy" otherLabel="Read the privacy policy" />
}
