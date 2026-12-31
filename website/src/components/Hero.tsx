import type { FormEvent, RefObject } from 'react';
import { PRODUCT } from '@vi/shared';
import type { ExtensionStatusSnapshot } from '../services/extension-bridge';
import type { LaunchFeedback } from '../hooks/useVideoLauncher';
import type { UrlValidationResult } from '@vi/shared';
import { appConfig } from '../types/config';
import { ProductPreview } from './ProductPreview';

interface HeroProps {
  inputRef: RefObject<HTMLInputElement | null>;
  urlInput: string;
  validation: UrlValidationResult | null;
  isLaunching: boolean;
  feedback: LaunchFeedback | null;
  extensionStatus: ExtensionStatusSnapshot;
  onUrlChange: (val: string) => void;
  onLaunch: (url?: string) => Promise<boolean>;
  onSampleSelect: (sample: string) => void;
}

const SAMPLE_URL = 'https://www.youtube.com/watch?v=aqz-KE-bpKQ';

function extensionPillClass(state: ExtensionStatusSnapshot['state']): string {
  if (state === 'installed') return 'pill installed';
  if (state === 'not_installed' || state === 'not_configured') return 'pill pending';
  return 'pill';
}

function extensionPillLabel(status: ExtensionStatusSnapshot): string {
  switch (status.state) {
    case 'installed':
      return `Extension v${status.extensionVersion ?? '?'} detected`;
    case 'checking':
      return 'Checking Chrome extension…';
    case 'not_installed':
      return 'Extension not detected';
    case 'not_configured':
      return 'Extension dev build (not paired)';
    case 'unsupported_browser':
      return 'Chrome required for extension';
  }
}

export function Hero({
  inputRef,
  urlInput,
  validation,
  isLaunching,
  feedback,
  extensionStatus,
  onUrlChange,
  onLaunch,
  onSampleSelect,
}: HeroProps) {
  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void onLaunch();
  };

  const inputClass =
    validation === null
      ? 'launcher-input'
      : validation.valid
        ? 'launcher-input valid'
        : 'launcher-input invalid';

  return (
    <section id="home" className="hero">
      <div className="container hero-grid">
        <div>
          <div className="hero-badge-row">
            <span className="pill accent">
              <span className="pill-dot" style={{ background: 'var(--accent)' }} />
              Website-First Platform · v{PRODUCT.version}
            </span>
            <span className={extensionPillClass(extensionStatus.state)} title={extensionStatus.detail}>
              <span className="pill-dot" />
              {extensionPillLabel(extensionStatus)}
            </span>
          </div>

          <h1 className="hero-title">
            Your AI companion for <span className="accent-word">every video.</span>
          </h1>

          <p className="hero-subtitle">
            Paste any video webpage URL to launch it on its original site. Activate VI through our
            Chrome extension for a floating workspace with user-authorized tab audio capture and a
            unified <strong>Korean → English</strong> &amp; <strong>Japanese → English</strong>{' '}
            real-time translation pipeline (requires the VI backend service for live AI).
          </p>

          <div className="launcher-card">
            <form className="launcher-form" onSubmit={handleSubmit} noValidate>
              <div className="launcher-input-wrap">
                <label htmlFor="video-url-input" className="sr-only">
                  Video webpage URL
                </label>
                <input
                  ref={inputRef}
                  id="video-url-input"
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  spellCheck={false}
                  className={inputClass}
                  placeholder="https://www.youtube.com/watch?v=..."
                  value={urlInput}
                  onChange={(e) => onUrlChange(e.target.value)}
                  aria-invalid={validation !== null && !validation.valid}
                  aria-describedby="launcher-feedback"
                />
              </div>
              <button type="submit" className="btn btn-primary" disabled={isLaunching}>
                {isLaunching ? 'Opening…' : 'Start Watching'}
              </button>
            </form>

            <div className="launcher-meta">
              <span>Opens the original site in a new tab. No video hosting or embedding.</span>
              <span className="sample-links">
                <button
                  type="button"
                  className="link-btn"
                  onClick={() => onSampleSelect(SAMPLE_URL)}
                >
                  Try sample URL
                </button>
              </span>
            </div>

            <div id="launcher-feedback" aria-live="polite">
              {validation && !validation.valid && (
                <div className="launcher-message error" role="alert">
                  {validation.errorMessage}
                </div>
              )}

              {validation && validation.valid && validation.warning && !feedback && (
                <div className="launcher-message warning">{validation.warning}</div>
              )}

              {validation && validation.valid && validation.platform && !feedback && (
                <div className="launcher-message info">
                  Ready to open on <strong>{validation.platform.label}</strong>
                  {validation.videoId ? ` (ID: ${validation.videoId})` : ''}. Original playback stays
                  on {validation.hostname}.
                </div>
              )}

              {feedback && (
                <div className={`launcher-message ${feedback.kind}`}>
                  {feedback.message}{' '}
                  <a href={feedback.launchedUrl} target="_blank" rel="noopener noreferrer">
                    Open video link ↗
                  </a>
                </div>
              )}
            </div>
          </div>

          <div className="hero-secondary-row">
            <a
              href={appConfig.isStorePublished ? appConfig.chromeWebStoreUrl : '#install'}
              className="hero-secondary-link"
              {...(appConfig.isStorePublished
                ? { target: '_blank', rel: 'noopener noreferrer' }
                : {})}
            >
              {appConfig.isStorePublished
                ? 'Install Chrome Extension ↗'
                : 'Install Chrome Extension (Coming Soon)'}
            </a>
            <span>{PRODUCT.secondaryTagline}</span>
          </div>
        </div>

        <ProductPreview />
      </div>
    </section>
  );
}
