import { useEffect, useState } from 'react';
import { Download, Sparkles, X } from 'lucide-react';

const CURRENT_VERSION = '1.0.1';
const RELEASE_API =
  'https://api.github.com/repos/siyegtb-netizen/SEntrance/releases/tags/android-latest';

type AvailableUpdate = {
  version: string;
  downloadUrl: string;
  notes: string;
};

function compareVersions(left: string, right: string): number {
  const a = left.split('.').map((part) => Number(part) || 0);
  const b = right.split('.').map((part) => Number(part) || 0);
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    const difference = (a[i] ?? 0) - (b[i] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
}

export function UpdateChecker() {
  const [update, setUpdate] = useState<AvailableUpdate | null>(null);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    let active = true;

    const checkForUpdate = async () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      setChecking(true);
      try {
        const response = await fetch(RELEASE_API, {
          headers: { Accept: 'application/vnd.github+json' },
          cache: 'no-store',
        });
        if (!response.ok) return;

        const release = (await response.json()) as {
          body?: string;
          name?: string;
          assets?: Array<{ name?: string; browser_download_url?: string }>;
        };
        const body = release.body ?? '';
        const versionMatch =
          body.match(/(?:^|\\n)Version:\\s*v?([0-9]+(?:\\.[0-9]+){1,2})/i) ??
          release.name?.match(/v?([0-9]+(?:\\.[0-9]+){1,2})/i);
        const latestVersion = versionMatch?.[1];
        const apk = release.assets?.find((asset) =>
          asset.name?.toLowerCase().endsWith('.apk')
        );

        if (
          active &&
          latestVersion &&
          compareVersions(latestVersion, CURRENT_VERSION) > 0 &&
          apk?.browser_download_url
        ) {
          setUpdate({
            version: latestVersion,
            downloadUrl: apk.browser_download_url,
            notes: body.replace(/^Version:.*(?:\\r?\\n)?/im, '').trim(),
          });
        }
      } catch {
        // Update checks are optional; the app remains usable if GitHub is unavailable.
      } finally {
        if (active) setChecking(false);
      }
    };

    void checkForUpdate();
    const interval = window.setInterval(() => void checkForUpdate(), 6 * 60 * 60 * 1000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, []);

  if (!update) return null;

  return (
    <div className="fixed inset-x-3 bottom-3 z-[100] mx-auto max-w-md rounded-2xl border border-ui-border bg-ui-card p-4 shadow-2xl backdrop-blur-xl sm:inset-x-auto sm:right-5 sm:bottom-5">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ui-accent text-ui-accent-fg">
          <Sparkles className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-semibold text-ui-text">SEntrance update available</h2>
              <p className="mt-0.5 text-xs text-ui-muted">
                Version {update.version} is ready.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setUpdate(null)}
              aria-label="Dismiss update notice"
              className="rounded-lg p-1 text-ui-muted hover:bg-ui-subtle hover:text-ui-text"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          {update.notes ? (
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ui-muted">
              {update.notes.slice(0, 420)}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => window.open(update.downloadUrl, '_blank', 'noopener,noreferrer')}
            className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-ui-accent px-4 py-2.5 text-sm font-semibold text-ui-accent-fg transition-opacity hover:opacity-90"
          >
            <Download className="h-4 w-4" />
            Download Update
          </button>
          <p className="mt-2 text-[11px] leading-relaxed text-ui-muted">
            Android may ask you to confirm installation after the APK downloads.
          </p>
        </div>
      </div>
    </div>
  );
}
