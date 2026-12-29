import { PRODUCT } from '@vi/shared';

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div>
          <strong style={{ color: 'var(--text-primary)' }}>
            {PRODUCT.shortName} — {PRODUCT.fullName}
          </strong>{' '}
          · {PRODUCT.tagline}
        </div>
        <div className="footer-links">
          <a href="#features">Features</a>
          <a href="#how-it-works">How It Works</a>
          <a href="#install">Extension</a>
          <a href={PRODUCT.repositoryUrl} target="_blank" rel="noopener noreferrer">
            GitHub ↗
          </a>
          <a
            href={`${PRODUCT.repositoryUrl}/blob/main/docs/PRIVACY.md`}
            target="_blank"
            rel="noopener noreferrer"
          >
            Privacy ↗
          </a>
        </div>
      </div>
    </footer>
  );
}
