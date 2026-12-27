import { App as CapacitorApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

/**
 * Attaches Android hardware back button handling when running inside the
 * native Capacitor APK. Returns a cleanup callback. Safe no-op on Web / Telegram.
 */
export function registerAndroidBackHandler(
  onBack: () => boolean
): () => void {
  if (!Capacitor.isNativePlatform() || Capacitor.getPlatform() !== 'android') {
    return () => {};
  }

  let removed = false;
  let listenerHandle: { remove: () => Promise<void> } | null = null;

  CapacitorApp.addListener('backButton', () => {
    const handled = onBack();
    if (!handled) {
      void CapacitorApp.exitApp();
    }
  })
    .then((handle) => {
      if (removed) {
        void handle.remove();
      } else {
        listenerHandle = handle;
      }
    })
    .catch(() => {
      // Ignore listener registration failures
    });

  return () => {
    removed = true;
    if (listenerHandle) {
      void listenerHandle.remove();
    }
  };
}
