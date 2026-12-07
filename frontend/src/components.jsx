import { useNavigation } from './navigation.js'

export function Mark({ size = 28 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="11" fill="none" stroke="currentColor" strokeWidth="2.3" strokeDasharray="54 16" />
      <circle cx="23.2" cy="8.8" r="3.1" fill="#8B7CF6" />
    </svg>
  )
}

export function Brand() {
  return (
    <span className="brand">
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
      href={`#${to}`}
      className={className}
      aria-current={route === to ? 'page' : undefined}
      onClick={(event) => {
        if (onClick) onClick(event)
        if (event.defaultPrevented) return
        event.preventDefault()
        navigate(to, extra)
      }}
    >
      {children}
    </a>
  )
}

export function Header({ menuOpen, onToggleMenu, scrolled }) {
  return (
    <>
      <header className={`nav${scrolled ? ' scrolled' : ''}`} id="nav">
        <div className="wrap-wide nav-inner">
          <NavLink to="home" className="brand" aria-label="ReqShift home">
            <Mark />
            <span>ReqShift</span>
          </NavLink>
          <nav className="nav-links" aria-label="Primary">
            <NavLink to="home" extra="signal">Product</NavLink>
            <NavLink to="how">How it works</NavLink>
            <NavLink to="tenders">For tenders</NavLink>
            <NavLink to="analyze">Live analysis</NavLink>
            <NavLink to="security">Security</NavLink>
          </nav>
          <div className="nav-cta">
            <NavLink to="pricing" className="btn btn-ghost btn-sm">Pilot</NavLink>
            <NavLink to="analyze" className="btn btn-primary btn-sm">Open workspace</NavLink>
            <button
              className="menu-btn"
              id="menuBtn"
              type="button"
              aria-label="Open menu"
              aria-expanded={menuOpen}
              aria-controls="mobileNav"
              onClick={onToggleMenu}
            >
              <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M3 5h12M3 9h12M3 13h12" />
              </svg>
            </button>
          </div>
        </div>
      </header>
      <div className={`mobile-nav${menuOpen ? ' open' : ''}`} id="mobileNav" hidden={!menuOpen}>
        <NavLink to="home">Product</NavLink>
        <NavLink to="how">How it works</NavLink>
        <NavLink to="tenders">For tenders</NavLink>
        <NavLink to="sample">Sample analysis</NavLink>
        <NavLink to="analyze">Live analysis</NavLink>
        <NavLink to="security">Security</NavLink>
        <NavLink to="pricing">Pilot</NavLink>
        <NavLink to="about">About</NavLink>
        <div className="mcta">
          <NavLink to="sample" className="btn btn-secondary btn-full">See a sample analysis</NavLink>
          <NavLink to="analyze" className="btn btn-primary btn-full">Open workspace</NavLink>
        </div>
      </div>
    </>
  )
}

export function Footer() {
  return (
    <footer>
      <div className="wrap-wide">
        <div className="foot">
          <div>
            <div className="brand" style={{ marginBottom: 12 }}>
              <Mark size={22} />
              ReqShift
            </div>
            <p>Spec in. Missing numbers out. Proof only after you approve the model.</p>
          </div>
          <div>
            <h4>Product</h4>
            <ul>
              <li><NavLink to="how">How it works</NavLink></li>
              <li><NavLink to="analyze">Live analysis</NavLink></li>
              <li><NavLink to="security">Security</NavLink></li>
              <li><NavLink to="tenders">For tender teams</NavLink></li>
              <li><NavLink to="sample">Sample analysis</NavLink></li>
              <li><NavLink to="pricing">Pilot</NavLink></li>
            </ul>
          </div>
          <div>
            <h4>Company</h4>
            <ul>
              <li><NavLink to="about">About</NavLink></li>
            </ul>
          </div>
          <div>
            <h4>Legal</h4>
            <ul>
              <li><NavLink to="impressum">Impressum</NavLink></li>
              <li><NavLink to="privacy">Privacy policy</NavLink></li>
              <li><NavLink to="terms">Terms</NavLink></li>
            </ul>
          </div>
        </div>
        <div className="foot-b">
          <span>© {new Date().getFullYear()} ReqShift</span>
          <span>The solver does not guess.</span>
        </div>
      </div>
    </footer>
  )
}

export function PageHero({ eyebrow, title, children, wrapClassName = 'wrap' }) {
  return (
    <div className="page-hero">
      <div className={wrapClassName}>
        <div className="eyebrow">{eyebrow}</div>
        <h1>{title}</h1>
        {children}
      </div>
    </div>
  )
}
