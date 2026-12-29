export function renderLearnTab(): string {
  return `
    <div class="vi-empty">
      <strong style="color:#f1f5f9;">Learn (Vocabulary &amp; Grammar) — Planned Capability</strong><br/><br/>
      Reserved for <code>VocabularyExplanation</code> and <code>GrammarExplanation</code>
      interfaces in <code>ai-engine/</code>. Saved vocabulary items are already modeled in
      <code>VideoContext</code> so future explanations plug in without rebuilding this UI.
    </div>
  `;
}
