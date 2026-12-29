import { SUPPORTED_VIDEO_PLATFORMS } from '../constants/index.js';

export interface SupportedPlatformInfo {
  id: string;
  label: string;
  permissionPattern: string;
}

export type UrlValidationResult =
  | {
      valid: true;
      normalizedUrl: string;
      hostname: string;
      platform: SupportedPlatformInfo | null;
      videoId: string | null;
      warning?: string;
    }
  | {
      valid: false;
      errorCode: 'EMPTY' | 'INVALID_FORMAT' | 'UNSUPPORTED_PROTOCOL' | 'MISSING_HOST' | 'SELF_REFERENCE';
      errorMessage: string;
    };

function extractYouTubeVideoId(url: URL): string | null {
  const host = url.hostname.toLowerCase();
  if (host === 'youtu.be') {
    const seg = url.pathname.split('/').filter(Boolean)[0];
    return seg && /^[A-Za-z0-9_-]{6,}$/.test(seg) ? seg : null;
  }
  if (host.endsWith('youtube.com')) {
    const v = url.searchParams.get('v');
    if (v && /^[A-Za-z0-9_-]{6,}$/.test(v)) return v;
    const match = url.pathname.match(/^\/(?:shorts|live|embed)\/([A-Za-z0-9_-]{6,})/);
    if (match?.[1]) return match[1];
  }
  return null;
}

export function detectPlatform(url: URL): SupportedPlatformInfo | null {
  const host = url.hostname.toLowerCase();
  for (const platform of SUPPORTED_VIDEO_PLATFORMS) {
    if (platform.hostPatterns.some((pattern) => host === pattern || host.endsWith(`.${pattern}`))) {
      return {
        id: platform.id,
        label: platform.label,
        permissionPattern: platform.permissionPattern,
      };
    }
  }
  return null;
}

export function validateVideoUrl(rawInput: string): UrlValidationResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      valid: false,
      errorCode: 'EMPTY',
      errorMessage: 'Paste a video webpage URL to get started.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    // Allow users who omit https:// (e.g. "www.youtube.com/watch?v=...") only if it looks like a hostname
    if (!/\s/.test(trimmed) && /^[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/i.test(trimmed)) {
      try {
        parsed = new URL(`https://${trimmed}`);
      } catch {
        return {
          valid: false,
          errorCode: 'INVALID_FORMAT',
          errorMessage: 'Enter a valid URL starting with https:// (for example, https://www.youtube.com/watch?v=...).',
        };
      }
    } else {
      return {
        valid: false,
        errorCode: 'INVALID_FORMAT',
        errorMessage: 'Enter a valid URL starting with https:// (for example, https://www.youtube.com/watch?v=...).',
      };
    }
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      errorCode: 'UNSUPPORTED_PROTOCOL',
      errorMessage: 'Only http:// and https:// video webpage URLs are supported.',
    };
  }

  if (!parsed.hostname || !parsed.hostname.includes('.')) {
    return {
      valid: false,
      errorCode: 'MISSING_HOST',
      errorMessage: 'The URL must include a valid website domain (for example, youtube.com).',
    };
  }

  // Guard against launching the VI website itself in a loop
  if (
    parsed.hostname.toLowerCase() === 'leojung7.github.io' &&
    parsed.pathname.toLowerCase().startsWith('/vi')
  ) {
    return {
      valid: false,
      errorCode: 'SELF_REFERENCE',
      errorMessage: 'Paste the original video website URL, not the VI homepage URL.',
    };
  }

  const platform = detectPlatform(parsed);
  const videoId = platform?.id === 'youtube' ? extractYouTubeVideoId(parsed) : null;

  return {
    valid: true,
    normalizedUrl: parsed.toString(),
    hostname: parsed.hostname.toLowerCase(),
    platform,
    videoId,
    warning: platform
      ? undefined
      : 'This site is not in the default optional-permissions list yet. You can still open it and activate VI via the extension icon.',
  };
}
