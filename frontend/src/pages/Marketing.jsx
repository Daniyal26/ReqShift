import { useState } from 'react'
import { NavLink, PageHero } from '../components.jsx'
import { LiveExampleStrip } from './Analyze.jsx'

function HeroDemo() {
  return (
    <figure className="hd" aria-label="Animated ReqShift workspace: a specification line becomes a gap, then a checked setup">
      <div className="hd-stage">
        <span className="hd-orb orb-a" aria-hidden="true" />
        <span className="hd-orb orb-b" aria-hidden="true" />
        <span className="hd-chip chip-a" aria-hidden="true">Quote stays on the line</span>
        <span className="hd-chip chip-b" aria-hidden="true">You set 35%</span>
        <span className="hd-chip chip-c" aria-hidden="true">2 setups checked</span>
        <div className="hd-window hd-run">
        <header className="hd-bar">
          <span className="hd-name">Batch mixer spec</span>
          <span className="hd-meta">p. 2 of 12</span>
        </header>
        <div className="hd-body">
          <div className="hd-source">
            <span className="hd-kicker">Source</span>
            <p>The vessel is rated for <mark>normal operation</mark>.</p>
            <p className="hd-quiet">Heating is available to maintain batch temperature.</p>
            <span className="hd-scan" />
          </div>
          <div className="hd-findings">
            <article className="hd-gap">
              <header>
                <span className="hd-sev">High</span>
                <span className="hd-page">Page 2</span>
              </header>
              <strong>Max pressure is never stated</strong>
              <q>rated for normal operation</q>
            </article>
            <article className="hd-field">
              <span>Heater min level</span>
              <b><i>35%</i></b>
            </article>
            <article className="hd-proof">
              <span className="hd-ok">Level 40% · works</span>
              <span className="hd-block">Level 20% · blocked</span>
            </article>
          </div>
        </div>
        <div className="hd-progress" aria-hidden="true"><i /></div>
        </div>
      </div>
      <figcaption>A missing limit, the value you supply, then every setup the solver checks.</figcaption>
    </figure>
  )
}

function ReadReel() {
  return (
    <div className="nx-reel read" aria-hidden="true">
      <div className="sheet s1"><i /><i /><i className="short" /></div>
      <div className="sheet s2"><i /><i className="hot" /><i /></div>
      <div className="sheet s3"><b>p.4</b><i /><i className="short" /></div>
    </div>
  )
}

function PinStage() {
  return (
    <div className="nx-pinboard" aria-hidden="true">
      <p>The vessel is rated for <mark>normal operation</mark>. Heating is available. The impeller runs during mixing.</p>
      <span className="pin p1">No pressure</span>
      <span className="pin p2">No level</span>
      <span className="pin p3">No speed</span>
    </div>
  )
}

function DecideStage() {
  return (
    <div className="nx-decide" aria-hidden="true">
      <div className="src">“Heating is available to maintain batch temperature.”</div>
      <div className="edit">
        <span>Heater min level</span>
        <strong><em>35%</em></strong>
      </div>
      <div className="stamp">Accepted by you</div>
    </div>
  )
}

function IntakeConveyor() {
  return (
    <div className="nx-conveyor" aria-hidden="true">
      <span>mixer spec.pdf</span>
      <span>page 2 linked</span>
      <span>page 6 linked</span>
      <b>readable</b>
    </div>
  )
}

function Magnifier() {
  return (
    <div className="nx-mag" aria-hidden="true">
      <p>rated for normal operation</p>
      <i />
      <strong>no unit found</strong>
    </div>
  )
}

function ReviewToggles() {
  const rows = ['Max pressure', 'Heater level', 'Ambient range']
  return (
    <ul className="nx-toggles" aria-hidden="true">
      {rows.map((row) => <li key={row}><span>{row}</span><em>keep</em><em className="no">drop</em></li>)}
    </ul>
  )
}

function StampTimeline() {
  return (
    <ol className="nx-timeline" aria-hidden="true">
      <li>40% · 6 bar · works</li>
      <li>20% · 6 bar · blocked</li>
      <li>55% · 4 bar · works</li>
    </ol>
  )
}

