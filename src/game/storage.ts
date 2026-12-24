import { PersistedProgress } from './types';

const STORAGE_KEY = 'metro_dash_3d_progress_v1';

const DEFAULT_PROGRESS: PersistedProgress = {
  highScore: 0,
  totalCoins: 0,
  muted: false,
};

export function loadProgress(): PersistedProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<PersistedProgress>;
    return {
      highScore: typeof parsed.highScore === 'number' && parsed.highScore >= 0 ? Math.floor(parsed.highScore) : 0,
      totalCoins: typeof parsed.totalCoins === 'number' && parsed.totalCoins >= 0 ? Math.floor(parsed.totalCoins) : 0,
      muted: Boolean(parsed.muted),
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(progress: PersistedProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore private-mode storage quota errors gracefully
  }
}
