import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Footer, Header } from './components.jsx'
import { NavigationContext, PAGE_TITLES, normalizeRoute, sectionFromHash } from './navigation.js'
import AnalyzePage from './pages/Analyze.jsx'
import { AboutPage, HomePage, HowPage, PricingPage, SecurityPage, TermsPage } from './pages/Marketing.jsx'
import { ImpressumPage, PrivacyPage, TendersPage } from './pages/Company.jsx'
import SamplePage from './pages/Sample.jsx'

const PAGES = {
  home: HomePage,
  how: HowPage,
  analyze: AnalyzePage,
  security: SecurityPage,
  pricing: PricingPage,
  about: AboutPage,
  privacy: PrivacyPage,
  terms: TermsPage,
  tenders: TendersPage,
  sample: SamplePage,
  impressum: ImpressumPage,
}

function Page({ name, section, children }) {
  const rootRef = useRef(null)

  useEffect(() => {
    document.title = PAGE_TITLES[name] || PAGE_TITLES.home

    if (typeof section === 'string') {
      const timer = window.setTimeout(() => {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        document.getElementById(section)?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' })
      }, 30)
      return () => window.clearTimeout(timer)
    }

    window.scrollTo(0, 0)
    const heading = rootRef.current?.querySelector('h1')
    if (heading) {
      heading.setAttribute('tabindex', '-1')
      heading.focus({ preventScroll: true })
    }
    return undefined
  }, [name, section])

  useEffect(() => {
    const root = rootRef.current
    if (!root) return undefined

    const items = Array.from(root.querySelectorAll('.reveal:not(.in)'))
    if (!('IntersectionObserver' in window)) {
      items.forEach((item) => item.classList.add('in'))
      return undefined
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return
          entry.target.classList.add('in')
          observer.unobserve(entry.target)
        })
      },
      { threshold: 0.12 },
    )
    items.forEach((item) => observer.observe(item))
    return () => observer.disconnect()
  }, [name])

  return (
    <div className="page on" data-page={name} ref={rootRef}>
      {children}
    </div>
  )
}

export default function App() {
  const [route, setRoute] = useState(() => normalizeRoute(window.location.hash))
  const [section, setSection] = useState(() => sectionFromHash(window.location.hash))
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onLocationChange = () => {
      setRoute(normalizeRoute(window.location.hash))
      setSection(sectionFromHash(window.location.hash))
    }
    window.addEventListener('hashchange', onLocationChange)
    window.addEventListener('popstate', onLocationChange)
    return () => {
      window.removeEventListener('hashchange', onLocationChange)
      window.removeEventListener('popstate', onLocationChange)
    }
  }, [])

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const navigate = useCallback((name, extra = null) => {
    const next = normalizeRoute(`#${name}`)
    setRoute(next)
    setSection(extra || null)
    setMenuOpen(false)
    try {
      window.history.pushState(null, '', `#${next}${typeof extra === 'string' ? `/${extra}` : ''}`)
    } catch {
      setRoute(next)
    }
  }, [])

  const navigationValue = useMemo(() => ({ route, navigate }), [route, navigate])
  const ActivePage = PAGES[route] || HomePage

  return (
    <NavigationContext.Provider value={navigationValue}>
      <a className="skip" href="#main" onClick={(event) => {
        event.preventDefault()
        document.getElementById('main')?.focus()
      }}>Skip to content</a>
      <Header
        menuOpen={menuOpen}
        onToggleMenu={() => setMenuOpen((open) => !open)}
        scrolled={scrolled}
      />
      <main id="main" tabIndex={-1}>
        <Page key={route} name={route} section={section}>
          <ActivePage section={section} />
        </Page>
      </main>
      <Footer />
    </NavigationContext.Provider>
  )
}
