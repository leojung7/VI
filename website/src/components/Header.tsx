import { useState } from 'react';
import { PRODUCT } from '@vi/shared';

interface HeaderProps {
  onFocusLauncher: () => void;
}

const NAV_ITEMS = [
  { label: 'Home', href: '#home' },
  { label: 'Features', href: '#features' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'About', href: '#about' },
  { label: 'Install Extension', href: '#install' },
];

export function Header({ onFocusLauncher }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleGetStarted = () => {
    setMenuOpen(false);
    onFocusLauncher();
  };

  return (
    <header className="site-header">
      <div className="container header-inner">
        <a href="#home" className="brand" aria-label={`${PRODUCT.shortName} — ${PRODUCT.fullName}`}>
          <span className="brand-mark" aria-hidden="true">
            V<span>I</span>
          </span>
          <span className="brand-meta">
            <span>{PRODUCT.shortName}</span>
            <span className="brand-sub">{PRODUCT.fullName}</span>
          </span>
        </a>

        <nav className="nav-links" aria-label="Primary">
          {NAV_ITEMS.map((item) => (
            <a key={item.href} href={item.href} className="nav-link">
              {item.label}
            </a>
          ))}
        </nav>

        <div className="header-actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={handleGetStarted}>
            Get Started
          </button>
        </div>

        <button
          type="button"
          className="mobile-toggle"
          aria-expanded={menuOpen}
          aria-controls="mobile-nav"
          aria-label="Toggle navigation menu"
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          {menuOpen ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          ) : (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
            </svg>
          )}
        </button>
      </div>

      <nav id="mobile-nav" className={`mobile-menu ${menuOpen ? 'open' : ''}`} aria-label="Mobile">
        {NAV_ITEMS.map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="nav-link"
            onClick={() => setMenuOpen(false)}
          >
            {item.label}
          </a>
        ))}
        <button type="button" className="btn btn-primary" onClick={handleGetStarted}>
          Get Started
        </button>
      </nav>
    </header>
  );
}
