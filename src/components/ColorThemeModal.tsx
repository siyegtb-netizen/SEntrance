import { Check, Palette, X } from 'lucide-react';
import type { ColorThemeId } from '../types/quiz';
import { COLOR_THEME_OPTIONS } from '../utils/colorThemes';

interface ColorThemeModalProps {
  activeColorTheme: ColorThemeId;
  onSelectColorTheme: (id: ColorThemeId) => void;
  onClose: () => void;
}

export function ColorThemeModal({
  activeColorTheme,
  onSelectColorTheme,
  onClose,
}: ColorThemeModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="color-theme-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="max-h-[90dvh] w-full max-w-lg space-y-5 overflow-y-auto rounded-2xl border border-ui-border bg-ui-card p-6 shadow-xl backdrop-blur-md"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-ui-accent text-ui-accent-fg">
              <Palette className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="color-theme-modal-title"
                className="font-display text-lg font-bold text-ui-text"
              >
                Interface Color Theme
              </h2>
              <p className="mt-0.5 text-xs text-ui-muted">
                Choose any background and accent color combination for your
                study dashboard.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close color picker"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ui-muted transition-colors hover:bg-ui-subtle hover:text-ui-text"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {COLOR_THEME_OPTIONS.map((option) => {
            const isSelected = option.id === activeColorTheme;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => {
                  onSelectColorTheme(option.id);
                  onClose();
                }}
                className={`flex min-h-[52px] items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ui-accent ${
                  isSelected
                    ? 'border-ui-accent bg-ui-accent-soft'
                    : 'border-ui-border bg-ui-subtle hover:border-ui-accent'
                }`}
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="flex h-7 w-7 shrink-0 overflow-hidden rounded-full border border-neutral-400/50 shadow-xs"
                  >
                    <span
                      className="h-full w-1/2"
                      style={{ backgroundColor: option.surfaceSwatch }}
                    />
                    <span
                      className="h-full w-1/2"
                      style={{ backgroundColor: option.accentSwatch }}
                    />
                  </span>
                  <span className="truncate text-sm font-semibold text-ui-text">
                    {option.label}
                  </span>
                </div>

                {isSelected ? (
                  <Check className="h-4 w-4 shrink-0 text-ui-accent-text" />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
