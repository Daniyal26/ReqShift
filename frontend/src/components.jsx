import { useEffect, useRef } from 'react'
import { useNavigation } from './navigation.js'
import { DEMO_BOOKING_URL, SAMPLE_REPORT } from './site.js'
import './industrial-shell.css'

export function Mark({ size = 30 }) {
  return (
    <svg className="rs-mark" width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M3 28V4h15l8 8-8 8H9v8H3ZM9 14h7l3-3-3-3H9v6Z" fill="currentColor" fillRule="evenodd" />
      <path d="m18 21 5-5 7 12h-8l-4-7Z" fill="var(--rs-orange)" />
    </svg>
  )
}

export function Brand() {
  return (
    <span className="rs-brand">
      <Mark />
      ReqShift
    </span>
  )
}

export function NavLink({ to, extra, className, children, ...props }) {
  const { route, navigate } = useNavigation()
  const { onClick, ...rest } = props
  const section = typeof extra === 'string' ? extra : ''
  const href = `#${to}${section ? `/${section}` : ''}`
  const current = section ? (typeof window !== 'undefined' && window.location.hash === href ? 'location' : undefined) : (route === to ? 'page' : undefined)

  return (
    <a
      {...rest}
      href={href}
      className={className}
      aria-current={current}
      onClick={(event) => {
        if (onClick) onClick(event)
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || rest.target === '_blank') return
        event.preventDefault()
        navigate(to, extra)
        if (section || (route === to && !extra)) {
          // A same-page link can also close the mobile panel containing focus.
          window.requestAnimationFrame(() => {
            if (window.location.hash !== href) return
            const destination = document.getElementById(section || 'main')
            const heading = destination?.querySelector('h1,h2') || destination
            if (!heading) return
            heading.setAttribute('tabindex', '-1')
            heading.focus({ preventScroll: true })
            if (route === to) {
              if (section) destination.scrollIntoView()
              else window.scrollTo(0, 0)
            }
          })
        }
      }}
    >
      {children}
    </a>
  )
}

const destinations = [
  ['home', 'Product', 'signal'],
  ['how', 'How it works'],
  ['tenders', 'For tenders'],
  ['sample', 'Sample'],
  ['security', 'Security'],
  ['pricing', 'Pilot'],
  ['about', 'About'],
  ['analyze', 'Workspace'],
]

function NavigationItems() {
  return destinations.map(([to, label, extra]) => (
    <NavLink key={to} to={to} extra={extra}>{label}</NavLink>
  ))
}

export function ArrowIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M2.5 8h10m-4-4.25L12.75 8 8.5 12.25" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function Header({ menuOpen, onToggleMenu, scrolled }) {
  const header = useRef(null)
  const trigger = useRef(null)
  useEffect(() => {
    if (!menuOpen) return undefined
    let closing = false
    const close = () => {
      if (closing) return
      closing = true
      onToggleMenu()
    }
    const outside = (event) => {
      if (!header.current?.contains(event.target)) close()
    }
    // App owns Escape dismissal; return focus before the panel disappears.
    const escape = (event) => {
      if (event.key === 'Escape') trigger.current?.focus({ preventScroll: true })
    }
    const desktop = window.matchMedia('(min-width: 891px)')
    const resize = (event) => {
      if (!event.matches) return
      const focused = document.activeElement
      if (trigger.current === focused || focused?.closest('#mobileNav')) {
        const links = header.current?.querySelectorAll('.rs-desktop-nav a')
        const next = Array.from(links || []).find((a) => a.hash === focused.hash) || header.current?.querySelector('.rs-home-link')
        next?.focus({ preventScroll: true })
      }
      close()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    desktop.addEventListener('change', resize)
    window.addEventListener('hashchange', close)
    window.addEventListener('popstate', close)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
      desktop.removeEventListener('change', resize)
      window.removeEventListener('hashchange', close)
      window.removeEventListener('popstate', close)
    }
  }, [menuOpen, onToggleMenu])

  return (
    <>
      <a className="rs-announcement" href={SAMPLE_REPORT} target="_blank" rel="noopener">
        <span>Bottling line gap report</span><span className="rs-announcement-link">Read the sample <span aria-hidden="true">↗</span></span>
      </a>
      <header className={`rs-header${scrolled ? ' rs-header-raised' : ''}`} id="nav" ref={header}>
        <div className="rs-container rs-navbar">
          <NavLink to="home" className="rs-home-link" aria-label="ReqShift home"><Brand /></NavLink>
          <nav className="rs-desktop-nav" aria-label="Primary"><NavigationItems /></nav>
          <div className="rs-nav-actions">
            <a className="rs-button rs-book-demo" href={DEMO_BOOKING_URL} target="_blank" rel="noopener">Book a demo</a>
            <button
              ref={trigger}
              id="menuBtn"
              className="rs-menu-toggle"
              type="button"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls="mobileNav"
              onClick={onToggleMenu}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d={menuOpen ? 'm6 6 12 12M18 6 6 18' : 'M3 8h18M3 16h18'} stroke="currentColor" strokeWidth="1.6" />
              </svg>
            </button>
          </div>
        </div>
        <nav className="rs-mobile-nav" id="mobileNav" aria-label="Mobile" hidden={!menuOpen}>
          <div className="rs-container"><NavigationItems /></div>
        </nav>
      </header>
    </>
  )
}

export function Footer() {
  return (
    <footer className="rs-footer">
      <div className="rs-container rs-footer-frame">
        <div className="rs-footer-mast">
          <NavLink to="home" className="rs-home-link" aria-label="ReqShift home"><Brand /></NavLink>
          <span>Requirements engineering</span>
        </div>
        <div className="rs-footer-grid">
          <div className="rs-footer-intro">
            <p>Every finding, <span>back to its source.</span></p>
            <a className="rs-button rs-footer-demo" href={DEMO_BOOKING_URL} target="_blank" rel="noopener">Book a demo <span aria-hidden="true">↗</span></a>
          </div>
          <div>
            <h2>Product</h2>
            <ul>
              <li><NavLink to="how">How it works</NavLink></li>
              <li><NavLink to="analyze">Analysis workspace</NavLink></li>
              <li><NavLink to="tenders">For tender teams</NavLink></li>
              <li><NavLink to="sample">Sample analysis</NavLink></li>
              <li><a href={SAMPLE_REPORT} target="_blank" rel="noopener">Sample report (PDF)</a></li>
            </ul>
          </div>
          <div>
            <h2>ReqShift</h2>
            <ul>
              <li><NavLink to="about">About</NavLink></li>
              <li><NavLink to="pricing">Pilot</NavLink></li>
              <li><NavLink to="security">Security</NavLink></li>
            </ul>
          </div>
          <div>
            <h2>Legal</h2>
            <ul>
              <li><NavLink to="impressum">Impressum</NavLink></li>
              <li><NavLink to="privacy">Privacy policy</NavLink></li>
              <li><NavLink to="terms">Terms</NavLink></li>
            </ul>
          </div>
        </div>
        <div className="rs-footer-meta">
          <span>© {new Date().getFullYear()} ReqShift</span>
          <span>Specification review / GoalShift</span>
        </div>
      </div>
    </footer>
  )
}

export function PageHero({ eyebrow, title, children, wrapClassName = 'wrap' }) {
  return (
    <div className="page-hero rs-workspace-hero">
      <div className={wrapClassName}>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        {children}
      </div>
    </div>
  )
}
