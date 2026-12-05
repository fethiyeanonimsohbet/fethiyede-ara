import { Capacitor } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';

export const ADMOB_APP_ID = 'ca-app-pub-6360706609012141~9305838788';
export const ADMOB_BANNER_AD_UNIT_ID = 'ca-app-pub-6360706609012141/1349338049';

const BANNER_CSS_VAR = '--admob-banner-height';

export function isNativeAndroidAdMobSupported(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export function setBannerHeightCssVar(heightDp: number): void {
  if (typeof document === 'undefined') return;
  const normalized = Number.isFinite(heightDp) && heightDp > 0 ? Math.round(heightDp) : 0;
  if (normalized > 0) {
    document.documentElement.style.setProperty(BANNER_CSS_VAR, `${normalized}px`);
  } else {
    document.documentElement.style.removeProperty(BANNER_CSS_VAR);
  }
}

function measureSafeAreaBottomPx(): number {
  if (typeof document === 'undefined' || !document.body) return 0;
  try {
    const probe = document.createElement('div');
    probe.style.position = 'fixed';
    probe.style.bottom = '0';
    probe.style.left = '0';
    probe.style.width = '0';
    probe.style.height = 'env(safe-area-inset-bottom, 0px)';
    probe.style.visibility = 'hidden';
    probe.style.pointerEvents = 'none';
    document.body.appendChild(probe);
    const height = probe.getBoundingClientRect().height;
    document.body.removeChild(probe);
    return Number.isFinite(height) ? Math.max(0, height) : 0;
  } catch {
    return 0;
  }
}

/**
 * Calculates the margin (in dp / CSS px) needed above Android's bottom safe-area
 * so the native AdMob Banner sits directly above BottomNav without covering any
 * navigation icon or the protruding center "İlan Ver" button.
 */
export function measureBottomNavClearanceDp(): number {
  if (typeof document === 'undefined') return 0;
  const navEl = document.querySelector<HTMLElement>('[data-bottom-nav="true"]');
  if (!navEl) return 0;

  const navRect = navEl.getBoundingClientRect();
  if (navRect.height <= 0) return 0;

  let highestVisualTop = navRect.top;
  const descendants = navEl.querySelectorAll<HTMLElement>('button, span');
  for (const el of descendants) {
    const rect = el.getBoundingClientRect();
    if (rect.height > 0 && rect.top < highestVisualTop) {
      highestVisualTop = rect.top;
    }
  }

  const visualHeightFromBottom = Math.max(0, navRect.bottom - highestVisualTop);
  const safeBottom = measureSafeAreaBottomPx();
  const clearanceAboveSafeArea = Math.max(0, visualHeightFromBottom - safeBottom);

  // Add 4dp breathing space so the banner never touches the top edge of BottomNav or the "+" CTA.
  return Math.ceil(clearanceAboveSafeArea + 4);
}

type AdMobPluginType = typeof import('@capacitor-community/admob')['AdMob'];

let admobModulePromise: Promise<typeof import('@capacitor-community/admob')> | null = null;
let initialized = false;
let listenersAttached = false;
let bannerShown = false;
let lastMarginDp: number | null = null;
let currentHeightDp = 0;
let heightSubscriber: ((height: number) => void) | null = null;
let listenerHandles: PluginListenerHandle[] = [];
let operationQueue: Promise<void> = Promise.resolve();

function updateHeight(nextHeight: number): void {
  const normalized = Number.isFinite(nextHeight) && nextHeight > 0 ? Math.round(nextHeight) : 0;
  currentHeightDp = normalized;
  setBannerHeightCssVar(normalized);
  heightSubscriber?.(normalized);
}

async function getAdMobModule(): Promise<typeof import('@capacitor-community/admob') | null> {
  if (!isNativeAndroidAdMobSupported()) return null;
  if (!admobModulePromise) {
    admobModulePromise = import('@capacitor-community/admob');
  }
  return admobModulePromise;
}

async function ensureInitialized(
  AdMob: AdMobPluginType,
  events: typeof import('@capacitor-community/admob')['BannerAdPluginEvents']
): Promise<boolean> {
  if (!listenersAttached) {
    listenersAttached = true;
    try {
      const sizeHandle = await AdMob.addListener(events.SizeChanged, (size) => {
        if (!bannerShown) {
          updateHeight(0);
          return;
        }
        updateHeight(size?.height ?? 0);
      });
      const loadedHandle = await AdMob.addListener(events.Loaded, () => {
        // Ad loaded successfully; SizeChanged handles layout reservation.
      });
      const failedHandle = await AdMob.addListener(events.FailedToLoad, (err) => {
        console.warn('AdMob banner failed to load:', err);
        bannerShown = false;
        lastMarginDp = null;
        updateHeight(0);
      });
      listenerHandles.push(sizeHandle, loadedHandle, failedHandle);
    } catch (err) {
      console.warn('AdMob banner listener setup error:', err);
      listenersAttached = false;
    }
  }

  if (initialized) return true;

  try {
    await AdMob.initialize({
      initializeForTesting: false,
    });
    initialized = true;
    return true;
  } catch (err) {
    console.warn('AdMob initialization error:', err);
    return false;
  }
}

export function subscribeBannerHeight(listener: (height: number) => void): () => void {
  heightSubscriber = listener;
  listener(currentHeightDp);
  return () => {
    if (heightSubscriber === listener) {
      heightSubscriber = null;
    }
  };
}

export function syncNativeAndroidBanner(options: {
  visible: boolean;
  marginDp: number;
}): Promise<void> {
  if (!isNativeAndroidAdMobSupported()) {
    updateHeight(0);
    return Promise.resolve();
  }

  const targetMarginDp = Math.max(0, Math.round(options.marginDp));

  operationQueue = operationQueue
    .then(async () => {
      const mod = await getAdMobModule();
      if (!mod) return;

      const { AdMob, BannerAdPluginEvents, BannerAdPosition, BannerAdSize } = mod;

      if (!options.visible) {
        if (bannerShown) {
          try {
            await AdMob.hideBanner();
          } catch (err) {
            console.warn('AdMob hideBanner warning:', err);
          }
          bannerShown = false;
        }
        updateHeight(0);
        return;
      }

      const ready = await ensureInitialized(AdMob, BannerAdPluginEvents);
      if (!ready) {
        updateHeight(0);
        return;
      }

      if (bannerShown && lastMarginDp === targetMarginDp) {
        return;
      }

      try {
        await AdMob.showBanner({
          adId: ADMOB_BANNER_AD_UNIT_ID,
          adSize: BannerAdSize.ADAPTIVE_BANNER,
          position: BannerAdPosition.BOTTOM_CENTER,
          margin: targetMarginDp,
          isTesting: false,
        });
        bannerShown = true;
        lastMarginDp = targetMarginDp;
      } catch (err) {
        console.warn('AdMob showBanner error:', err);
        bannerShown = false;
        lastMarginDp = null;
        updateHeight(0);
      }
    })
    .catch((err) => {
      console.warn('AdMob banner queue error:', err);
      updateHeight(0);
    });

  return operationQueue;
}

export async function cleanupNativeAndroidBanner(): Promise<void> {
  if (!isNativeAndroidAdMobSupported()) {
    updateHeight(0);
    return;
  }

  try {
    const mod = await getAdMobModule();
    if (mod && bannerShown) {
      await mod.AdMob.removeBanner().catch(() => undefined);
    }
    for (const handle of listenerHandles) {
      await handle.remove().catch(() => undefined);
    }
  } finally {
    listenerHandles = [];
    listenersAttached = false;
    bannerShown = false;
    lastMarginDp = null;
    updateHeight(0);
  }
}
