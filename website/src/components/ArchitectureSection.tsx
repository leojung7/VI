import { SUPPORTED_VIDEO_PLATFORMS } from '@vi/shared';

export function ArchitectureSection() {
  return (
    <section id="about" className="section">
      <div className="container">
        <div className="section-header">
          <div className="eyebrow">About VI &amp; Privacy</div>
          <h2 className="section-title">Privacy-first defaults and transparent architecture</h2>
          <p className="section-lead">
            VI is engineered as a modular platform where audio capture requires explicit user
            consent, zero secrets exist in frontend code, and real cloud AI calls will route
            through a dedicated backend proxy.
          </p>
        </div>

        <div className="arch-grid">
          <div className="arch-panel">
            <h3>Privacy &amp; Security Guarantees</h3>
            <ul className="arch-list">
              <li>No hidden or background audio capture — explicit Start, Pause, and Stop only.</li>
              <li>No microphone access unless separately and explicitly requested.</li>
              <li>No video downloading, stream extraction, or DRM circumvention.</li>
              <li>No API keys embedded in the website, extension, or public GitHub repository.</li>
              <li>Captured audio is not persisted unnecessarily; raw bytes stay transient.</li>
              <li>Live AI processing is labeled unavailable until a real engine is connected.</li>
            </ul>
          </div>

          <div className="arch-panel">
            <h3>Why Website-First + Manifest V3</h3>
            <ul className="arch-list">
              <li>
                The website (<code>website/</code>) is the product home deployed on GitHub Pages.
              </li>
              <li>
                The extension (<code>extension/</code>) handles authorized tab capture and the
                Shadow DOM floating window.
              </li>
              <li>
                <code>shared/</code> and <code>ai-engine/</code> keep types, messaging, and
                provider contracts strictly decoupled from UI code.
              </li>
              <li>
                Phase 3 MVP translation pipeline: <strong>Korean (`ko-KR`) → English</strong> and{' '}
                <strong>Japanese (`ja-JP`) → English</strong> via Google Cloud Speech-to-Text
                streaming and DeepL API v2 on the secure <code>backend/</code> WebSocket server.
              </li>
            </ul>
            <div className="platform-pills" aria-label="Default optional permission platforms">
              {SUPPORTED_VIDEO_PLATFORMS.map((p) => (
                <span key={p.id} className="pill">
                  {p.label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
