// A stack of source clauses converges into a model, then branches into possible
// configurations. Pure SVG: no canvas loop, image download or animation library.
const rows = Array.from({ length: 41 }, (_, i) => {
  const y = 52 + i * 12.4
  const offset = (i - 20) * .75
  return `M-28 ${y} C130 ${y}, 194 ${y + 4}, 284 ${y + (300 - y) * .52} S442 ${307 + offset}, 563 ${307 + offset * .16} L946 ${307 + offset * .16}`
})
const outputs = [-98, -65, -32, 0, 32, 65, 98].map((dy, i) => {
  const end = 1334 - (i % 3) * 28
  return { dy, end, path: `M927 307 H999 Q1025 307 1050 ${307 + dy / 3} L${1112 + i * 5} ${307 + dy * .83} Q${1133 + i * 5} ${307 + dy} ${1160 + i * 5} ${307 + dy} H${end}` }
})

export default function SpecificationField() {
  return <svg className="spec-field" viewBox="0 0 1400 600" preserveAspectRatio="none" fill="none" aria-hidden="true" focusable="false">
    <g className="spec-traces">{rows.map((d, i) => <path d={d} key={i}/>)}</g>
    <g className="spec-signals">{[4, 10, 20, 26, 34, 39].map((i, j) =>
      <path d={rows[i]} pathLength="100" strokeDasharray=".45 99.55" strokeDashoffset={-4 - (j * 11) % 42} style={{'--delay': `${j * 160}ms`}} key={i}/>
    )}</g>
    <g className="spec-outputs">{outputs.map(({dy, end, path}, i) => <g key={dy}>
      <path d={path}/><rect x={end} y={304 + dy} width="6" height="6" className={i === 3 ? 'spec-node-active' : ''}/>
    </g>)}</g>
  </svg>
}
