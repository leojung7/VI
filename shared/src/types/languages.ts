export const SUPPORTED_SOURCE_LANGUAGES = [
  { code: 'auto', label: 'Auto Detect', shortLabel: 'Auto', isAuto: true },
  { code: 'ko-KR', label: 'Korean', shortLabel: 'KO', isAuto: false },
  { code: 'ja-JP', label: 'Japanese', shortLabel: 'JA', isAuto: false },
] as const;

export const SUPPORTED_TARGET_LANGUAGES = [
  { code: 'en', label: 'English', shortLabel: 'EN' },
] as const;

export type SourceLanguageCode = (typeof SUPPORTED_SOURCE_LANGUAGES)[number]['code'];
export type ConcreteSourceLanguageCode = Exclude<SourceLanguageCode, 'auto'>;
export type TargetLanguageCode = (typeof SUPPORTED_TARGET_LANGUAGES)[number]['code'];

export function isSourceLanguageCode(value: unknown): value is SourceLanguageCode {
  return value === 'auto' || value === 'ko-KR' || value === 'ja-JP';
}

export function isConcreteSourceLanguageCode(value: unknown): value is ConcreteSourceLanguageCode {
  return value === 'ko-KR' || value === 'ja-JP';
}

export function isTargetLanguageCode(value: unknown): value is TargetLanguageCode {
  return value === 'en';
}

/**
 * Normalizes legacy short language codes ('ko', 'ja') to explicit BCP-47 tags.
 */
export function normalizeSourceLanguage(value: string | undefined | null): SourceLanguageCode {
  if (!value) return 'ko-KR';
  const trimmed = value.trim();
  if (trimmed === 'auto') return 'auto';
  if (trimmed === 'ko' || trimmed === 'ko-KR' || trimmed.toLowerCase().startsWith('ko-')) {
    return 'ko-KR';
  }
  if (trimmed === 'ja' || trimmed === 'ja-JP' || trimmed.toLowerCase().startsWith('ja-')) {
    return 'ja-JP';
  }
  return 'ko-KR';
}

export function getSourceLanguageLabel(code: SourceLanguageCode): string {
  return SUPPORTED_SOURCE_LANGUAGES.find((l) => l.code === code)?.label ?? code;
}

export function getTargetLanguageLabel(code: TargetLanguageCode): string {
  return SUPPORTED_TARGET_LANGUAGES.find((l) => l.code === code)?.label ?? code;
}

/**
 * Maps explicit BCP-47 source codes to DeepL source_lang identifiers.
 */
export function toDeepLSourceLang(code: ConcreteSourceLanguageCode): 'KO' | 'JA' {
  return code === 'ko-KR' ? 'KO' : 'JA';
}

export function toDeepLTargetLang(code: TargetLanguageCode): 'EN-US' {
  return code === 'en' ? 'EN-US' : 'EN-US';
}
