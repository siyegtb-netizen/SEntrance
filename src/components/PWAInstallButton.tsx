import { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../utils/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        aria-label="Install S Entrance Quiz app for offline access"
        title="Install Offline App"
        className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border border-ui-accent bg-ui-accent-soft px-2.5 text-xs font-semibold whitespace-nowrap text-ui-accent-text transition-colors hover:bg-ui-accent hover:text-ui-accent-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent sm:min-h-[44px] sm:px-3"
      >
        <Download className="h-4 w-4 shrink-0" />
        <span className="hidden sm:inline">Install App</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          aria-label="Install on iPhone or iPad"
          className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-lg border border-ui-border bg-ui-subtle px-2.5 text-xs font-semibold whitespace-nowrap text-ui-text transition-colors hover:border-ui-accent sm:min-h-[44px] sm:px-3"
        >
          <Download className="h-4 w-4 shrink-0 text-ui-accent-text" />
          <span className="hidden sm:inline">Install</span>
        </button>

        {showIOSGuide ? (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          >
            <div className="w-full max-w-sm rounded-2xl border border-ui-border bg-ui-card p-6 shadow-xl">
              <div className="flex items-start justify-between gap-3">
                <h3
                  id="ios-install-title"
                  className="font-display text-lg font-bold text-ui-text"
                >
                  Install S Entrance Quiz
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ui-muted hover:bg-ui-subtle hover:text-ui-text"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-ui-muted">
                1. Tap the <strong className="text-ui-text">Share</strong>{' '}
                button in your Safari toolbar.
                <br />
                2. Scroll down and tap{' '}
                <strong className="text-ui-text">Add to Home Screen</strong> for
                100% offline exam practice.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-ui-accent text-sm font-semibold text-ui-accent-fg hover:bg-ui-accent-hover"
              >
                Got it
              </button>
            </div>
          </div>
        ) : null}
      </>
    );
  }

  return null;
}
