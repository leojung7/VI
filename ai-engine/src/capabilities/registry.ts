import type { CapabilityDescriptor } from '../types/capabilities.js';

/**
 * Authoritative registry of VI capabilities and their current honest status.
 * Never advertise unconfigured AI features as operational.
 */
export const VI_CAPABILITY_REGISTRY: ReadonlyArray<CapabilityDescriptor> = [
  {
    id: 'live-translation',
    name: 'Live Translation (KO / JA → EN)',
    description:
      'Unified real-time Korean (ko-KR) and Japanese (ja-JP) to English subtitle pipeline via Google Cloud Speech-to-Text streaming + DeepL API v2 on the VI backend. Requires server-side credentials before live use.',
    availability: 'unavailable',
    requiresBackend: true,
    providerDependencies: ['StreamingAsrProvider (Google STT)', 'TranslationProvider (DeepL v2)'],
  },
  {
    id: 'original-transcripts',
    name: 'Original-Language Transcripts',
    description:
      'Timestamped Korean and Japanese transcripts with stable segment IDs, interim-to-finalized reconciliation, and duplicate prevention.',
    availability: 'foundation_ready',
    requiresBackend: false,
    providerDependencies: ['TranscriptService', 'MultilingualTranslationPipeline'],
  },
  {
    id: 'ask-vi',
    name: 'Ask VI AI',
    description:
      'Ask questions about the current video, grounded in timestamped transcript segments and recent context.',
    availability: 'planned',
    requiresBackend: true,
    providerDependencies: ['VideoQuestionAnswering', 'VideoContextService'],
  },
  {
    id: 'vocabulary-grammar',
    name: 'Vocabulary & Grammar',
    description:
      'Inspect unfamiliar Korean and Japanese expressions, readings, nuance, and sentence grammar breakdowns.',
    availability: 'planned',
    requiresBackend: true,
    providerDependencies: ['VocabularyExplanation', 'GrammarExplanation'],
  },
  {
    id: 'video-summaries',
    name: 'Video Summaries & Chapters',
    description:
      'Generate concise recaps, key takeaways, and automatic chapter boundaries across long videos.',
    availability: 'planned',
    requiresBackend: true,
    providerDependencies: ['VideoSummarization', 'ChapterDetection'],
  },
  {
    id: 'notes-learning',
    name: 'Notes & Learning',
    description:
      'Capture timestamped personal notes and turn transcripts into study guides or flashcards.',
    availability: 'foundation_ready',
    requiresBackend: false,
    providerDependencies: ['VideoContextService', 'NoteGeneration'],
  },
  {
    id: 'video-intelligence',
    name: 'Video Intelligence Search',
    description:
      'Semantic search across transcripts, translations, saved vocabulary, and notes.',
    availability: 'planned',
    requiresBackend: true,
    providerDependencies: ['VideoSearch', 'VideoContextService'],
  },
];
