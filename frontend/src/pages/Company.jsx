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

