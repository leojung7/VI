import type { CapabilityDescriptor } from '../types/capabilities.js';

/**
 * Authoritative registry of VI capabilities and their current honest status.
 * Never advertise unimplemented AI features as operational.
 */
export const VI_CAPABILITY_REGISTRY: ReadonlyArray<CapabilityDescriptor> = [
  {
    id: 'live-translation',
    name: 'Live Translation',
    description:
      'Japanese-to-English subtitle translation with recent dialogue context, terminology glossaries, and character-name consistency.',
    availability: 'mock_only',
    requiresBackend: true,
    providerDependencies: ['SpeechRecognitionProvider', 'TranslationProvider'],
  },
  {
    id: 'original-transcripts',
    name: 'Original-Language Transcripts',
    description:
      'Timestamped source-language transcripts with stable segment IDs and partial-to-finalized reconciliation.',
    availability: 'foundation_ready',
    requiresBackend: false,
    providerDependencies: ['SpeechRecognitionProvider', 'TranscriptService'],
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
      'Tap unfamiliar Japanese expressions to inspect readings, nuance, and sentence grammar breakdowns.',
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
