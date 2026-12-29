import { appConfig } from '../types/config';
import { PRODUCT } from '@vi/shared';

const STEPS = [
  {
    number: '01',
    title: 'Install the VI extension',
    body: 'Add the Chrome extension from the Web Store (or load extension/dist in Developer Mode during development).',
  },
  {
    number: '02',
    title: 'Open a video website',
    body: 'Paste a URL into the launcher above or visit a supported site directly. Playback stays on the native player.',
  },
  {
    number: '03',
    title: 'Grant site permissions',
    body: 'VI uses minimal Manifest V3 permissions with optional per-site access — no blanket host permissions.',
  },
  {
    number: '04',
    title: 'Activate VI explicitly',
    body: 'Click the VI toolbar icon to inject the Shadow DOM floating window and authorize tab audio capture.',
  },
  {
    number: '05',
    title: 'Use the floating workspace',
    body: 'Control capture with Start, Pause, and Stop. Switch between compact subtitles and expanded AI tabs.',
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="section">
      <div className="container">
        <div className="section-header">
          <div className="eyebrow">How It Works</div>
          <h2 className="section-title">Website-first discovery, native video playback</h2>
          <p className="section-lead">
            VI never re-hosts, embeds, or scrapes video files. You watch directly on the original
            platform while the Chrome extension acts as a lightweight, user-controlled browser layer.
          </p>
        </div>

        <div className="steps-grid">
          {STEPS.map((step) => (
            <article key={step.number} className="step-card">
              <div className="step-num">{step.number}</div>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </article>
          ))}
        </div>

        <div id="install" className="install-banner">
          <div>
            <div className="eyebrow" style={{ marginBottom: 6 }}>
              Chrome Extension · Manifest V3
            </div>
            <h3>
              {appConfig.isStorePublished
                ? 'Install VI from the Chrome Web Store'
                : 'Chrome Web Store Listing — Coming Soon'}
            </h3>
            <p>
              {appConfig.isStorePublished
                ? 'Add the official VI extension to connect your browser to the website launcher.'
                : 'The extension is currently in initial development and has not been submitted to the Chrome Web Store yet. Developers can build and load it locally from the repository.'}
            </p>
          </div>

          <div className="install-actions">
            {appConfig.isStorePublished ? (
              <a
                href={appConfig.chromeWebStoreUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-primary"
              >
                Open Chrome Web Store ↗
              </a>
            ) : (
              <span className="pill pending">Development / Pre-release</span>
            )}
            <a
              href={`${PRODUCT.repositoryUrl}/blob/main/docs/DEVELOPMENT.md`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-secondary"
            >
              Local Install Guide ↗
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