function ProofGrid() {
  return (
    <div className="nx-grid" aria-hidden="true">
      {['ok', 'bad', 'ok', 'bad', 'ok', 'ok', 'bad', 'ok'].map((k, i) => (
        <span key={i} className={`cell ${k} c${i + 1}`}>{k === 'ok' ? 'works' : 'blocked'}</span>
      ))}
    </div>
  )
}

export function HomePage() {
  return (
    <>
      <section className="nx-hero">
        <div className="wrap-wide nx-hero-grid">
          <div className="reveal in">
            <p className="eyebrow">Requirements, read as a system</p>
            <h1>The sentence that never names the number.</h1>
            <p className="lede">ReqShift turns a specification into a model, then shows every count the design needs that the document never states. Evidence first. Proof only after you fill the blanks.</p>
            <div className="hero-actions">
              <NavLink to="analyze" className="btn btn-primary btn-lg">Run it on a real spec <span className="arr">→</span></NavLink>
              <NavLink to="how" className="btn btn-secondary btn-lg">Watch the four moves</NavLink>
            </div>
          </div>
          <HeroDemo />
        </div>
      </section>

      <div className="nx-ticker" aria-hidden="true">
        <div>
          {Array.from({ length: 2 }).flatMap((_, copy) => (
            ['Missing max pressure', 'Unstated heater level', 'Impeller speed absent', 'Quote on every gap', 'You approve the model', 'Solver checks every setup'].map((item) => (
              <span key={`${copy}-${item}`}>{item}</span>
            ))
          ))}
        </div>
      </div>

      <section className="nx-band" id="signal">
        <div className="wrap-wide">
          <div className="nx-kicker reveal">
            <p className="eyebrow">Four different motions</p>
            <h2>Each one shows a different job.</h2>
          </div>
          <div className="nx-mosaic">
            <article className="tile lime reveal">
              <ReadReel />
              <div>
                <small>01 · Read</small>
                <h3>Pages become a trace.</h3>
                <p>PDF or pasted text is pulled apart so every later quote can point back at a page.</p>
              </div>
            </article>
            <article className="tile coral reveal">
              <PinStage />
              <div>
                <small>02 · Flag</small>
                <h3>Vague lines get pins.</h3>
                <p>“Normal operation” is not a limit. The pin stays attached to the sentence that failed to say one.</p>
              </div>
            </article>
            <article className="tile ink reveal">
              <DecideStage />
              <div>
                <small>03 · Decide</small>
                <h3>You type the missing value.</h3>
                <p>AI drafts. You accept, edit, or reject. The rerun uses your model, not a fresh guess.</p>
              </div>
            </article>
            <article className="tile ice reveal">
              <ProofGrid />
              <div>
                <small>04 · Prove</small>
                <h3>Setups stamp themselves.</h3>
                <p>GoalShift SAT walks the combinations. Works and blocked are arithmetic, not prose.</p>
              </div>
            </article>
          </div>
        </div>
      </section>

      <section className="nx-roles">
        <div className="wrap-wide nx-role-grid">
          <div className="reveal">
            <p className="eyebrow">Who is allowed to claim what</p>
            <h2>Four hands. None of them pretend to be the others.</h2>
          </div>
          <ol>
            <li className="reveal"><b>Extract</b><span>The model draft. Labelled as AI.</span></li>
            <li className="reveal"><b>Audit</b><span>The draft is compared with the source text.</span></li>
            <li className="reveal"><b>You</b><span>Accept, edit, reject. Then rerun.</span></li>
            <li className="reveal"><b>Solve</b><span>Only the approved model is checked.</span></li>
          </ol>
        </div>
      </section>

      <section className="nx-examples">
        <div className="wrap-wide">
          <div className="nx-kicker reveal">
            <p className="eyebrow">Files that already exist</p>
            <h2>Open a real specification in the workspace.</h2>
          </div>
          <LiveExampleStrip />
        </div>
      </section>

      <section className="nx-ledger">
        <div className="wrap-wide nx-ledger-grid">
          <div className="reveal">
            <p className="eyebrow">Handling</p>
            <h2>The document stays with the job.</h2>
            <p>No account. Credentials never reach the browser. A report is written only when you save it.</p>
            <NavLink to="security">Read the handling notes →</NavLink>
          </div>
          <dl className="reveal">
            <div><dt>Document</dt><dd>Read by your local backend</dd></div>
            <div><dt>Credentials</dt><dd>Stay on the server</dd></div>
            <div><dt>Job</dt><dd>Held in memory</dd></div>
            <div><dt>Report</dt><dd>Saved only on request</dd></div>
          </dl>
        </div>
      </section>

      <section className="nx-faq">
        <div className="wrap-wide">
          <h2 className="reveal">Short answers.</h2>
          <div className="faq-list reveal">
            <details open>
              <summary>What is ReqShift?</summary>
              <p>A tool that reads requirements, drafts a model, and reports what the document never states.</p>
            </details>
            <details>
              <summary>Do I need an account?</summary>
              <p>No. The live workspace runs on the local backend without sign-in.</p>
            </details>
            <details>
              <summary>Does it prove the spec is safe?</summary>
              <p>No. It checks the model you approve. Engineers still make the final calls.</p>
            </details>
            <details>
              <summary>What gets saved?</summary>
              <p>Only what you explicitly save. Otherwise the job stays in server memory.</p>
            </details>
          </div>
        </div>
      </section>

      <section className="nx-cta">
        <div className="wrap reveal">
          <h2>Bring a spec that is missing something.</h2>
          <p>That is the only kind worth running.</p>
          <NavLink to="analyze" className="btn btn-ink btn-lg">Open the workspace <span className="arr">→</span></NavLink>
        </div>
      </section>
    </>
  )
}

