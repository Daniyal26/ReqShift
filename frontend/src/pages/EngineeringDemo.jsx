import { useEffect, useId, useRef, useState } from 'react'
import './engineering-demo.css'

// SRS-7720 Rev A + the reader-supplied bounds and result on page 2 of sample-report.pdf.
const stages = [
  ['Document', 'Read the line specification.', 'Start with the control requirements for bottling line BL-2. The controller needs confirmation at three points before a production run is complete.'],
  ['Extract', 'Map the line controller’s dependencies.', 'The draft model separates the controller from the equipment it relies on. Each dependency should be checked against the original clause.'],
  ['Find gaps', '“Multiple” is not an operating range.', 'The clause names the capping unit but gives neither a minimum nor a maximum. The pallet-shuttle count is also left open.'],
  ['Review', 'Supply the engineering decision.', 'For this worked example, the reader supplied both ranges. These values belong to the review, not to the source document.'],
  ['Verify', 'Check the revised model.', 'With one controller, four filling-head counts and two counts each for cappers and shuttles, the solver checks sixteen possible configurations.'],
  ['Results', 'See exactly what is blocked.', 'In four configurations, no filling head is present to report a filled bottle. The controller cannot finish the run in those configurations.'],
]

const parts = ['Filling Head', 'Capping Unit', 'Pallet Shuttle']
const sourceClause = 'Multiple capping units may be fitted depending on throughput requirements.'
function Source({ marked }) {
  return <div className="lab-page">
    <span className="lab-small">SRS-7720 &nbsp;/&nbsp; Revision A</span>
    <h4>Bottling Line, Control Requirements</h4>
    <div className="lab-rule" />
    <b>2.2 &nbsp; Line composition</b>
    <p>The line may operate with up to three filling heads.</p>
    <p>Capping is performed by capping units. {marked ? <mark>{sourceClause}</mark> : sourceClause}</p>
    <p>Finished crates are removed by pallet shuttles. The number of shuttles assigned to the line varies with plant scheduling.</p>
  </div>
}

function Dependencies() {
  return <div className="lab-graph">
    <span className="lab-small">Draft goal model · §2.3</span>
    <div className="lab-controller"><small>Actor / root goal</small><strong>Line Controller</strong><span>Complete a production run</span></div>
    <ul>{parts.map((p,i)=><li key={p}><span>{p}</span><small>{['Report bottle filled','Report bottle capped','Confirm crate collected'][i]}</small></li>)}</ul>
  </div>
}

function Ranges({ verification }) {
  const rows = [['Line Controller','1','1','Source'],['Filling Head','0','3','Model'],['Capping Unit','1','2','Reader'],['Pallet Shuttle','1','2','Reader']]
  return <div className="lab-ranges">
    <span className="lab-small">{verification ? 'Solver input / reviewed model' : 'Review record / sample report p. 2'}</span>
    <table><caption>Equipment counts in this check</caption><thead><tr>{['Actor','Min','Max','Basis'].map(v=><th key={v} scope="col">{v}</th>)}</tr></thead>
      <tbody>{rows.map(([name,lo,hi,basis])=><tr key={name}><th scope="row">{name}</th><td>{lo}</td><td>{hi}</td><td><span className={basis==='Reader'?'lab-supplied':''}>{basis}</span></td></tr>)}</tbody></table>
    {verification && <div className="lab-equation"><b>1 × 4 × 2 × 2</b><span>16 configurations</span></div>}
  </div>
}

