export const PRODUCT = {
  shortName: 'VI',
  fullName: 'Video Intelligence',
  legacyName: 'youVIit',
  tagline: 'Your AI companion for every video.',
  secondaryTagline: 'Watch. Understand. Learn.',
  repositoryUrl: 'https://github.com/leojung7/VI',
  githubPagesUrl: 'https://leojung7.github.io/VI/',
  githubPagesBasePath: '/VI/',
  version: '0.1.0',
} as const;

export const ALLOWED_WEBSITE_ORIGINS = [
  'https://leojung7.github.io',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:4173',
  'http://127.0.0.1:4173',
] as const;

export const STORAGE_KEYS = {
  preferences: 'vi.preferences.v1',
  sessionMeta: 'vi.session.meta.v1',
  savedVocabulary: 'vi.vocabulary.v1',
  userNotes: 'vi.notes.v1',
} as const;

export const SUPPORTED_VIDEO_PLATFORMS = [
  {
    id: 'youtube',
    label: 'YouTube',
    hostPatterns: ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'],
    permissionPattern: 'https://*.youtube.com/*',
  },
  {
    id: 'vimeo',
    label: 'Vimeo',
    hostPatterns: ['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'],
    permissionPattern: 'https://*.vimeo.com/*',
  },
  {
    id: 'twitch',
    label: 'Twitch',
    hostPatterns: ['twitch.tv', 'www.twitch.tv', 'm.twitch.tv'],
    permissionPattern: 'https://*.twitch.tv/*',
  },
  {
    id: 'niconico',
    label: 'Niconico',
    hostPatterns: ['nicovideo.jp', 'www.nicovideo.jp', 'sp.nicovideo.jp'],
    permissionPattern: 'https://*.nicovideo.jp/*',
  },
  {
    id: 'bilibili',
    label: 'Bilibili',
    hostPatterns: ['bilibili.com', 'www.bilibili.com', 'm.bilibili.com'],
    permissionPattern: 'https://*.bilibili.com/*',
  },
] as const;

export const DEFAULT_SOURCE_LANGUAGE = 'ko-KR';
export const DEFAULT_TARGET_LANGUAGE = 'en';
export const MAX_RECENT_DIALOGUE_SEGMENTS = 12;
export const EXTENSION_PING_TIMEOUT_MS = 1200;
export const STORAGE_KEY_BACKEND_TOKEN = 'vi.backend.token.v1';