function Scene({ index, paused, onToggle, kicker, title, copy, children }) {
  return (
    <article className={`nx-scene s${index}${paused ? ' paused' : ''}`}>
      <div className="nx-scene-copy">
        <p className="eyebrow">{kicker}</p>
        <h2>{title}</h2>
        <p>{copy}</p>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onToggle}>
          {paused ? 'Play motion' : 'Pause motion'}
        </button>
      </div>
      <div className="nx-stage">{children}</div>
    </article>
  )
}

export function HowPage() {
  const [paused, setPaused] = useState([false, false, false, false])
  const toggle = (i) => setPaused((c) => c.map((v, n) => (n === i ? !v : v)))

  return (
    <>
      <section className="nx-how-hero">
        <div className="wrap">
          <p className="eyebrow">How it works</p>
          <h1>Four motions. Four different proofs of attention.</h1>
          <p>Nothing here is a stock loop. Each stage demonstrates a real ReqShift move, with synthetic mixer-spec text.</p>
        </div>
      </section>
      <Scene index={0} paused={paused[0]} onToggle={() => toggle(0)} kicker="Move 01" title="A file lands and becomes pages." copy="The reader checks type and size, then keeps page numbers glued to the text that came from them.">
        <IntakeConveyor />
      </Scene>
      <Scene index={1} paused={paused[1]} onToggle={() => toggle(1)} kicker="Move 02" title="A lens stops on the empty phrase." copy="The audit does not invent a limit. The lens parks on the words that should have carried one.">
        <Magnifier />
      </Scene>
      <Scene index={2} paused={paused[2]} onToggle={() => toggle(2)} kicker="Move 03" title="Keep or drop, one field at a time." copy="Review is a decision, not a rewrite of the whole document. Rejected drafts never reach the solver.">
        <ReviewToggles />
      </Scene>
      <Scene index={3} paused={paused[3]} onToggle={() => toggle(3)} kicker="Move 04" title="Verdicts arrive in order." copy="Each line is one setup. The engine name stays on the run. Blocked means a rule you approved was violated.">
        <StampTimeline />
      </Scene>
      <section className="nx-cta">
        <div className="wrap">
          <h2>Run the same moves on your file.</h2>
          <div className="hero-actions" style={{ justifyContent: 'center' }}>
            <NavLink to="analyze" className="btn btn-ink btn-lg">Open live analysis</NavLink>
          </div>
        </div>
      </section>
    </>
  )
}

