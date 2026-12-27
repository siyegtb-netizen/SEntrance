import { Capacitor } from '@capacitor/core';

// In the Android APK, relative /api URLs point to Capacitor's local WebView
// origin instead of the deployed Express server. Keep browser requests same-origin.
const API_ORIGIN = Capacitor.isNativePlatform()
  ? 'https://s-entrance-quiz.ai.studio'
  : '';

export function apiUrl(path: string): string {
  return `${API_ORIGIN}${path.startsWith('/') ? path : `/${path}`}`;
}
