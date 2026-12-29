import { useCallback, useEffect, useState } from 'react';
import {
  detectExtension,
  type ExtensionStatusSnapshot,
} from '../services/extension-bridge';

const INITIAL_STATUS: ExtensionStatusSnapshot = {
  state: 'checking',
  extensionVersion: null,
  liveAiConfigured: false,
  detail: 'Checking extension availability...',
};

export function useExtensionStatus() {
  const [status, setStatus] = useState<ExtensionStatusSnapshot>(INITIAL_STATUS);

  const recheck = useCallback(async () => {
    setStatus(INITIAL_STATUS);
    const result = await detectExtension();
    setStatus(result);
  }, []);

  useEffect(() => {
    void recheck();
  }, [recheck]);

  return { status, recheck };
}
