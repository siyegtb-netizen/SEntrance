// Always call the deployed API explicitly. Relative /api URLs resolve against
// Capacitor's local WebView origin inside the bundled Android APK.
const API_ORIGIN = 'https://s-entrance-quiz.ai.studio';

export function apiUrl(path: string): string {
  return `${API_ORIGIN}${path.startsWith('/') ? path : `/${path}`}`;
}
