const CUSTOM_BG_STORAGE_KEY = 's-entrance-quiz-custom-bg-v1';
const CUSTOM_BG_DIM_STORAGE_KEY = 's-entrance-quiz-custom-bg-dim-v1';

export const DEFAULT_CUSTOM_BG_DIM = 58;

export function loadCustomBackground(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const val = localStorage.getItem(CUSTOM_BG_STORAGE_KEY);
    return val && val.startsWith('data:image/') ? val : null;
  } catch {
    return null;
  }
}

export function saveCustomBackground(dataUrl: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    localStorage.setItem(CUSTOM_BG_STORAGE_KEY, dataUrl);
    return true;
  } catch {
    return false;
  }
}

export function clearCustomBackground(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(CUSTOM_BG_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function loadCustomBackgroundDim(): number {
  if (typeof window === 'undefined') return DEFAULT_CUSTOM_BG_DIM;
  try {
    const raw = localStorage.getItem(CUSTOM_BG_DIM_STORAGE_KEY);
    const num = raw ? Number(raw) : DEFAULT_CUSTOM_BG_DIM;
    if (!Number.isFinite(num)) return DEFAULT_CUSTOM_BG_DIM;
    return Math.min(85, Math.max(20, Math.round(num)));
  } catch {
    return DEFAULT_CUSTOM_BG_DIM;
  }
}

export function saveCustomBackgroundDim(dim: number): void {
  if (typeof window === 'undefined') return;
  try {
    const clamped = Math.min(85, Math.max(20, Math.round(dim)));
    localStorage.setItem(CUSTOM_BG_DIM_STORAGE_KEY, String(clamped));
  } catch {
    // ignore storage errors
  }
}

/**
 * Resize and compress a user-selected image so it fits reliably in localStorage
 * while keeping crisp clarity on mobile and desktop screens.
 */
export function compressBackgroundImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file (JPG, PNG, or WebP).'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => {
      reject(new Error('Could not read the selected image file.'));
    };
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      if (!src) {
        reject(new Error('Selected image appears empty.'));
        return;
      }

      const img = new Image();
      img.onerror = () => {
        reject(new Error('Could not decode this image format.'));
      };
      img.onload = () => {
        const MAX_DIM = 1600;
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;

        if (width <= 0 || height <= 0) {
          reject(new Error('Invalid image dimensions.'));
          return;
        }

        if (width > MAX_DIM || height > MAX_DIM) {
          const scale = MAX_DIM / Math.max(width, height);
          width = Math.max(1, Math.round(width * scale));
          height = Math.max(1, Math.round(height * scale));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        let dataUrl = canvas.toDataURL('image/jpeg', 0.82);

        // Keep under ~2.2 MB encoded length for reliable localStorage persistence
        if (dataUrl.length > 2_200_000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.64);
        }
        if (dataUrl.length > 2_800_000) {
          const smallerScale = 0.72;
          canvas.width = Math.max(1, Math.round(width * smallerScale));
          canvas.height = Math.max(1, Math.round(height * smallerScale));
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          dataUrl = canvas.toDataURL('image/jpeg', 0.6);
        }

        resolve(dataUrl);
      };
      img.src = src;
    };

    reader.readAsDataURL(file);
  });
}
