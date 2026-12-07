import { useState } from 'react'
import { NavLink, PageHero } from '../components.jsx'
import { CONTACT_EMAIL, IMPRESSUM } from '../site.js'

/* Pages a buyer reads before sending a document: who it is for, what happens to the
   document, who is behind it, and how to start. Every statement must be true of the
   software as it runs today. */

// Real output: three of the questions ReqShift wrote for a public 83 page tender
// (OPTCL, substation automation). Copied from the clarification letter, unedited.
const TENDER_EXAMPLES = [
  {
    severity: 'Critical',
    part: 'PLCC panel / OPGW end equipment',
    where: 'VI. Communication protocols, page 12',
    quote: 'PLCC panels /end equipment of OPGW fortele-protection features are to be installed in Carrier Room near Control Room.',
    question: 'The specification refers to PLCC panel / OPGW end equipment (tele-protection) but does not state how many are required, and as written none might be supplied, although the distance protection relays and the bay control units rely on it. Please confirm the number required and whether at least one is mandatory.',
  },
  {
    severity: 'High',
    part: 'Event / hard-copy printer',
    where: 'E. Printers, page 33',
    quote: 'It shall be laser jet color printer & the printing operation shall be quiet with a noise level of less than 55 dB suitable for location in the control room.',
    question: 'The specification does not state how many event / hard-copy printers are required. The number given near it counts the printer’s noise level in decibels (55 dB), not the units themselves. Please confirm the number required.',
  },
  {
    severity: 'High',
    part: 'UPS inverter (redundant)',
    where: 'XX. Power supply, page 49',
    quote: 'There must be redundant Inverter to feed power in case of one inverter fails.',
    question: 'The specification does not state how many UPS inverters are required. The number given near it counts the single inverter that fails in the failover case, not the units themselves. Please confirm the number required.',
  },
]

export function TendersPage() {
  return (
    <>
      <PageHero eyebrow="For bid and tender teams" title="Your clarification questions, before the deadline." wrapClassName="wrap prose">
        <p>
          Upload the tender. ReqShift lists every quantity the design depends on that the document never states,
          and writes each one up as a question to the customer, with the section and page it refers to.
        </p>
        <div className="hero-actions">
          <NavLink to="sample" className="btn btn-primary btn-lg">See a sample analysis <span className="arr">→</span></NavLink>
          <NavLink to="pricing" className="btn btn-secondary btn-lg">Request a pilot</NavLink>
        </div>
      </PageHero>

      <section className="block">
        <div className="wrap prose">
          <h2>The problem</h2>
          <p>
            A technical specification runs to hundreds of pages and the window for written questions is short.
            Every count it leaves open (how many gateways, how many inverters, how many panels per bay) is a decision
            somebody makes later. If nobody asks, that decision becomes a price you guessed, or equipment you supply
            without being paid for it.
          </p>

          <h2>How it works</h2>
          <ol className="steps-list">
            <li><b>Upload the tender PDF.</b> ReqShift reads it three times and keeps the gaps the readings agree on.</li>
            <li><b>Review the questions.</b> Edit the wording, leave questions out, change the order. Each one quotes the passage it is about.</li>
            <li><b>Send the letter.</b> Download it as Word, add your letterhead, and send it before the deadline.</li>
          </ol>

          <h2>Real output, from a public tender</h2>
          <p className="muted">
            Three of the 18 questions ReqShift wrote for an 83 page substation automation tender (OPTCL, India).
            Unedited.
          </p>
        </div>
        <div className="wrap tender-examples ws">
          {TENDER_EXAMPLES.map((x) => (
            <article key={x.part} className="tender-q card-flat">
              <div className="tender-q-head">
                <span className={`sev-pill sev-${x.severity.toLowerCase()}`}>{x.severity}</span>
                <b>{x.part}</b>
                <span className="muted">{x.where}</span>
              </div>
              <blockquote>“{x.quote}”</blockquote>
              <p><b>Question to the customer.</b> {x.question}</p>
            </article>
          ))}
        </div>
        <div className="wrap prose">
          <h2>What you get</h2>
          <ul className="check">
            <li>A clarification letter in Word or PDF, one numbered question per gap.</li>
            <li>A gap report ranked by what each missing number can break.</li>
            <li>A proposed sentence that closes each gap, checked by a solver when you accept it.</li>
            <li>Your own PDF back, with every gap highlighted and commented.</li>
          </ul>

          <h2>What it does not do</h2>
          <p>
            ReqShift looks for missing quantities: counts, capacities and timings the design depends on. It does not
            check prices, standards compliance or commercial terms, and it does not replace the engineer who signs
            the offer.
          </p>
          <div className="hero-actions">
            <NavLink to="pricing" className="btn btn-primary btn-lg">Request a pilot <span className="arr">→</span></NavLink>
          </div>
        </div>
      </section>
    </>
  )
}

