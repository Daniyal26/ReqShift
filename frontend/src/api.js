// Turn what the server or the browser says into something a customer can act on.
// The original text is kept on the error as `detail` for whoever runs the server.
export function friendlyError(raw) {
  const text = String(raw || '')
  const rules = [
    [/pdfplumber/i, 'This server cannot read PDF files yet. Paste the text instead, or ask the ReqShift team to enable PDF reading.'],
    [/python-docx|reportlab/i, 'This download format is not available on this server yet. Try another format.'],
    [/failed to fetch|networkerror|load failed/i, 'Cannot reach the ReqShift server. Check that it is running, then try again.'],
    [/lower bound must be 0 or 1/i, 'The fewest can only be 0 or 1 in this check. Enter 1 if at least one is always present.'],
    [/no such job/i, 'That analysis is no longer on the server. It may have restarted. Please run it again.'],
    [/access code is needed/i, 'Enter your pilot access code to continue.'],
    [/^Server returned 5\d\d/i, 'The server had a problem with that request. Please try again.'],
  ]
  for (const [pattern, message] of rules) {
    if (pattern.test(text)) return message
  }
  return text || 'Something went wrong. Please try again.'
}

function wrap(err) {
  const e = new Error(friendlyError(err?.message || err))
  e.detail = err?.message || String(err)
  return e
}

// The pilot access code, kept in this browser after the reader enters it once.
const CODE_KEY = 'reqshift.accessCode'
export function getAccessCode() {
  try { return localStorage.getItem(CODE_KEY) || '' } catch { return '' }
}
export function setAccessCode(code) {
  try { if (code) localStorage.setItem(CODE_KEY, code); else localStorage.removeItem(CODE_KEY) } catch { /* blocked */ }
}
export function authHeaders(extra = {}) {
  const code = getAccessCode()
  return code ? { ...extra, 'X-Access-Code': code } : extra
}

export async function apiFetch(path, options = {}) {
  let response
  try {
    response = await fetch(path, {
      ...options,
      headers: authHeaders(options.body
        ? { 'Content-Type': 'application/json', ...(options.headers || {}) }
        : (options.headers || {})),
    })
  } catch (err) {
    throw wrap(err)
  }

  let data
  try {
    data = await response.json()
  } catch {
    throw wrap(`Server returned ${response.status}`)
  }

  if (!response.ok || data.error) {
    throw wrap(data.error || `Request failed (${response.status})`)
  }
  return data
}

export const getBackends = () => apiFetch('/api/backends')
export const getExamples = () => apiFetch('/api/examples')
export const getExample = (name) => apiFetch(`/api/example?name=${encodeURIComponent(name)}`)

export const readPdf = (name, data) => apiFetch('/api/read', {
  method: 'POST',
  body: JSON.stringify({ name, data }),
})

export const startAnalysis = (body) => apiFetch('/api/analyze', {
  method: 'POST',
  body: JSON.stringify(body),
})

export const getJob = (id) => apiFetch(`/api/job?id=${encodeURIComponent(id)}`)

export const checkAccess = () => apiFetch('/api/access')
export const listJobs = () => apiFetch('/api/jobs')
export const deleteJob = (id) => apiFetch('/api/delete', { method: 'POST', body: JSON.stringify({ id }) })

// Step 2. Re-proves an existing model with numbers the reader supplied. No AI call.
export const reanalyze = (body) => apiFetch('/api/reanalyze', {
  method: 'POST',
  body: JSON.stringify(body),
})

// The customer's copy. The server builds the file, the browser saves it.
// Accepted fixes from the gap cards: the solver proves the model with them applied.
export const fixCheck = (id, fixes) => apiFetch('/api/fix-check', {
  method: 'POST',
  body: JSON.stringify({ id, fixes }),
})

// extras: { questions: [{id, question, include}], fixes: [{sentence}] } from the review.
export async function downloadReport(id, format, proof, extras) {
  let response
  try {
    response = await fetch('/api/export', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ id, format, proof: proof || null, ...(extras || {}) }),
    })
  } catch (err) {
    throw wrap(err)
  }
  if (!response.ok) {
    let message = `Server returned ${response.status}`
    try { message = (await response.json()).error || message } catch { /* not JSON */ }
    throw wrap(message)
  }
  const blob = await response.blob()
  const disposition = response.headers.get('Content-Disposition') || ''
  const name = (disposition.match(/filename="([^"]+)"/) || [])[1] || `ReqShift_report.${format.replace('letter-', '')}`
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
  return name
}
