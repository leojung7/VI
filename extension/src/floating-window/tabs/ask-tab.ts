export function renderAskTab(): string {
  return `
    <div class="vi-empty">
      <strong style="color:#f1f5f9;">Ask VI AI — Planned Capability</strong><br/><br/>
      This workspace tab is reserved for the <code>VideoQuestionAnswering</code> capability interface
      defined in <code>ai-engine/</code>. Once a secure backend LLM provider is configured, you
      will be able to ask questions grounded in timestamped transcript context.<br/><br/>
      No fake AI answers are generated while unconfigured.
    </div>
  `;
}