export function SecurityPage() {
  return (
    <>
      <PageHero eyebrow="Security" title="What happens to your document." wrapClassName="wrap prose">
        <p>Plain answers to what an IT department asks. Every statement describes what the software does today.</p>
      </PageHero>
      <section className="block">
        <div className="wrap prose">
          <h2>Where your document goes</h2>
          <ol>
            <li>Your browser sends the PDF to the ReqShift server over an encrypted connection.</li>
            <li>The server sends the document&apos;s text to Anthropic&apos;s API (the Claude model) to draft the list of parts and how they depend on each other. Anthropic does not use data sent through its commercial API to train its models.</li>
            <li>Everything after that runs on the ReqShift server: the gap report, the solver, the letter and every download. No other service sees the document.</li>
          </ol>

          <h2>How long it is kept</h2>
          <p>
            On the hosted pilot, the uploaded PDF and the analysis are deleted automatically after 30 days. You can
            delete an analysis at any time with <b>Delete this analysis</b>, which removes the analysis, the uploaded
            PDF and everything built from them. Your edits to the questions and fixes are stored only in your own
            browser.
          </p>

          <h2>Who can see it</h2>
          <p>
            Each pilot customer has an access code. An analysis belongs to the code that started it; any other code
            gets &quot;not found&quot;. The ReqShift team can see which analyses exist and what they cost to run, and
            does not open your documents unless you ask for support.
          </p>

          <h2>If you cannot upload at all</h2>
          <p>
            ReqShift can run entirely inside your own network, where only the call to the AI model leaves it.
            Ask us about an on-premise pilot.
          </p>

          <h2>What we do not claim</h2>
          <p>
            No ISO 27001 or SOC 2 certification, and no claims beyond the points above. If your procurement needs a
            questionnaire answered, we will answer it in writing.
          </p>
        </div>
      </section>
    </>
  )
}

function contactLine() {
  return IMPRESSUM.email || CONTACT_EMAIL
}

export function ImpressumPage() {
  const i = IMPRESSUM
  const ready = !!(i.name && i.street && i.city && contactLine())
  return (
    <>
      <PageHero eyebrow="Legal" title="Impressum" wrapClassName="wrap prose">
        <p>Angaben gemäß § 5 DDG.</p>
      </PageHero>
      <section className="block">
        <div className="wrap prose">
          {ready ? (
            <>
              <p>
                {i.name}<br />{i.street}<br />{i.city}<br />{i.country}
              </p>
              <h2>Kontakt</h2>
              <p>
                E-Mail: <a href={`mailto:${contactLine()}`}>{contactLine()}</a>
                {i.phone && <><br />Telefon: {i.phone}</>}
              </p>
              {i.register && (<><h2>Registereintrag</h2><p>{i.register}</p></>)}
              {i.vatId && (<><h2>Umsatzsteuer-ID</h2><p>Umsatzsteuer-Identifikationsnummer gemäß § 27a UStG: {i.vatId}</p></>)}
              {i.responsible && (<><h2>Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV</h2><p>{i.responsible}</p></>)}
              <h2>Verbraucherstreitbeilegung</h2>
              <p>Wir sind nicht bereit oder verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.</p>
            </>
          ) : (
            <p>Diese Angaben werden gerade vervollständigt. / These details are being completed.</p>
          )}
        </div>
      </section>
    </>
  )
}