function Matrix({ selected, onSelect }) {
  return <div className="lab-result"><span className="lab-small">Configurations / each square is one set-up</span>
    <div className="lab-matrix">{[0,1,2,3].map(heads=><div key={heads}><small>{heads} {heads===1?'head':'heads'}</small>
      {[0,1,2,3].map(combo=>{
        const index=heads*4+combo
        return <button key={combo} type="button" className={heads?'':'blocked'} aria-pressed={selected===index}
          aria-label={`${heads} filling heads, ${1+Math.floor(combo/2)} capping units, ${1+combo%2} pallet shuttles: controller ${heads?'can finish':'blocked'}`}
          onClick={()=>onSelect(index)}>{heads?'✓':'×'}</button>
      })}</div>)}</div>
    <div className="lab-selected" aria-live="polite">
      <b>{selected<4?'Controller blocked':'Controller can finish'}</b>
      <span>{Math.floor(selected/4)} filling heads · {1+Math.floor((selected%4)/2)} capping units · {1+selected%2} pallet shuttles</span>
    </div></div>
}

export default function EngineeringDemo() {
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [selected, setSelected] = useState(0)
  const tabs=useRef([]), root=useRef(null)
  const id=useId()
  function choose(i, focus=false) {
    setPlaying(false); setStep(i)
    if (focus) tabs.current[i]?.focus()
  }
  useEffect(()=>{
    if (!playing) return
    const timer=window.setTimeout(()=>{
      if(step < stages.length-1) setStep(step+1)
      else setPlaying(false)
    }, 4200)
    return ()=>window.clearTimeout(timer)
  },[playing,step])
  useEffect(()=>{
    const stop=()=>{if(document.hidden)setPlaying(false)}
    document.addEventListener('visibilitychange',stop)
    const observer=typeof IntersectionObserver !== 'undefined' && new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)setPlaying(false)})
    if(observer && root.current) observer.observe(root.current)
    return ()=>{document.removeEventListener('visibilitychange',stop); if(observer)observer.disconnect()}
  },[])
  return <div className="eng-lab" ref={root}>
    <div className="lab-bar"><span><i aria-hidden="true" /> BL-2 <b>/</b> Specification review</span><small>Worked example</small></div>
    <div className="lab-tabs" role="tablist" aria-label="Worked example stages">{stages.map(([label],i)=><button key={label} type="button" role="tab"
      ref={el=>{tabs.current[i]=el}} id={`${id}-s${i}`} aria-controls={`${id}-panel`} aria-selected={step===i} tabIndex={step===i?0:-1}
      onClick={()=>choose(i)} onKeyDown={e=>{
        const next={ArrowRight:(i+1)%6,ArrowLeft:(i+5)%6,Home:0,End:5}[e.key]
        if(next!==undefined){e.preventDefault();choose(next,true)}
      }}><small>0{i+1}</small> {label}</button>)}</div>
    <div className="lab-stage" role="tabpanel" tabIndex={0} id={`${id}-panel`} aria-labelledby={`${id}-s${step}`}>
      <div className="lab-caption"><span className="lab-small">Review sequence &nbsp; / &nbsp; 0{step+1}</span><h3>{stages[step][1]}</h3><p>{stages[step][2]}</p>
        <div className="lab-citation"><b>{['Document','Model element','Open requirement','Supplied by reader','Engine','Proved finding'][step]}</b>
          <span>{['SRS-7720 · Revision A','Line Controller → CompleteProductionRun','Capping Unit · quantity bounds','Capping units 1–2 · Shuttles 1–2','GoalShift · SAT','Line Controller blocked in 4 of 16'][step]}</span></div></div>
      <div key={step} className="lab-art">
        {step===0 || step===2 ? <Source marked={step===2}/> : step===1 ? <Dependencies/> : step<5 ? <Ranges verification={step===4}/> : <Matrix selected={selected} onSelect={setSelected}/>}
      </div>
    </div>
    <div className="lab-controls">
      <button type="button" className="lab-play" onClick={()=>{if(!playing && step===5)setStep(0);setPlaying(!playing)}}>{playing?'Pause tour':step===5?'Replay tour':'Play tour'}</button>
      <div><button type="button" disabled={step===0} onClick={()=>choose(step-1)}>← Back</button>
        <button type="button" disabled={step===5} onClick={()=>choose(step+1)}>Next →</button></div>
    </div>
  </div>
}
