import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { fixCheck } from '../../api.js'

/*
 * The reader's own work on a finished analysis: edited clarification questions,
 * accepted or dismissed fixes, and the solver's verdict on the accepted ones.
 * Kept per job in this browser, so a reload or a closed tab loses nothing.
 */

const KEY = (id) => `reqshift.review.${id}`

function load(id) {
  try { return JSON.parse(localStorage.getItem(KEY(id)) || 'null') || {} } catch { return {} }
}

function save(id, value) {
  try { localStorage.setItem(KEY(id), JSON.stringify(value)) } catch { /* storage blocked */ }
}

// Mirrors clarify.sentence() on the server, so editing a number rewrites the sentence.
export function fixSentence(label, lo, hi) {
  if (lo === hi) return `${label} shall be provided in a quantity of exactly ${lo}.`
  if (lo === 0) return `${label} may be provided, in a quantity of at most ${hi}.`
  return `${label} shall be provided in a quantity of at least ${lo} and at most ${hi}.`
}

export function useReview(job, { offline = false } = {}) {
  const id = job?.id
  const [state, setState] = useState(() => (id ? load(id) : {}))
  const [checking, setChecking] = useState(false)
  const [checkError, setCheckError] = useState('')
  const lastSent = useRef('')

  useEffect(() => { setState(id ? load(id) : {}) }, [id])
  useEffect(() => { if (id) save(id, state) }, [id, state])

  /* ---------- clarification questions ---------- */
  const base = job?.clarifications || []
  const questions = useMemo(() => {
    const edits = state.questions
    if (!edits) return base.map((q) => ({ ...q }))
    const byId = Object.fromEntries(base.map((q) => [q.id, q]))
    const out = []
    for (const e of edits) {
      const q = byId[e.id]
      if (!q) continue
      out.push({ ...q, question: e.question || q.question, include: e.include !== false, edited: !!e.question && e.question !== q.question })
      delete byId[e.id]
    }
    return out.concat(Object.values(byId).map((q) => ({ ...q })))
  }, [base, state.questions])

  const setQuestions = useCallback((list) => {
    setState((s) => ({ ...s, questions: list.map((q) => ({ id: q.id, question: q.question, include: q.include })) }))
  }, [])

  /* ---------- fixes ---------- */
  const baseFixes = job?.fixes || []
  const fixes = state.fixes || {}          // id -> {status, lo, hi, sentence}
  const setFix = useCallback((fid, value) => {
    setState((s) => {
      const next = { ...(s.fixes || {}) }
      if (value === null) delete next[fid]
      else next[fid] = { ...(next[fid] || {}), ...value }
      return { ...s, fixes: next }
    })
  }, [])

  // A fix as the reader sees it: their numbers and sentence over the proposal.
  const fixFor = useCallback((fid, proposal) => {
    const mine = fixes[fid] || {}
    const lo = mine.lo ?? proposal?.lo
    const hi = mine.hi ?? proposal?.hi
    const sentence = mine.sentence || (proposal?.checkable ? fixSentence(proposal.label, lo, hi) : proposal?.sentence)
    return { ...proposal, ...mine, lo, hi, sentence, status: mine.status || 'open' }
  }, [fixes])

  const allFixes = useMemo(() => {
    const list = baseFixes.map((f) => fixFor(f.id, f))
    // Fixes the solver suggested and the reader accepted are kept too.
    for (const [fid, v] of Object.entries(fixes)) {
      if (!baseFixes.some((f) => f.id === fid) && v.proposal) list.push(fixFor(fid, v.proposal))
    }
    return list
  }, [baseFixes, fixes, fixFor])

  const accepted = allFixes.filter((f) => f.status === 'accepted')
  const acceptedCheckable = accepted.filter((f) => f.checkable && f.actor)

  /* ---------- the solver's verdict on the accepted fixes ---------- */
  const check = state.check || null
  const runCheck = useCallback(async () => {
    if (!id || offline) return
    const payload = acceptedCheckable.map((f) => ({ actor: f.actor, lo: Number(f.lo), hi: Number(f.hi) }))
    const sig = JSON.stringify(payload)
    lastSent.current = sig
    if (!payload.length) {
      setState((s) => ({ ...s, check: null }))
      setCheckError('')
      return
    }
    setChecking(true)
    setCheckError('')
    try {
      const r = await fixCheck(id, payload)
      if (lastSent.current !== sig) return          // a newer check is on its way
      if (r.state === 'error') setCheckError((r.errors || ['That did not work.']).join(' '))
      else setState((s) => ({ ...s, check: { ...r, sig } }))
    } catch (err) {
      if (lastSent.current === sig) setCheckError(err.message)
    } finally {
      if (lastSent.current === sig) setChecking(false)
    }
  }, [id, acceptedCheckable])

  // Re-check shortly after the accepted set changes.
  const acceptedSig = JSON.stringify(acceptedCheckable.map((f) => [f.actor, f.lo, f.hi]))
  useEffect(() => {
    if (!id || !job?.spec || offline) return undefined
    if (check?.sig && JSON.stringify(JSON.parse(check.sig).map((f) => [f.actor, f.lo, f.hi])) === acceptedSig) return undefined
    const t = window.setTimeout(runCheck, 450)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [acceptedSig, id])

  const extras = useMemo(() => ({
    questions: questions.map((q) => ({ id: q.id, question: q.question, include: q.include })),
    fixes: accepted.map((f) => ({ sentence: f.sentence })),
  }), [questions, accepted])

  return {
    questions, setQuestions,
    resetQuestions: () => setState((s) => { const n = { ...s }; delete n.questions; return n }),
    allFixes, fixFor, setFix, accepted, check, checking, checkError, runCheck, extras, offline,
  }
}
