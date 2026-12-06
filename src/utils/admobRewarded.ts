import { Capacitor } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import type { AdMobRewardItem } from '@capacitor-community/admob';

export const ADMOB_REWARDED_AD_UNIT_ID = 'ca-app-pub-6360706609012141/7234636846';

const PREPARE_TIMEOUT_MS = 20000;

export type RewardedAdFlowResult =
  | { outcome: 'rewarded'; reward: AdMobRewardItem }
  | { outcome: 'cancelled' }
  | { outcome: 'busy' }
  | { outcome: 'error'; message: string };

export function isNativeAndroidRewardedSupported(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

let admobModulePromise: Promise<typeof import('@capacitor-community/admob')> | null = null;
let initializePromise: Promise<boolean> | null = null;
let preparedAdReady = false;
let activePreparePromise: Promise<boolean> | null = null;
let flowInProgress = false;

async function getAdMobModule(): Promise<typeof import('@capacitor-community/admob') | null> {
  if (!isNativeAndroidRewardedSupported()) return null;
  if (!admobModulePromise) {
    admobModulePromise = import('@capacitor-community/admob');
  }
  return admobModulePromise;
}

async function ensureRewardedInitialized(
  AdMob: typeof import('@capacitor-community/admob')['AdMob']
): Promise<boolean> {
  if (initializePromise) {
    return initializePromise;
  }
  initializePromise = AdMob.initialize({
    initializeForTesting: false,
  })
    .then(() => true)
    .catch((err) => {
      console.warn('AdMob rewarded initialize error:', err);
      initializePromise = null;
      return false;
    });
  return initializePromise;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(`admob_timeout:${label}`));
    }, timeoutMs);

    promise.then(
      (val) => {
        window.clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

async function prepareRewardedAdInternal(): Promise<boolean> {
  if (!isNativeAndroidRewardedSupported()) return false;
  if (preparedAdReady) return true;
  if (activePreparePromise) return activePreparePromise;

  activePreparePromise = (async () => {
    try {
      const mod = await getAdMobModule();
      if (!mod) return false;
      const { AdMob } = mod;

      const initialized = await ensureRewardedInitialized(AdMob);
      if (!initialized) return false;

      await withTimeout(
        AdMob.prepareRewardVideoAd({
          adId: ADMOB_REWARDED_AD_UNIT_ID,
          isTesting: false,
        }),
        PREPARE_TIMEOUT_MS,
        'prepareRewardVideoAd'
      );

      preparedAdReady = true;
      return true;
    } catch (err) {
      console.warn('AdMob rewarded prepare error:', err);
      preparedAdReady = false;
      return false;
    } finally {
      activePreparePromise = null;
    }
  })();

  return activePreparePromise;
}

export function isRewardedAdFlowActive(): boolean {
  return flowInProgress;
}

export function preloadNativeAndroidRewardedAd(): Promise<boolean> {
  if (!isNativeAndroidRewardedSupported()) return Promise.resolve(false);
  if (flowInProgress) return Promise.resolve(preparedAdReady);
  return prepareRewardedAdInternal();
}

function getErrorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return String((err as { code: unknown }).code ?? '');
  }
  return '';
}

function getErrorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'object' && err !== null && 'message' in err) {
    return String((err as { message: unknown }).message ?? '');
  }
  return String(err ?? '');
}

