import { useEffect, useState } from 'react'
import { getBackends } from './api.js'

// Contact shown when the site runs without a backend (the hosted website).
// Leave empty to show no address. Set it before sharing the site with customers.
export const CONTACT_EMAIL = ''

// Built with `npm run build` from the bottling line example. Served from public/.
export const SAMPLE_REPORT = '/sample-report.pdf'
export const DEMO_BOOKING_URL = 'https://cal.com/hammad-hassan-py6mdj/reqshift-demo'

let cached = null

/**
 * Is an analysis backend reachable from this page? Locally, app.py serves the site
 * and answers /api. On a static host such as Vercel nothing answers, and the site
 * switches to its on-request mode instead of showing a broken workspace.
 */
export function useBackend() {
  const [state, setState] = useState(cached || { status: 'checking', backends: null })
  useEffect(() => {
    if (cached) return undefined
    let alive = true
    getBackends()
      .then((data) => { cached = { status: 'live', backends: data }; if (alive) setState(cached) })
      .catch(() => { cached = { status: 'offline', backends: null }; if (alive) setState(cached) })
    return () => { alive = false }
  }, [])
  return state
}
