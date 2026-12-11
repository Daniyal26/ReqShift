import { useEffect, useRef, useState } from 'react'
import { useNavigation } from './navigation.js'
import { DEMO_BOOKING_URL, SAMPLE_REPORT } from './site.js'
import './industrial-shell.css'

export function Mark({ size = 30 }) {
  return (
    <svg className="rs-mark" width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M3 28V4h15l8 8-8 8H9v8H3ZM9 14h7l3-3-3-3H9v6Z" fill="currentColor" fillRule="evenodd" />
      <path d="m18 21 5-5 7 12h-8l-4-7Z" fill="currentColor" />
    </svg>
  )
}

export function Brand() {
  return (
    <span className="rs-brand" aria-label="ReqShift">
      <Mark />
      <span aria-hidden="true">eqShift</span>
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

const groups = {
  Product: [
    { to: 'home', extra: 'signal', label: 'Product overview', detail: 'What ReqShift checks', icon: 'product' },
    { to: 'how', label: 'How it works', detail: 'From source clause to model', icon: 'workflow' },
    { to: 'tenders', label: 'For tender teams', detail: 'Clarification letters before the deadline', icon: 'document' },
  ],
  Resources: [
    { to: 'home', extra: 'workflow', label: 'Interactive walkthrough', detail: 'Explore a bottling-line review', icon: 'workflow' },
    { to: 'sample', label: 'Interactive sample analysis', detail: 'Click through a real result', icon: 'workspace' },
    { href: SAMPLE_REPORT, label: 'Sample report', detail: 'Read the original two-page PDF', icon: 'document' },
  ],
}

function NavIcon({ name, size = 20 }) {
  const paths = {
    workspace: <><rect x="3" y="4.5" width="18" height="15" rx="3" /><path d="M3 9h18M8 9v10.5" /></>,
    document: <><path d="M5 3.5h8l5.5 5.5v11.5H5z" /><path d="M13 3.5V9h5.5M8.5 13h6.5m-6.5 3.1h4.5" /></>,
    workflow: <><rect x="3" y="3" width="6" height="6" rx="1.5" /><rect x="15" y="15" width="6" height="6" rx="1.5" /><path d="M6 9v6a3 3 0 0 0 3 3h6m-2-12h5v5" /></>,
    product: <><rect x="3.5" y="3.5" width="7" height="7" rx="2" /><rect x="13.5" y="3.5" width="7" height="7" rx="2" /><rect x="3.5" y="13.5" width="7" height="7" rx="2" /><path d="M14 17h6m-3-3v6" /></>,
    down: <path d="m6 9 6 6 6-6" />,
    close: <path d="m6 6 12 12M18 6 6 18" />,
    menu: <path d="M3.5 6h17M3.5 12h17M3.5 18h17" />,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function MenuItem({ item, onChoose }) {
  const content = <>
    <span className={`rs-menu-icon rs-menu-icon-${item.icon}`}><NavIcon name={item.icon} /></span>
    <span className="rs-menu-item-text"><strong>{item.label}</strong><small>{item.detail}</small></span>
  </>
  return item.href
    ? <a className="rs-menu-item" href={item.href} target="_blank" rel="noopener" onClick={onChoose}>{content}</a>
    : <NavLink className="rs-menu-item" to={item.to} extra={item.extra} onClick={onChoose}>{content}</NavLink>
}

function DesktopNav() {
  const [open, setOpen] = useState(null)
  const selected = useRef(null)
  const trigger = useRef(null)
  useEffect(() => {
    if (!open) return undefined
    const close = () => setOpen(null)
    const closeOutside = (event) => {
      if (!selected.current?.contains(event.target)) close()
    }
    const escape = (event) => {
      if (event.key === 'Escape') {
        trigger.current?.focus({ preventScroll: true })
        close()
      }
    }
    const mobile = window.matchMedia('(max-width: 899px)')
    const resize = () => {
      if (!mobile.matches) return
      if (selected.current?.contains(document.activeElement)) document.getElementById('menuBtn')?.focus({ preventScroll: true })
      close()
    }
    document.addEventListener('keydown', escape)
    document.addEventListener('focusin', closeOutside)
    document.addEventListener('pointerdown', closeOutside)
    window.addEventListener('hashchange', close)
    window.addEventListener('popstate', close)
    mobile.addEventListener('change', resize)
    return () => {
      document.removeEventListener('keydown', escape)
      document.removeEventListener('focusin', closeOutside)
      document.removeEventListener('pointerdown', closeOutside)
      window.removeEventListener('hashchange', close)
      window.removeEventListener('popstate', close)
      mobile.removeEventListener('change', resize)
    }
  }, [open])
  return (
    <nav className="rs-desktop-nav" aria-label="Primary">
      {Object.entries(groups).map(([group, items]) => {
        const active = open === group
        const id = `rs-nav-${group.toLowerCase()}`
        return <div key={group} className="rs-nav-group" ref={active ? selected : null}>
          <button type="button" className="rs-nav-link" aria-expanded={active} aria-controls={id} ref={active ? trigger : null} onClick={() => setOpen(active ? null : group)}>
            {group} <NavIcon name="down" size={14} />
          </button>
          <div className="rs-nav-popover" id={id} hidden={!active}>
            {items.map((item) => <MenuItem key={item.label} item={item} onChoose={() => {
              if (item.href) trigger.current?.focus({ preventScroll: true })
              setOpen(null)
            }} />)}
          </div>
        </div>
      })}
      <NavLink className="rs-nav-link" to="security">Security</NavLink>
      <NavLink className="rs-nav-link" to="pricing">Pilot</NavLink>
      <NavLink className="rs-nav-link" to="about">About</NavLink>
    </nav>
  )
}

function Announcement() {
  const [dismissed, setDismissed] = useState(() => {
    try { return sessionStorage.getItem('reqshift.report.dismissed') === '1' } catch { return false }
  })
  if (dismissed) return null
  return <aside className="rs-announcement" aria-label="Sample report announcement">
    <p>
      <span className="rs-announcement-tag">Sample</span>
      <span>Inside the bottling-line review<span className="rs-announcement-more">: two critical gaps in a 210-word specification.</span></span>
      <a href={SAMPLE_REPORT} target="_blank" rel="noopener">Read the sample report<span className="rs-visually-hidden"> (PDF, opens in a new tab)</span> <span aria-hidden="true">→</span></a>
    </p>
    <button className="rs-dismiss" type="button" aria-label="Dismiss announcement" onClick={() => {
      setDismissed(true)
      try { sessionStorage.setItem('reqshift.report.dismissed', '1') } catch { /* Optional tab preference. */ }
      document.querySelector('.rs-navbar .rs-home-link')?.focus({ preventScroll: true })
    }}><NavIcon name="close" size={18} /></button>
  </aside>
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
    const desktop = window.matchMedia('(min-width: 900px)')
    const resize = (event) => {
      if (!event.matches) return
      const focused = document.activeElement
      if (trigger.current === focused || focused?.closest('#mobileNav')) {
        const links = header.current?.querySelectorAll('.rs-desktop-nav a, .rs-nav-actions a')
        const next = Array.from(links || []).find((a) => a.href === focused.href && a.getClientRects().length) || header.current?.querySelector('.rs-home-link')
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
      <Announcement />
      <header className={`rs-header${scrolled ? ' rs-header-raised' : ''}`} id="nav" ref={header}>
        <div className="rs-container rs-navbar">
          <NavLink to="home" className="rs-home-link" aria-label="ReqShift home"><Brand /></NavLink>
          <DesktopNav />
          <div className="rs-nav-actions">
            <a className="rs-button rs-button-outline rs-book-demo" href={DEMO_BOOKING_URL} target="_blank" rel="noopener">Book a demo</a>
            <NavLink to="analyze" className="rs-button rs-button-primary rs-nav-workspace" aria-label="Open workspace">Workspace <span aria-hidden="true">→</span></NavLink>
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
              <NavIcon name={menuOpen ? 'close' : 'menu'} size={23} />
            </button>
          </div>
        </div>
        <nav className="rs-mobile-nav" id="mobileNav" aria-label="Mobile" hidden={!menuOpen}>
          <div className="rs-container rs-mobile-inner">
            <div className="rs-mobile-links">
              <NavLink to="home" extra="signal">Product</NavLink>
              <NavLink to="how">How it works</NavLink>
              <NavLink to="tenders">For tender teams</NavLink>
              <NavLink to="security">Security</NavLink>
              <NavLink to="pricing">Pilot</NavLink>
              <NavLink to="about">About</NavLink>
              <NavLink to="analyze">Workspace</NavLink>
            </div>
            <div className="rs-mobile-resources">
              <p>Resources</p>
              {groups.Resources.map((item) => <MenuItem key={item.label} item={item} onChoose={item.href ? () => {
                trigger.current?.focus({ preventScroll: true })
                onToggleMenu()
              } : undefined} />)}
            </div>
            <a className="rs-button rs-button-outline rs-book-demo" href={DEMO_BOOKING_URL} target="_blank" rel="noopener" onClick={() => {
              trigger.current?.focus({ preventScroll: true })
              onToggleMenu()
            }}>Book a demo <ArrowIcon /></a>
          </div>
        </nav>
      </header>
    </>
  )
}

export function Footer() {
  return (
    <footer className="rs-footer">
      <div className="rs-container rs-footer-frame">
        <div className="rs-footer-grid">
          <div className="rs-footer-intro">
            <NavLink to="home" className="rs-home-link" aria-label="ReqShift home"><Brand /></NavLink>
            <p>Trace every finding back to its source.</p>
            <div className="rs-footer-actions">
              <NavLink to="analyze" className="rs-button rs-footer-demo">Analyse a specification <ArrowIcon /></NavLink>
              <a className="rs-button rs-button-outline" href={DEMO_BOOKING_URL} target="_blank" rel="noopener">Book a demo <span aria-hidden="true">↗</span></a>
            </div>
          </div>
          <div>
            <h2>Product</h2>
            <ul>
              <li><NavLink to="how">How it works</NavLink></li>
              <li><NavLink to="home" extra="workflow">Walkthrough</NavLink></li>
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
          <span>Engineering specification review</span>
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
