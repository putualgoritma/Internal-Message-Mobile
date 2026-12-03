import {
  LogLevel,
  OneSignal,
  type NotificationClickEvent,
  type NotificationWillDisplayEvent,
} from 'react-native-onesignal';

import {APP_CONFIG} from '../config/appConfig';

type PushTapCallback = (payload: Record<string, unknown>) => void;
type PushReceiveCallback = (payload: Record<string, unknown>) => void;

let initialized = false;
let registeredTapListener: ((event: NotificationClickEvent) => void) | null = null;
let registeredForegroundListener:
  | ((event: NotificationWillDisplayEvent) => void)
  | null = null;
const PUSH_SUBSCRIPTION_ID_TIMEOUT_MS = 1500;
let permissionRequested = false;

export function initializePush(
  onTap: PushTapCallback,
  onForegroundReceive?: PushReceiveCallback,
): void {
  if (initialized || !APP_CONFIG.oneSignalAppId) {
    return;
  }

  OneSignal.Debug.setLogLevel(__DEV__ ? LogLevel.Debug : LogLevel.Warn);
  OneSignal.initialize(APP_CONFIG.oneSignalAppId);

  registeredTapListener = event => {
    const payload =
      (event.notification.additionalData as Record<string, unknown>) ?? {};
    onTap(payload);
  };

  registeredForegroundListener = event => {
    const payload =
      (event.notification.additionalData as Record<string, unknown>) ?? {};
    onForegroundReceive?.(payload);
    event.getNotification().display();
  };

  OneSignal.Notifications.addEventListener('click', registeredTapListener);
  OneSignal.Notifications.addEventListener(
    'foregroundWillDisplay',
    registeredForegroundListener,
  );
  initialized = true;
}

export function requestPushPermissionIfNeeded(): void {
  if (!initialized || permissionRequested) {
    return;
  }

  permissionRequested = true;
  OneSignal.Notifications.requestPermission(true).catch(() => {
    // Permission request errors are non-fatal.
  });
}

export function setPushIdentity(userId: string | null): void {
  if (!initialized) {
    return;
  }

  if (!userId) {
    OneSignal.logout();
    return;
  }

  OneSignal.login(userId);
}

export function teardownPush(): void {
  if (!initialized) {
    return;
  }

  if (registeredTapListener) {
    OneSignal.Notifications.removeEventListener('click', registeredTapListener);
    registeredTapListener = null;
  }
  if (registeredForegroundListener) {
    OneSignal.Notifications.removeEventListener(
      'foregroundWillDisplay',
      registeredForegroundListener,
    );
    registeredForegroundListener = null;
  }
  initialized = false;
  permissionRequested = false;
}

export function clearDeliveredPushNotifications(): void {
  try {
    OneSignal.Notifications.clearAll();
  } catch {
    // Clearing notifications is best-effort.
  }
}

export function clearDeliveredPushNotifications(): void {
  try {
    OneSignal.Notifications.clearAll();
  } catch {
    // Clearing notifications is best-effort.
  }
}

export async function getPushSubscriptionId(): Promise<string | null> {
  if (!initialized) {
    return null;
  }

  try {
    const pushId = await Promise.race<string | null>([
      OneSignal.User.pushSubscription
        .getIdAsync()
        .then(value => value || null)
        .catch(() => null),
      new Promise<null>(resolve => {
        setTimeout(() => resolve(null), PUSH_SUBSCRIPTION_ID_TIMEOUT_MS);
      }),
    ]);
    return pushId || null;
  } catch {
    return null;
  }
}
