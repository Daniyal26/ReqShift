import { useEffect, useRef } from 'react'
import { useNavigation } from './navigation.js'
import { SAMPLE_REPORT } from './site.js'
import './industrial-shell.css'

export function Mark({ size = 30 }) {
  return (
    <svg className="rs-mark" width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M3 28V4h15l8 8-8 8H9v8H3ZM9 14h7l3-3-3-3H9v6Z" fill="currentColor" fillRule="evenodd" />
      <path d="m18 21 5-5 7 12h-8l-4-7Z" fill="#c67b32" />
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

  return (
    <a
      {...rest}
      href={`#${to}${typeof extra === 'string' ? `/${extra}` : ''}`}
      className={className}
      aria-current={route === to ? 'page' : undefined}
      onClick={(event) => {
        if (onClick) onClick(event)
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || rest.target === '_blank') return
        event.preventDefault()
        navigate(to, extra)
        if (route === to) {
          if (typeof extra === 'string') document.getElementById(extra)?.scrollIntoView()
          else if (!extra) window.scrollTo(0, 0)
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
  ['security', 'Security'],
  ['pricing', 'Pilot'],
  ['about', 'About'],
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

function WorkspaceLink({ className = '' }) {
  return (
    <NavLink to="analyze" className={`rs-button rs-button-primary ${className}`}>
      Analyse a specification <ArrowIcon />
    </NavLink>
  )
}

export function Header({ menuOpen, onToggleMenu, scrolled }) {
  const header = useRef(null)
  const trigger = useRef(null)
  useEffect(() => {
    if (!menuOpen) return undefined
    const outside = (e) => { if (!header.current?.contains(e.target)) onToggleMenu() }
    // App owns Escape dismissal; keep keyboard focus on the disclosure.
    const escape = (e) => { if (e.key === 'Escape') trigger.current?.focus() }
    const desktop = window.matchMedia('(min-width: 891px)')
    const resize = (e) => { if (e.matches) onToggleMenu() }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    desktop.addEventListener('change', resize)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
      desktop.removeEventListener('change', resize)
    }
  }, [menuOpen, onToggleMenu])

  return (
    <header className={`rs-header${scrolled ? ' rs-header-raised' : ''}`} id="nav" ref={header}>
      <div className="rs-container rs-navbar">
        <NavLink to="home" className="rs-home-link" aria-label="ReqShift home"><Brand /></NavLink>
        <nav className="rs-desktop-nav" aria-label="Primary"><NavigationItems /></nav>
        <div className="rs-nav-actions">
          <WorkspaceLink className="rs-nav-cta" />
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
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d={menuOpen ? 'm6 6 12 12M18 6 6 18' : 'M3 7h18M3 12h18M3 17h18'} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </div>
      <nav className="rs-mobile-nav" id="mobileNav" aria-label="Mobile" hidden={!menuOpen}>
        <div className="rs-container">
          <NavigationItems />
          <WorkspaceLink />
        </div>
      </nav>
    </header>
  )
}

export function Footer() {
  return (
    <footer className="rs-footer">
      <div className="rs-container">
        <div className="rs-footer-grid">
          <div className="rs-footer-intro">
            <NavLink to="home" className="rs-home-link" aria-label="ReqShift home"><Brand /></NavLink>
            <p>The factory for engineering specifications. Trace missing requirements back to the source.</p>
          </div>
          <div>
            <h2>Product</h2>
            <ul>
              <li><NavLink to="how">How it works</NavLink></li>
              <li><NavLink to="analyze">Analysis workspace</NavLink></li>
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
              <li><NavLink to="privacy">Privacy policy</NavLink></li>
              <li><NavLink to="terms">Terms</NavLink></li>
            </ul>
          </div>
        </div>
        <div className="rs-footer-meta">
          <span>© {new Date().getFullYear()} ReqShift</span>
          <span>Requirements engineering</span>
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