export function SecurityPage() {
  return (
    <>
      <PageHero eyebrow="Security" title="What happens to your spec." wrapClassName="wrap prose">
        <p>Plain notes on handling. No certification claims.</p>
      </PageHero>
      <section className="block">
        <div className="wrap prose">
          <h2>Accounts</h2>
          <p>There is no sign-in in this workspace. The live analysis flow does not store user accounts.</p>
          <h2>Where the text goes</h2>
          <p>The browser sends requirement text to the local Python backend. PDFs are decoded there. Extraction credentials stay on the backend.</p>
          <h2>Job state</h2>
          <p>Running jobs live in server memory. Results stay there until the server restarts, unless you choose to save a report.</p>
          <h2>Saving</h2>
          <p>The save button writes the model, trace and report to the backend output folder. Nothing is saved without that action.</p>
          <h2>What we do not claim</h2>
          <p>No GDPR, ISO or SOC claims here. Those need proof from the live system and legal review.</p>
        </div>
      </section>
    </>
  )
}

export function PricingPage() {
  return (
    <>
      <PageHero eyebrow="Pilot" title="Start with your own specs.">
        <p>A paid pilot on real documents. No invented prices.</p>
      </PageHero>
      <section className="block">
        <div className="wrap" style={{ maxWidth: 720 }}>
          <article className="nx-offer">
            <h3>Pilot</h3>
            <p>For teams who want gap reports they can review and act on.</p>
            <ul className="check">
              <li>Real gap reports from the backend</li>
              <li>Quotes from the source document</li>
              <li>Model review and rerun</li>
              <li>Solver runs, engine labelled</li>
              <li>Saved reports written on request</li>
            </ul>
            <NavLink to="analyze" className="btn btn-primary btn-lg">Open the workspace</NavLink>
          </article>
        </div>
      </section>
    </>
  )
}

export function AboutPage() {
  return (
    <>
      <PageHero eyebrow="About" title="ReqShift" wrapClassName="wrap prose">
        <p>Find the gaps before you build.</p>
      </PageHero>
      <section className="block">
        <div className="wrap prose">
          <p>Spec in. Gaps out. You supply answers. The solver checks what works.</p>
          <h2>What it is</h2>
          <p>A tool to find missing or unclear requirements early, then test setups against a model you approved.</p>
          <h2>What it is not</h2>
          <p>Not proof a spec is correct. Not a swap for engineering judgement.</p>
        </div>
      </section>
    </>
  )
}

export function PrivacyPage() {
  return (
    <>
      <PageHero eyebrow="Legal" title="Privacy policy" wrapClassName="wrap prose">
        <p>Draft notes. Needs legal review.</p>
      </PageHero>
      <section className="block">
        <div className="wrap prose">
          <p>The workspace processes the requirement text you choose to analyse. It does not ask for an account.</p>
          <h2>Documents</h2>
          <p>The text is sent to the local backend and, during extraction, to the configured AI provider. Job results are held in server memory.</p>
          <h2>Saved reports</h2>
          <p>Reports are written to the backend output folder only when you press the save button.</p>
          <h2>Accounts</h2>
          <p>No account, password, reset or email verification flow is part of this workspace.</p>
        </div>
      </section>
    </>
  )
}

export function TermsPage() {
  return (
    <>
      <PageHero eyebrow="Legal" title="Terms of use" wrapClassName="wrap prose">
        <p>Draft terms. Needs legal review.</p>
      </PageHero>
      <section className="block">
        <div className="wrap prose">
          <p>ReqShift drafts models, flags gaps with evidence and checks setups against a model you approve.</p>
          <h2>No correctness promise</h2>
          <p>Output does not prove a spec is correct, complete or safe. Engineers make the final calls.</p>
          <h2>Use</h2>
          <p>Only upload documents you have the right to process.</p>
        </div>
      </section>
    </>
  )
}
