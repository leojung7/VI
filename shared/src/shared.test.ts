import { describe, expect, it } from 'vitest';
import {
  ALLOWED_WEBSITE_ORIGINS,
  PROTOCOL_VERSION,
  STREAM_PROTOCOL_VERSION,
  clampPreferences,
  isAllowedWebsiteOrigin,
  isClientStreamMessage,
  isExtensionMessage,
  isValidBackendUrl,
  isWebsiteToExtensionMessage,
  normalizeSourceLanguage,
  toDeepLSourceLang,
  toDeepLTargetLang,
  validateVideoUrl,
} from './index.js';

describe('validateVideoUrl', () => {
  it('rejects empty input', () => {
    const res = validateVideoUrl('   ');
    expect(res.valid).toBe(false);
    if (!res.valid) expect(res.errorCode).toBe('EMPTY');
  });

  it('rejects unsupported protocols', () => {
    const res = validateVideoUrl('javascript:alert(1)');
    expect(res.valid).toBe(false);
    if (!res.valid) expect(res.errorCode).toBe('UNSUPPORTED_PROTOCOL');
  });

  it('rejects malformed URLs', () => {
    const res = validateVideoUrl('not a valid url');
    expect(res.valid).toBe(false);
    if (!res.valid) expect(res.errorCode).toBe('INVALID_FORMAT');
  });

  it('rejects self-referencing VI website URLs', () => {
    const res = validateVideoUrl('https://leojung7.github.io/VI/');
    expect(res.valid).toBe(false);
    if (!res.valid) expect(res.errorCode).toBe('SELF_REFERENCE');
  });

  it('validates YouTube watch URLs and extracts video ID', () => {
    const res = validateVideoUrl('https://www.youtube.com/watch?v=aqz-KE-bpKQ');
    expect(res.valid).toBe(true);
    if (res.valid) {
      expect(res.platform?.id).toBe('youtube');
      expect(res.videoId).toBe('aqz-KE-bpKQ');
      expect(res.warning).toBeUndefined();
    }
  });

  it('validates youtu.be short URLs and normalizes missing https scheme', () => {
    const res = validateVideoUrl('youtu.be/dQw4w9WgXcQ');
    expect(res.valid).toBe(true);
    if (res.valid) {
      expect(res.normalizedUrl).toBe('https://youtu.be/dQw4w9WgXcQ');
      expect(res.videoId).toBe('dQw4w9WgXcQ');
    }
  });

  it('warns gracefully for valid unknown video websites', () => {
    const res = validateVideoUrl('https://example.org/watch/123');
    expect(res.valid).toBe(true);
    if (res.valid) {
      expect(res.platform).toBeNull();
      expect(res.warning).toBeTruthy();
    }
  });
});

describe('messaging protocol guards', () => {
  it('accepts valid website-to-extension ping and launch messages', () => {
    expect(isWebsiteToExtensionMessage({ type: 'vi:external:ping', protocolVersion: PROTOCOL_VERSION })).toBe(true);
    expect(
      isWebsiteToExtensionMessage({
        type: 'vi:external:launch-video',
        protocolVersion: PROTOCOL_VERSION,
        url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
      }),
    ).toBe(true);
  });

  it('rejects wrong protocol version or malformed messages', () => {
    expect(isWebsiteToExtensionMessage({ type: 'vi:external:ping', protocolVersion: 999 })).toBe(false);
    expect(isWebsiteToExtensionMessage({ type: 'vi:external:launch-video', protocolVersion: PROTOCOL_VERSION })).toBe(false);
    expect(isExtensionMessage({ type: 'vi:external:ping' })).toBe(false);
    expect(isExtensionMessage({ type: 'vi:ping' })).toBe(true);
  });

  it('validates allowed website origins strictly', () => {
    expect(isAllowedWebsiteOrigin('https://leojung7.github.io', ALLOWED_WEBSITE_ORIGINS)).toBe(true);
    expect(isAllowedWebsiteOrigin('https://evil.example.com', ALLOWED_WEBSITE_ORIGINS)).toBe(false);
    expect(isAllowedWebsiteOrigin(undefined, ALLOWED_WEBSITE_ORIGINS)).toBe(false);
  });
});

describe('clampPreferences', () => {
  it('clamps font size, opacity, and dimensions within safe ranges', () => {
    const prefs = clampPreferences({
      fontSizePx: 999,
      backgroundOpacity: 0.1,
      position: { right: -50, bottom: -10 },
      expandedSize: { width: 100, height: 9999 },
    });
    expect(prefs.fontSizePx).toBe(24);
    expect(prefs.backgroundOpacity).toBe(0.45);
    expect(prefs.position).toEqual({ right: 8, bottom: 8 });
    expect(prefs.expandedSize).toEqual({ width: 320, height: 720 });
  });
});

describe('multilingual language contracts & stream protocol', () => {
  it('normalizes legacy and BCP-47 source language codes', () => {
    expect(normalizeSourceLanguage('ko')).toBe('ko-KR');
    expect(normalizeSourceLanguage('ko-KR')).toBe('ko-KR');
    expect(normalizeSourceLanguage('ja')).toBe('ja-JP');
    expect(normalizeSourceLanguage('ja-JP')).toBe('ja-JP');
    expect(normalizeSourceLanguage('auto')).toBe('auto');
    expect(toDeepLSourceLang('ko-KR')).toBe('KO');
    expect(toDeepLSourceLang('ja-JP')).toBe('JA');
    expect(toDeepLTargetLang('en')).toBe('EN-US');
  });

  it('validates backend WebSocket URLs strictly', () => {
    expect(isValidBackendUrl('ws://localhost:8787')).toBe(true);
    expect(isValidBackendUrl('wss://api.example.com')).toBe(true);
    expect(isValidBackendUrl('http://localhost:8787')).toBe(false);
    expect(isValidBackendUrl('javascript:alert(1)')).toBe(false);
  });

  it('validates ClientStreamMessage payloads', () => {
    expect(
      isClientStreamMessage({
        type: 'session:start',
        protocolVersion: STREAM_PROTOCOL_VERSION,
        sessionId: 's1',
        sourceLanguage: 'ko-KR',
        targetLanguage: 'en',
        sampleRateHz: 16000,
        channels: 1,
        encoding: 'LINEAR16',
      }),
    ).toBe(true);

    expect(
      isClientStreamMessage({
        type: 'session:start',
        protocolVersion: 99,
        sessionId: 's1',
        sourceLanguage: 'ko-KR',
        targetLanguage: 'en',
        sampleRateHz: 16000,
        channels: 1,
        encoding: 'LINEAR16',
      }),
    ).toBe(false);

    expect(
      isClientStreamMessage({
        type: 'audio:chunk',
        sessionId: 's1',
        sequence: 0,
        data: 'AAAA',
        durationMs: 250,
      }),
    ).toBe(true);
  });
});
