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

function PageIntro({ label, folio, title, tail, children, actions, aside }) {
  return (
    <section className={`rs-intro${aside ? ' rs-intro-split' : ''}`}>
      <div className="rs-container rs-frame">
        <div className="rs-intro-index">
          <Label>{label}</Label>
          <span className="rs-folio">{folio}</span>
        </div>
        <div className="rs-intro-inner">
          <h1>{title} <span>{tail}</span></h1>
          <div className="rs-intro-summary">
            <p className="rs-intro-copy">{children}</p>
            {actions && <div className="rs-inline-actions">{actions}</div>}
          </div>
          {aside && <div className="rs-intro-aside">{aside}</div>}
        </div>
      </div>
    </section>
  )
}

function Ledger({ label, title, children, rows }) {
  return (
    <section className="rs-section">
      <div className="rs-container rs-frame rs-ledger">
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
      <div className="rs-container rs-frame rs-related-inner"><span className="rs-label">{label}</span>{children}</div>
    </div>
  )
}

function SourceNote() {
  return (
    <figure className="rs-source-note">
      <figcaption><span>Source excerpt</span><span>SRS-7720 / Rev A</span></figcaption>
      <blockquote>“<mark>Multiple</mark> capping units may be fitted depending on throughput requirements.”</blockquote>
      <div className="rs-annotation">
        <span className="rs-label">Review question</span>
        <p>Can the line run with no capping unit? What is the maximum fitted at once?</p>
      </div>
    </figure>
  )
}

export function HowPage() {
  return (
    <div className="rs-public">
      <PageIntro label="How it works" folio="Method / 01" title="From a clause to" tail="a checkable model." aside={<SourceNote />}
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
      <PageIntro label="Security" folio="Data handling / 02" title="Where your" tail="specification goes.">
        The workspace uses a browser, a Python backend and, for live extraction, a configured AI service. Each handles a different part of the review.
      </PageIntro>
      <section className="rs-section">
        <div className="rs-container rs-frame rs-path-section">
          <div className="rs-section-heading"><Label>Document handling</Label><h2>The processing path</h2></div>
          <ol className="rs-path">
            <li><span className="rs-path-id">01 / Browser</span><h3>Submit a document</h3><p>The browser sends the PDF to the backend for text extraction, or sends the requirements text when you start a run.</p></li>
            <li><span className="rs-path-id">02 / Extraction</span><h3>Draft and audit</h3><p>The backend calls the configured AI service with requirement text. Its extraction credentials stay on the backend. Fixture mode replays a saved analysis instead.</p></li>
            <li><span className="rs-path-id">03 / Solver</span><h3>Check the model</h3><p>The backend runs the solver against the model. Rechecking the quantities you supply does not send them to a language model.</p></li>
          </ol>
        </div>
      </section>
      <Ledger label="Storage" title="What remains after a run" rows={[
        ['Finished-job cache', <>Active jobs are held in memory. The backend automatically caches finished jobs in <code>out_jobs/</code> so results can be reopened after a restart. They may include source quotations.</>],
        ['Recovery files', <>If a run fails after extraction, the backend can keep the model and its trace in <code>out_recovered/</code>.</>],
        ['Requested files', <>Downloading a report generates a PDF, Word or Markdown copy on request. The separate save operation writes the model, trace and Markdown report to <code>out_ui/</code>. Neither operation is needed for job caching.</>],
      ]} />
      <Related label="Data handling"><NavLink to="privacy" className="rs-text-link">Read the privacy notes <ArrowIcon /></NavLink></Related>
    </div>
  )
}

function PilotBrief() {
  return (
    <aside className="rs-brief" aria-label="Sample pilot deliverable">
      <div className="rs-brief-heading"><span className="rs-label">Example deliverable</span><span className="rs-doc-mark">PDF / 02 pp.</span></div>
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
      <PageIntro label="Pilot" folio="Project scope / 03" title="Plan a review around" tail="one document." aside={<PilotBrief />}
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
      <PageIntro label="About ReqShift" folio="Principles / 04" title="Engineering review starts with" tail="the missing number.">
        ReqShift is the requirements-reading front end for GoalShift. It connects a sentence in a specification to the assumptions a solver needs before it can check a design.
      </PageIntro>
      <section className="rs-section rs-principle">
        <div className="rs-container rs-frame rs-about">
          <div className="rs-ledger-heading">
            <Label>Design principle</Label><h2>Reading and proving are different jobs.</h2>
            <dl className="rs-roles">
              <div><dt>Language model</dt><dd>Read</dd></div>
              <div><dt>Engineer</dt><dd>Decide</dd></div>
              <div><dt>Solver</dt><dd>Check</dd></div>
            </dl>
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
      <div className="rs-container rs-frame">
        <header className="rs-document-mast">
          <div className="rs-intro-index"><Label>Reference / {kind}</Label><span className="rs-folio">Legal</span></div>
          <h1>{title} <span>{tail}</span></h1>
          <p className="rs-intro-copy">{intro}</p>
        </header>
        <div className="rs-document-grid">
          <aside className="rs-document-rail">
            <Label>Document index</Label>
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

export function PrivacyPage() {
  return <DocumentPage kind="Data handling" title="Privacy" tail="policy" intro="These notes describe the data the ReqShift workspace uses to analyse a specification and reopen a result."
    sections={[
      ['What you submit', 'The backend receives the requirements you paste or upload. Live extraction sends requirement text to the configured AI service. Fixture mode uses saved example analyses without an AI call.'],
      ['What stays in the browser', 'The workspace does not require an account. It uses local storage for the latest job identifier and start time so it can reopen that job. Clearing browser storage does not remove a server-side result.'],
      ['What stays on the backend', <>The backend automatically caches finished jobs under <code>out_jobs/</code>. Results can contain the document name, quoted text and extracted model. Recovery files can also include the model and trace after a failed run.</>],
      ['Copies you request', <>A report download is generated separately from the job cache. An explicit backend save writes the model, trace and report under <code>out_ui/</code>. Ask the operator of your deployment about retention before submitting confidential material.</>],
    ]} other="security" otherLabel="See the processing path" />
}

export function TermsPage() {
  return <DocumentPage kind="Use of the workspace" title="Terms" tail="of use" intro="ReqShift supports engineering review. Its reports describe a particular model and the information supplied to it."
    sections={[
      ['Documents you can submit', 'Only submit documents you are authorised to process with the backend and its configured AI service. Check the handling arrangements for your deployment before using sensitive specifications.'],
      ['Responsibility for a decision', 'Check quotations, assumptions and model structure against the source. Initial runs may rely on provisional bounds. A solver result does not establish that the real system is safe, complete or fit for service. Engineering approval remains with the responsible team.'],
      ['Software and licensing', 'ReqShift is proprietary software provided as is. Evaluation access does not grant a right to copy or redistribute it. GoalShift is a separate work, imported by ReqShift and released under the MIT licence.'],
    ]} other="privacy" otherLabel="Read the privacy policy" />
}
