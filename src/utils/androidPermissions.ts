import { Capacitor, registerPlugin } from '@capacitor/core';

export type AndroidNotificationPermissionState =
  | 'granted'
  | 'prompt'
  | 'prompt-with-rationale'
  | 'denied'
  | 'unavailable';

export interface AndroidNotificationPermissionResult {
  status: AndroidNotificationPermissionState;
  systemEnabled: boolean;
  requiresRuntimePrompt: boolean;
  sdkInt: number;
}

interface NotificationPermissionNativePlugin {
  getNotificationStatus(): Promise<{
    status: 'granted' | 'prompt' | 'prompt-with-rationale' | 'denied';
    systemEnabled: boolean;
    requiresRuntimePrompt: boolean;
    sdkInt: number;
  }>;
  requestNotificationPermission(): Promise<{
    status: 'granted' | 'prompt' | 'prompt-with-rationale' | 'denied';
    systemEnabled: boolean;
    requiresRuntimePrompt: boolean;
    sdkInt: number;
  }>;
  openAppNotificationSettings(): Promise<{ opened: boolean }>;
}

const NotificationPermissionNative = registerPlugin<NotificationPermissionNativePlugin>(
  'NotificationPermission'
);

const NOTIF_PERM_PROMPTED_PREFIX = 'fethiyede_ara_notif_perm_prompted_';

export function isNativeAndroidPermissionsSupported(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export function hasPromptedNotificationPermission(uid: string): boolean {
  if (!uid) return true;
  try {
    return window.localStorage.getItem(`${NOTIF_PERM_PROMPTED_PREFIX}${uid}`) === 'true';
  } catch {
    return false;
  }
}

export function markNotificationPermissionPrompted(uid: string): void {
  if (!uid) return;
  try {
    window.localStorage.setItem(`${NOTIF_PERM_PROMPTED_PREFIX}${uid}`, 'true');
  } catch {
    // Ignore restricted storage errors
  }
}

export async function getAndroidNotificationPermissionStatus(): Promise<AndroidNotificationPermissionResult> {
  if (!isNativeAndroidPermissionsSupported()) {
    return {
      status: 'unavailable',
      systemEnabled: true,
      requiresRuntimePrompt: false,
      sdkInt: 0,
    };
  }

  try {
    const res = await NotificationPermissionNative.getNotificationStatus();
    return {
      status: res.status ?? 'unavailable',
      systemEnabled: Boolean(res.systemEnabled),
      requiresRuntimePrompt: Boolean(res.requiresRuntimePrompt),
      sdkInt: typeof res.sdkInt === 'number' ? res.sdkInt : 0,
    };
  } catch (err) {
    console.warn('Android notification permission check notice:', err);
    return {
      status: 'unavailable',
      systemEnabled: true,
      requiresRuntimePrompt: false,
      sdkInt: 0,
    };
  }
}

export async function requestAndroidNotificationPermission(): Promise<AndroidNotificationPermissionResult> {
  if (!isNativeAndroidPermissionsSupported()) {
    return {
      status: 'unavailable',
      systemEnabled: true,
      requiresRuntimePrompt: false,
      sdkInt: 0,
    };
  }

  try {
    const res = await NotificationPermissionNative.requestNotificationPermission();
    return {
      status: res.status ?? 'denied',
      systemEnabled: Boolean(res.systemEnabled),
      requiresRuntimePrompt: Boolean(res.requiresRuntimePrompt),
      sdkInt: typeof res.sdkInt === 'number' ? res.sdkInt : 0,
    };
  } catch (err) {
    console.warn('Android notification permission request notice:', err);
    return {
      status: 'denied',
      systemEnabled: false,
      requiresRuntimePrompt: true,
      sdkInt: 0,
    };
  }
}

export async function openAndroidAppNotificationSettings(): Promise<boolean> {
  if (!isNativeAndroidPermissionsSupported()) return false;
  try {
    const res = await NotificationPermissionNative.openAppNotificationSettings();
    return Boolean(res?.opened);
  } catch (err) {
    console.warn('Open Android notification settings notice:', err);
    return false;
  }
}
