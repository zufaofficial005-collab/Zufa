import {
  DEFAULT_PREFERENCES,
  type BoothPreferences,
  type SavedStrip,
} from '../types/booth';

const GALLERY_KEY = 'zufa_studio_gallery_v1';
const PREFS_KEY = 'zufa_studio_prefs_v1';
const MAX_SAVED_STRIPS = 18;

export function loadSavedStrips(): SavedStrip[] {
  try {
    const raw = window.localStorage.getItem(GALLERY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistSavedStrips(strips: SavedStrip[]): { ok: boolean; trimmed: boolean } {
  const capped = strips.slice(0, MAX_SAVED_STRIPS);
  try {
    window.localStorage.setItem(GALLERY_KEY, JSON.stringify(capped));
    return { ok: true, trimmed: false };
  } catch {
    // Handle storage quota by progressively keeping fewer recent strips
    let next = capped.slice();
    while (next.length > 0) {
      next = next.slice(0, -1);
      try {
        window.localStorage.setItem(GALLERY_KEY, JSON.stringify(next));
        return { ok: true, trimmed: true };
      } catch {
        // continue trimming
      }
    }
    return { ok: false, trimmed: true };
  }
}

export function loadBoothPreferences(): BoothPreferences {
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<BoothPreferences>;
    return { ...DEFAULT_PREFERENCES, ...parsed };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function persistBoothPreferences(prefs: BoothPreferences): void {
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}