export function PrivacyPage() {
  const who = IMPRESSUM.name
    ? `${IMPRESSUM.name}, ${IMPRESSUM.street}, ${IMPRESSUM.city}`
    : 'the operator named in the Impressum'
  return (
    <>
      <PageHero eyebrow="Legal" title="Privacy policy" wrapClassName="wrap prose">
        <p>Datenschutzerklärung. What this website and the ReqShift pilot collect, why, and for how long.</p>
      </PageHero>
      <section className="block">
        <div className="wrap prose">
          <h2>Who is responsible</h2>
          <p>
            Responsible for processing personal data on this website is {who}
            {contactLine() ? <> (<a href={`mailto:${contactLine()}`}>{contactLine()}</a>)</> : ''}.
          </p>

          <h2>Visiting the website</h2>
          <p>
            The website is hosted by Vercel Inc. When you open a page, Vercel processes technical data such as your IP
            address, the time and the page requested, to deliver the page and keep the service secure (legitimate
            interest, Art. 6(1)(f) GDPR). The website sets no tracking cookies and uses no analytics.
          </p>

          <h2>Contacting us</h2>
          <p>
            If you email us or use the pilot request form, which opens your own email program, we process your name,
            address and message to answer you (Art. 6(1)(b) GDPR), and delete them when they are no longer needed.
          </p>

          <h2>Documents you analyse in the pilot</h2>
          <p>
            The uploaded document and its analysis are stored on the ReqShift server and deleted after 30 days, or
            earlier when you delete them. The document&apos;s text is sent to Anthropic PBC (USA) for the AI reading
            step, under Anthropic&apos;s commercial terms, which exclude training on your data; transfers to the USA
            rely on the EU Standard Contractual Clauses. Please upload only documents you are allowed to share with us,
            and avoid personal data in them.
          </p>

          <h2>Data in your browser</h2>
          <p>
            The analysis page stores your pilot access code, the last analysis you opened and your edits in your
            browser&apos;s local storage, so a reload keeps your work. This stays on your device. You can remove it by
            clearing your browser data.
          </p>

          <h2>Your rights</h2>
          <p>
            You have the right to access, correct and delete your data, to restrict or object to its processing, to
            data portability, and to complain to a data protection supervisory authority.
          </p>
          <p className="muted">Last updated: December 2026.</p>
        </div>
      </section>
    </>
  )
}

export function PricingPage() {
  const [form, setForm] = useState({ name: '', company: '', role: '', docs: '', message: '' })
  const [sent, setSent] = useState(false)
  const to = contactLine()
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const ready = form.name.trim() && form.company.trim()

  const send = (e) => {
    e.preventDefault()
    if (!ready || !to) return
    const body = [
      `Name: ${form.name}`, `Company: ${form.company}`, `Role: ${form.role}`,
      `Documents we would analyse: ${form.docs}`, '', form.message,
    ].join('\n')
    window.location.href = `mailto:${to}?subject=${encodeURIComponent(`ReqShift pilot: ${form.company}`)}&body=${encodeURIComponent(body)}`
    setSent(true)
  }

  return (
    <>
      <PageHero eyebrow="Pilot" title="Start with one of your own specifications.">
        <p>
          A pilot on real documents: you send a specification or tender, you get the gap report and the
          clarification letter, and we go through them with you.
        </p>
      </PageHero>
      <section className="block">
        <div className="wrap pilot-grid">
          <article className="nx-offer">
            <h3>Pilot</h3>
            <p>For engineering and bid teams who want to see ReqShift on their own documents first.</p>
            <ul className="check">
              <li>Your own access code on the hosted service</li>
              <li>Gap report with the sentence and page for every gap</li>
              <li>Clarification letter in Word, ready to send</li>
              <li>Proposed fixes, checked by the solver</li>
              <li>Your PDF back with every gap highlighted</li>
              <li>A call to go through the results</li>
            </ul>
            <p className="muted">Pricing is agreed per pilot. On-premise installation on request.</p>
            <NavLink to="sample" className="btn btn-secondary">See a sample analysis first</NavLink>
          </article>

          <form className="card-flat pilot-form" onSubmit={send}>
            <h3>Request a pilot</h3>
            {!to ? (
              <p className="muted">The contact address is being set up. Please check back shortly.</p>
            ) : sent ? (
              <div className="pilot-sent">
                <b>Your email program should now be open with the request.</b> Send it from there and we will get back to
                you. If nothing opened, write to <a href={`mailto:${to}`}>{to}</a>.
              </div>
            ) : (
              <>
                <label>Name<input className="input" value={form.name} onChange={set('name')} required autoComplete="name" /></label>
                <label>Company<input className="input" value={form.company} onChange={set('company')} required autoComplete="organization" /></label>
                <label>Your role<input className="input" value={form.role} onChange={set('role')} placeholder="e.g. bid manager, systems engineer" /></label>
                <label>What documents would you analyse?<input className="input" value={form.docs} onChange={set('docs')} placeholder="e.g. tenders for substation automation" /></label>
                <label>Anything else<textarea className="input" rows={4} value={form.message} onChange={set('message')} /></label>
                <button className="btn btn-primary" type="submit" disabled={!ready}>Write the request</button>
                <p className="muted small">This opens your own email program with the request filled in. Nothing is sent until you send it.</p>
              </>
            )}
          </form>
        </div>
      </section>
    </>
  )
}
