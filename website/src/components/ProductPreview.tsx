import { useState } from 'react';
import type { FloatingWindowTab } from '@vi/shared';

const PREVIEW_TABS: Array<{ id: FloatingWindowTab; label: string }> = [
  { id: 'subtitle', label: 'Subtitle' },
  { id: 'transcript', label: 'Transcript' },
  { id: 'ask', label: 'Ask VI' },
  { id: 'learn', label: 'Learn' },
  { id: 'notes', label: 'Notes' },
  { id: 'settings', label: 'Settings' },
];

export function ProductPreview() {
  const [activeTab, setActiveTab] = useState<FloatingWindowTab>('subtitle');

  return (
    <div className="preview-stage" aria-label="Interactive VI floating window interface preview">
      <div className="preview-topbar">
        <div className="preview-dots" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
        <span>Original Video Website · Native Player</span>
        <span className="pw-tag">Static UI Preview</span>
      </div>

      <div className="preview-video-backdrop">
        <div className="preview-video-meta">
          <span>Playback remains on source platform</span>
          <span style={{ fontFamily: 'var(--font-mono)' }}>04:12 / 18:40</span>
        </div>

        <div className="preview-floating-win">
          <div className="pw-header">
            <span className="pw-title">
              <span style={{ color: 'var(--accent)' }}>●</span> VI Floating Workspace
            </span>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              KO / JA → EN · Shadow DOM
            </span>
          </div>

          <div className="pw-tabs" role="tablist" aria-label="VI workspace preview tabs">
            {PREVIEW_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`pw-tab ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="pw-body" role="tabpanel">
            {activeTab === 'subtitle' && (
              <div>
                <div className="pw-subtitle-en">
                  [Sample] First, let us review the key terms before diving into the demo.
                </div>
                <div className="pw-subtitle-ja">
                  まずはデモに入る前に、重要なキーワードを一緒に確認しましょう。
                </div>
              </div>
            )}

            {activeTab === 'transcript' && (
              <div>
                <div className="pw-transcript-line">
                  <span className="pw-time">04:02</span>
                  <span>こんにちは、今日は新しい動画の解説を始めます。</span>
                </div>
                <div className="pw-transcript-line">
                  <span className="pw-time">04:07</span>
                  <span>この機能は音声をリアルタイムで理解するために設計されています。</span>
                </div>
                <div className="pw-transcript-line">
                  <span className="pw-time">04:12</span>
                  <span>まずは重要なキーワードを一緒に確認しましょう。</span>
                </div>
              </div>
            )}

            {activeTab === 'ask' && (
              <p className="pw-note">
                <strong>Planned capability:</strong> Ask VI AI will answer questions grounded in
                finalized transcript segments and timestamps once a backend AI provider is connected.
              </p>
            )}

            {activeTab === 'learn' && (
              <p className="pw-note">
                <strong>Planned capability:</strong> Inspect vocabulary readings, grammar patterns,
                and contextual nuance directly alongside the video without switching tabs.
              </p>
            )}

            {activeTab === 'notes' && (
              <p className="pw-note">
                <strong>Foundation ready:</strong> Save timestamped study notes inside the floating
                window and link them to transcript segments inside your reusable VideoContext.
              </p>
            )}

            {activeTab === 'settings' && (
              <p className="pw-note">
                Customize <strong>compact vs. expanded mode</strong>, font size, background opacity,
                original-language display, position, and explicit mock preview mode — persisted via{' '}
                <code>chrome.storage.local</code>.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="preview-caption">
        <span>Sample interface only — live AI translation is not yet connected.</span>
        <span>Shadow DOM isolated</span>
      </div>
    </div>
  );
}
