import {
  SUPPORTED_VIDEO_PLATFORMS,
  detectPlatform,
  type CaptureSessionInfo,
  type ExtensionMessage,
} from '@vi/shared';
import { sendRuntimeMessage } from '../messaging';

const badgeEl = document.getElementById('capture-badge') as HTMLElement;
const tabHostEl = document.getElementById('tab-host') as HTMLElement;
const permissionStateEl = document.getElementById('permission-state') as HTMLElement;
const errorBoxEl = document.getElementById('error-box') as HTMLElement;
const toggleWindowBtn = document.getElementById('toggle-window-btn') as HTMLButtonElement;
const startBtn = document.getElementById('start-btn') as HTMLButtonElement;
const pauseBtn = document.getElementById('pause-btn') as HTMLButtonElement;
const stopBtn = document.getElementById('stop-btn') as HTMLButtonElement;
const grantSiteBtn = document.getElementById('grant-site-btn') as HTMLButtonElement;
const versionEl = document.getElementById('ext-version') as HTMLElement;

let currentTabId: number | undefined;
let currentSessionState: CaptureSessionInfo['state'] = 'idle';
let pendingPermissionPattern: string | null = null;

function showError(message: string | null): void {
  if (!message) {
    errorBoxEl.hidden = true;
    errorBoxEl.textContent = '';
    return;
  }
  errorBoxEl.hidden = false;
  errorBoxEl.textContent = message;
}

function renderSession(session: CaptureSessionInfo): void {
  currentSessionState = session.state;
  const labelMap: Record<CaptureSessionInfo['state'], string> = {
    idle: 'Idle',
    requesting: 'Starting…',
    active: session.isMockMode ? 'Mock Active' : 'Capturing',
    paused: 'Paused',
    stopping: 'Stopping…',
    error: 'Error',
  };
  badgeEl.textContent = labelMap[session.state];
  badgeEl.className = `badge ${session.state}`;

  startBtn.disabled = session.state === 'requesting' || session.state === 'stopping';
  if (session.state === 'active') {
    startBtn.textContent = 'Capturing';
    startBtn.disabled = true;
    pauseBtn.disabled = false;
    pauseBtn.textContent = 'Pause';
    stopBtn.disabled = false;
  } else if (session.state === 'paused') {
    startBtn.textContent = 'Resume';
    startBtn.disabled = false;
    pauseBtn.disabled = true;
    pauseBtn.textContent = 'Paused';
    stopBtn.disabled = false;
  } else {
    startBtn.textContent = 'Start Audio';
    pauseBtn.disabled = true;
    pauseBtn.textContent = 'Pause';
    stopBtn.disabled = true;
  }

  if (session.error) {
    showError(session.error.message);
  }
}

async function init(): Promise<void> {
  versionEl.textContent = `v${chrome.runtime.getManifest().version}`;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  currentTabId = tab?.id;

  if (tab?.url) {
    try {
      const parsed = new URL(tab.url);
      tabHostEl.textContent = parsed.hostname || parsed.protocol;
      const platform = detectPlatform(parsed);
      if (platform) {
        const hasPerm = await chrome.permissions.contains({
          origins: [platform.permissionPattern],
        });
        permissionStateEl.textContent = hasPerm ? `Granted (${platform.label})` : 'Active tab only';
        if (!hasPerm) {
          pendingPermissionPattern = platform.permissionPattern;
          grantSiteBtn.textContent = `Allow Persistent Access on ${platform.label}`;
          grantSiteBtn.hidden = false;
        }
      } else {
        permissionStateEl.textContent = 'Active tab only';
      }
    } catch {
      tabHostEl.textContent = 'Unavailable';
    }
  } else {
    tabHostEl.textContent = 'No active tab';
  }

  const statusRes = await sendRuntimeMessage<{
    session: CaptureSessionInfo;
    otherTabActive?: boolean;
  }>({
    type: 'vi:get-status',
    tabId: currentTabId,
  });
  if (statusRes.ok && statusRes.data?.session) {
    renderSession(statusRes.data.session);
    if (statusRes.data.otherTabActive) {
      showError('Another browser tab currently has an active VI session. Stop it before starting capture on this tab.');
    }
  }

  // Ensure constants reference is retained in bundle audit
  void SUPPORTED_VIDEO_PLATFORMS;
}

toggleWindowBtn.addEventListener('click', async () => {
  showError(null);
  const res = await sendRuntimeMessage({
    type: 'vi:toggle-floating-window',
    tabId: currentTabId,
  });
  if (!res.ok) {
    showError(res.error);
  }
});

startBtn.addEventListener('click', async () => {
  showError(null);
  const action = currentSessionState === 'paused' ? 'resume' : 'start';
  const res = await sendRuntimeMessage<CaptureSessionInfo>({
    type: 'vi:capture-control',
    action,
    tabId: currentTabId,
  });
  if (res.data) {
    renderSession(res.data);
  }
  if (!res.ok) {
    showError(res.error);
  }
});

pauseBtn.addEventListener('click', async () => {
  showError(null);
  const res = await sendRuntimeMessage<CaptureSessionInfo>({
    type: 'vi:capture-control',
    action: 'pause',
    tabId: currentTabId,
  });
  if (res.data) renderSession(res.data);
});

stopBtn.addEventListener('click', async () => {
  showError(null);
  const res = await sendRuntimeMessage<CaptureSessionInfo>({
    type: 'vi:capture-control',
    action: 'stop',
    tabId: currentTabId,
  });
  if (res.data) renderSession(res.data);
});

grantSiteBtn.addEventListener('click', async () => {
  if (!pendingPermissionPattern) return;
  try {
    const granted = await chrome.permissions.request({
      origins: [pendingPermissionPattern],
    });
    if (granted) {
      grantSiteBtn.hidden = true;
      permissionStateEl.textContent = 'Persistent access granted';
    }
  } catch (err) {
    showError(err instanceof Error ? err.message : 'Permission request failed.');
  }
});

chrome.runtime.onMessage.addListener((msg: ExtensionMessage) => {
  if (msg?.type === 'vi:capture-state-updated') {
    const incomingTabId = msg.session.tabId;
    if (currentTabId !== undefined && incomingTabId !== null && incomingTabId !== currentTabId) {
      return;
    }
    renderSession(msg.session);
  }
});

void init();
