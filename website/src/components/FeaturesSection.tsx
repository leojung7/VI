import { VI_CAPABILITY_REGISTRY, type CapabilityAvailability } from '@vi/ai-engine';

const AVAILABILITY_LABEL: Record<CapabilityAvailability, string> = {
  foundation_ready: 'Foundation Ready',
  mock_only: 'Mock Demo Only',
  planned: 'Planned',
  unavailable: 'Credentials Required',
};

export function FeaturesSection() {
  return (
    <section id="features" className="section">
      <div className="container">
        <div className="section-header">
          <div className="eyebrow">Capabilities &amp; Roadmap</div>
          <h2 className="section-title">Modular AI video intelligence, built honestly</h2>
          <p className="section-lead">
            Every capability is defined behind a provider-independent TypeScript interface inside{' '}
            <code>ai-engine/</code>. We clearly separate ready foundations and mock previews from
            planned AI services that require a backend proxy or local inference engine.
          </p>
        </div>

        <div className="features-grid">
          {VI_CAPABILITY_REGISTRY.map((cap) => (
            <article key={cap.id} className="feature-card">
              <div className="feature-card-top">
                <span className={`status-badge ${cap.availability}`}>
                  {AVAILABILITY_LABEL[cap.availability]}
                </span>
                {cap.requiresBackend && (
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    Backend required
                  </span>
                )}
              </div>
              <h3>{cap.name}</h3>
              <p>{cap.description}</p>
              <div className="feature-deps">
                {cap.providerDependencies.join(' · ')}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
