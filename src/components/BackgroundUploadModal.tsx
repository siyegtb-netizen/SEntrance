import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ImagePlus, RotateCcw, Upload, X } from 'lucide-react';
import { compressBackgroundImage } from '../utils/customBackgroundStorage';

interface BackgroundUploadModalProps {
  defaultBackgroundSrc: string;
  customBackground: string | null;
  overlayDim: number;
  onSaveBackground: (dataUrl: string) => boolean;
  onChangeOverlayDim: (dim: number) => void;
  onResetBackground: () => void;
  onClose: () => void;
}

export function BackgroundUploadModal({
  defaultBackgroundSrc,
  customBackground,
  overlayDim,
  onSaveBackground,
  onChangeOverlayDim,
  onResetBackground,
  onClose,
}: BackgroundUploadModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg(null);
    setStatusMsg(null);
    setIsProcessing(true);

    try {
      const dataUrl = await compressBackgroundImage(file);
      const saved = onSaveBackground(dataUrl);
      if (!saved) {
        setErrorMsg(
          'This photo is too large for browser storage. Try a smaller image.'
        );
      } else {
        setStatusMsg('Background saved! It will stay applied on this device.');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Unable to load that image.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  const handleReset = () => {
    setErrorMsg(null);
    setStatusMsg('Restored default background.');
    onResetBackground();
  };

  const previewSrc = customBackground ?? defaultBackgroundSrc;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="custom-bg-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-[70] flex items-end justify-center bg-black/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border border-ui-border bg-ui-card p-5 shadow-2xl backdrop-blur-md sm:max-w-md sm:rounded-2xl sm:p-6"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ui-accent text-ui-accent-fg">
              <ImagePlus className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="custom-bg-modal-title"
                className="font-display text-lg font-bold text-ui-text"
              >
                Custom Background
              </h2>
              <p className="text-xs text-ui-muted">
                Upload any picture from your device
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close background settings"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-ui-border bg-ui-subtle text-ui-text transition-colors hover:border-ui-accent"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Live Preview */}
        <div className="relative mt-5 aspect-[16/10] w-full overflow-hidden rounded-2xl border border-ui-border bg-ui-subtle">
          <img
            src={previewSrc}
            alt="Background preview"
            className="h-full w-full object-cover object-[50%_22%]"
          />
          {customBackground ? (
            <div
              className="absolute inset-0 bg-[#0d1118]"
              style={{ opacity: overlayDim / 100 }}
            />
          ) : (
            <div className="absolute inset-0 bg-ui-scrim" />
          )}
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <div className="rounded-xl border border-white/20 bg-black/45 px-4 py-2 text-center backdrop-blur-md">
              <p className="text-xs font-bold text-white">
                {customBackground ? 'Custom Photo Active' : 'Default Background'}
              </p>
              <p className="text-[11px] text-white/80">
                Sample card text preview
              </p>
            </div>
          </div>
        </div>

        {/* Upload Button */}
        <div className="mt-4 space-y-3">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />

          <button
            type="button"
            disabled={isProcessing}
            onClick={() => fileInputRef.current?.click()}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-ui-accent px-4 text-sm font-semibold text-ui-accent-fg shadow-xs transition-colors hover:bg-ui-accent-hover disabled:opacity-60"
          >
            <Upload className="h-4 w-4" />
            <span>
              {isProcessing
                ? 'Saving Photo...'
                : customBackground
                  ? 'Choose Another Picture'
                  : 'Upload Picture from Device'}
            </span>
          </button>

          {/* Overlay Darkness Slider (only when custom photo is active) */}
          {customBackground ? (
            <div className="rounded-xl border border-ui-border bg-ui-subtle/75 px-3.5 py-3">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <label
                  htmlFor="bg-overlay-dim-slider"
                  className="font-semibold text-ui-text"
                >
                  Overlay Contrast
                </label>
                <span className="font-mono font-semibold text-ui-accent-text tabular-nums">
                  {overlayDim}%
                </span>
              </div>
              <input
                id="bg-overlay-dim-slider"
                type="range"
                min={20}
                max={85}
                step={1}
                value={overlayDim}
                onChange={(e) => onChangeOverlayDim(Number(e.target.value))}
                className="w-full accent-[var(--ui-accent)]"
              />
              <p className="mt-1 text-[11px] text-ui-muted">
                Adjust darkness so cards and text stay easy to read.
              </p>
            </div>
          ) : null}

          {errorMsg ? (
            <p
              role="alert"
              className="rounded-xl border border-rose-400/50 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-500 dark:text-rose-300"
            >
              {errorMsg}
            </p>
          ) : null}

          {statusMsg ? (
            <p
              role="status"
              className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300"
            >
              {statusMsg}
            </p>
          ) : null}

          <div className="flex items-center justify-between gap-2 pt-1">
            {customBackground ? (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-ui-border bg-ui-subtle px-3.5 text-xs font-semibold text-ui-text transition-colors hover:border-rose-500 hover:text-rose-500"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Default</span>
              </button>
            ) : (
              <div />
            )}

            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-ui-border bg-ui-subtle px-5 text-xs font-semibold text-ui-text transition-colors hover:border-ui-accent"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