async function runSingleRewardedShow(
  mod: typeof import('@capacitor-community/admob')
): Promise<RewardedAdFlowResult> {
  const { AdMob, RewardAdPluginEvents } = mod;
  const handles: PluginListenerHandle[] = [];

  let rewardEarned = false;
  let earnedReward: AdMobRewardItem = { type: 'reward', amount: 1 };
  let settled = false;

  const cleanupListeners = async () => {
    const toRemove = handles.splice(0, handles.length);
    await Promise.all(toRemove.map((h) => h.remove().catch(() => undefined)));
  };

  return new Promise<RewardedAdFlowResult>((resolve) => {
    const finish = (result: RewardedAdFlowResult) => {
      if (settled) return;
      settled = true;
      void cleanupListeners().finally(() => {
        resolve(result);
      });
    };

    const setupAndShow = async () => {
      try {
        const rewardHandle = await AdMob.addListener(
          RewardAdPluginEvents.Rewarded,
          (reward) => {
            if (settled || rewardEarned) return;
            rewardEarned = true;
            earnedReward = reward ?? { type: 'reward', amount: 1 };
          }
        );
        handles.push(rewardHandle);

        const dismissedHandle = await AdMob.addListener(
          RewardAdPluginEvents.Dismissed,
          () => {
            // Allow microtask queue to process Rewarded if emitted back-to-back
            window.setTimeout(() => {
              if (rewardEarned) {
                finish({ outcome: 'rewarded', reward: earnedReward });
              } else {
                finish({ outcome: 'cancelled' });
              }
            }, 0);
          }
        );
        handles.push(dismissedHandle);

        const failedShowHandle = await AdMob.addListener(
          RewardAdPluginEvents.FailedToShow,
          (err) => {
            console.warn('AdMob rewarded FailedToShow:', err);
            finish({
              outcome: 'error',
              message:
                'Ödüllü reklam gösterilemedi. Lütfen birkaç saniye sonra tekrar deneyin.',
            });
          }
        );
        handles.push(failedShowHandle);

        await AdMob.showRewardVideoAd({
          adId: ADMOB_REWARDED_AD_UNIT_ID,
        });
        // Note: showRewardVideoAd resolves on reward earned, while Dismissed
        // confirms the fullscreen ad closed. Wait for Dismissed to settle cleanly.
      } catch (err) {
        const code = getErrorCode(err);
        const msg = getErrorMessage(err);
        if (code === 'REWARDED_AD_CANCELLED' || msg.includes('dismissed before earning')) {
          finish({ outcome: 'cancelled' });
          return;
        }
        console.warn('AdMob showRewardVideoAd error:', err);
        finish({
          outcome: 'error',
          message:
            'Ödüllü reklam şu anda gösterilemedi. Lütfen internet bağlantınızı kontrol edip tekrar deneyin.',
        });
      }
    };

    void setupAndShow();
  });
}

export async function showNativeAndroidRewardedAd(): Promise<RewardedAdFlowResult> {
  if (!isNativeAndroidRewardedSupported()) {
    return { outcome: 'error', message: 'Ödüllü reklam yalnızca Android uygulamasında desteklenir.' };
  }

  if (flowInProgress) {
    return { outcome: 'busy' };
  }

  flowInProgress = true;
  try {
    const mod = await getAdMobModule();
    if (!mod) {
      return {
        outcome: 'error',
        message: 'Reklam modülü başlatılamadı. Lütfen tekrar deneyin.',
      };
    }

    let isReady = preparedAdReady ? true : await prepareRewardedAdInternal();
    if (!isReady) {
      return {
        outcome: 'error',
        message:
          'Ödüllü reklam yüklenemedi. Lütfen internet bağlantınızı kontrol edip tekrar deneyin.',
      };
    }

    // Consume prepared state before showing
    preparedAdReady = false;
    let result = await runSingleRewardedShow(mod);

    // If a previously cached rewarded ad expired before show, reload once and retry
    if (result.outcome === 'error') {
      isReady = await prepareRewardedAdInternal();
      if (isReady) {
        preparedAdReady = false;
        result = await runSingleRewardedShow(mod);
      }
    }

    return result;
  } catch (err) {
    console.warn('AdMob rewarded flow unexpected error:', err);
    return {
      outcome: 'error',
      message: 'Ödüllü reklam sırasında bir hata oluştu. Lütfen tekrar deneyin.',
    };
  } finally {
    flowInProgress = false;
    // Warm up the next rewarded ad in background for future listing creation
    window.setTimeout(() => {
      if (!flowInProgress) {
        void preloadNativeAndroidRewardedAd();
      }
    }, 300);
  }
}
