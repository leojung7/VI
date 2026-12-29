export interface AppConfig {
  /** Configurable Chrome Web Store listing URL; empty while unpublished. */
  chromeWebStoreUrl: string;
  /** Explicit Chrome extension ID for external messaging; empty until configured. */
  extensionId: string;
  /** Whether the Chrome Web Store URL is configured and points to a real listing. */
  isStorePublished: boolean;
  /** Whether website-to-extension messaging is configured. */
  isExtensionBridgeConfigured: boolean;
}

const rawStoreUrl = (import.meta.env.VITE_CHROME_WEB_STORE_URL ?? '').trim();
const rawExtensionId = (import.meta.env.VITE_EXTENSION_ID ?? '').trim();

export const appConfig: AppConfig = {
  chromeWebStoreUrl: rawStoreUrl,
  extensionId: rawExtensionId,
  isStorePublished: /^https:\/\/chromewebstore\.google\.com\//.test(rawStoreUrl),
  isExtensionBridgeConfigured: /^[a-p]{32}$/.test(rawExtensionId),
};
