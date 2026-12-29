import { useCallback, useState } from 'react';
import { validateVideoUrl, type UrlValidationResult } from '@vi/shared';
import {
  requestExtensionLaunch,
  type ExtensionStatusSnapshot,
} from '../services/extension-bridge';

export interface LaunchFeedback {
  kind: 'info' | 'warning' | 'success';
  message: string;
  launchedUrl: string;
}

export function useVideoLauncher(extensionStatus: ExtensionStatusSnapshot) {
  const [urlInput, setUrlInput] = useState('');
  const [validation, setValidation] = useState<UrlValidationResult | null>(null);
  const [isLaunching, setIsLaunching] = useState(false);
  const [feedback, setFeedback] = useState<LaunchFeedback | null>(null);

  const handleChange = useCallback((value: string) => {
    setUrlInput(value);
    setFeedback(null);
    if (value.trim() === '') {
      setValidation(null);
      return;
    }
    setValidation(validateVideoUrl(value));
  }, []);

  const launch = useCallback(
    async (explicitUrl?: string) => {
      const target = explicitUrl ?? urlInput;
      const result = validateVideoUrl(target);
      setValidation(result);
      setFeedback(null);

      if (!result.valid) {
        return false;
      }

      setIsLaunching(true);
      try {
        // Attempt authorized extension launch ONLY when actually detected
        if (extensionStatus.state === 'installed') {
          const response = await requestExtensionLaunch({ url: result.normalizedUrl });
          if (response && response.ok && response.type === 'vi:external:launch-accepted') {
            setFeedback({
              kind: 'success',
              message:
                'Opened via your VI extension. Click the VI icon in Chrome on the video tab to activate audio capture.',
              launchedUrl: result.normalizedUrl,
            });
            return true;
          }
        }

        // Standard graceful fallback: open original video webpage safely in a new tab
        const opened = window.open(result.normalizedUrl, '_blank', 'noopener,noreferrer');
        if (!opened) {
          setFeedback({
            kind: 'warning',
            message:
              'Your browser blocked the new tab popup. Use the direct link below to open the original video.',
            launchedUrl: result.normalizedUrl,
          });
          return false;
        }

        setFeedback({
          kind: 'info',
          message:
            extensionStatus.state === 'installed'
              ? 'Opened the video in a new tab. Activate VI from your Chrome toolbar on that tab.'
              : 'Opened the original video in a new tab. Activate the VI Chrome extension once installed to show the floating window.',
          launchedUrl: result.normalizedUrl,
        });
        return true;
      } finally {
        setIsLaunching(false);
      }
    },
    [extensionStatus.state, urlInput],
  );

  return {
    urlInput,
    validation,
    isLaunching,
    feedback,
    handleChange,
    launch,
    setSampleUrl: (sample: string) => {
      setUrlInput(sample);
      setFeedback(null);
      setValidation(validateVideoUrl(sample));
    },
  };
}
