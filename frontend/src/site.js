import { useEffect, useState } from 'react'
import { getBackends } from './api.js'

// Contact shown when the site runs without a backend (the hosted website).
// Leave empty to show no address. Set it before sharing the site with customers.
export const CONTACT_EMAIL = ''

// Built with `npm run build` from the bottling line example. Served from public/.
export const SAMPLE_REPORT = '/sample-report.pdf'
export const DEMO_BOOKING_URL = 'https://cal.com/hammad-hassan-py6mdj/reqshift-demo'

// Legal details for the Impressum and the privacy policy (German law: § 5 DDG).
// Fill in every field before the site is shared with customers. While `name` is
// empty, the Impressum page says it is being prepared instead of showing anything.
export const IMPRESSUM = {
  name: '',          // full name of the person or company responsible
  street: '',        // street and number (a postal address, not a P.O. box)
  city: '',          // postcode and city
  country: 'Germany',
  email: '',         // a contact address that is read
  phone: '',         // optional, but a second fast contact route is expected
  vatId: '',         // USt-IdNr., if there is one
  register: '',      // e.g. 'Handelsregister: Amtsgericht ..., HRB ...', if registered
  responsible: '',   // person responsible for content (§ 18 Abs. 2 MStV), if different
}

let cached = null
let backendCheck = null

/**
 * Is an analysis backend reachable from this page? Locally, app.py serves the site
 * and answers /api. On a static host such as Vercel nothing answers, and the site
 * switches to its on-request mode instead of showing a broken workspace.
 */
export function useBackend() {
  const [state, setState] = useState(cached || { status: 'checking', backends: null })
  useEffect(() => {
    let alive = true
    // The launcher, examples and workspace can mount during the same check.
    // Share it instead of probing the backend once per component.
    backendCheck ??= getBackends()
      .then((data) => ({ status: 'live', backends: data }))
      .catch(() => ({ status: 'offline', backends: null }))
      .then((result) => { cached = result; return result })
    backendCheck.then((result) => { if (alive) setState(result) })
    return () => { alive = false }
  }, [])
  return state
}
