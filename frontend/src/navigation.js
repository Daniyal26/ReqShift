import { createContext, useContext } from 'react'

export const PAGE_NAMES = [
  'home', 'how', 'analyze', 'security', 'pricing', 'about',
  'privacy', 'terms', 'tenders', 'sample', 'impressum',
]

export const PAGE_TITLES = {
  home: 'ReqShift | Engineering specification review',
  how: 'How it works | ReqShift',
  analyze: 'Live analysis | ReqShift',
  security: 'Security | ReqShift',
  pricing: 'Pilot | ReqShift',
  about: 'About | ReqShift',
  privacy: 'Privacy policy | ReqShift',
  terms: 'Terms of use | ReqShift',
  tenders: 'Clarification letters for tenders | ReqShift',
  sample: 'Sample analysis | ReqShift',
  impressum: 'Impressum | ReqShift',
}

export const NavigationContext = createContext({
  route: 'home',
  navigate: () => {},
})

export function useNavigation() {
  return useContext(NavigationContext)
}

export function normalizeRoute(hash) {
  const raw = (hash || '#home').slice(1)
  const name = raw.split('/')[0] || 'home'
  return PAGE_NAMES.includes(name) ? name : 'home'
}

// Section links keep their destination when copied, opened in a new tab or
// revisited using browser history. Selected workspace examples are transient.
export function sectionFromHash(hash) {
  const [, section] = (hash || '').slice(1).split('/')
  return section && /^[a-z][a-z0-9-]*$/.test(section) ? section : null
}
