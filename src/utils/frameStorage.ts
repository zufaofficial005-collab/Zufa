import type { LayoutId } from '../types/booth';
import type { CustomSavedFrame } from '../types/frames';

const LEGACY_CUSTOM_FRAMES_KEY = 'zufa_studio_custom_frames_v1';
const DB_NAME = 'zufa_studio_frames_db';
const DB_VERSION = 1;
const STORE_NAME = 'custom_frames';

export const MAX_CUSTOM_FRAMES_PER_LAYOUT = 20;

export function countCustomFramesForLayout(
  frames: CustomSavedFrame[],
  layoutHint: LayoutId | 'any'
): number {
  return frames.filter((f) => f.layoutHint === layoutHint).length;
}

function openFramesDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB tidak tersedia di browser ini.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Gagal membuka penyimpanan frame.'));
  });
}

function readLegacyFrames(): CustomSavedFrame[] {
  try {
    const raw = window.localStorage.getItem(LEGACY_CUSTOM_FRAMES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function loadCustomFrames(): CustomSavedFrame[] {
  return readLegacyFrames();
}

function sortFramesNewestFirst(items: CustomSavedFrame[]): CustomSavedFrame[] {
  return [...items].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
}

export async function loadCustomFramesAsync(): Promise<CustomSavedFrame[]> {
  try {
    const db = await openFramesDb();
    const existing = await new Promise<CustomSavedFrame[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as CustomSavedFrame[]) ?? []);
      req.onerror = () => reject(req.error ?? new Error('Gagal membaca koleksi frame.'));
    });

    // Migrate legacy localStorage frames once if IndexedDB is still empty
    if (existing.length === 0) {
      const legacy = readLegacyFrames();
      if (legacy.length > 0) {
        await new Promise<void>((resolve, reject) => {
          const tx = db.transaction(STORE_NAME, 'readwrite');
          const store = tx.objectStore(STORE_NAME);
          legacy.forEach((item) => store.put(item));
          tx.oncomplete = () => resolve();
          tx.onerror = () => reject(tx.error ?? new Error('Gagal memigrasikan frame lama.'));
        });
        try {
          window.localStorage.removeItem(LEGACY_CUSTOM_FRAMES_KEY);
        } catch {
          // ignore
        }
        return sortFramesNewestFirst(legacy);
      }
    }

    return sortFramesNewestFirst(existing);
  } catch {
    return sortFramesNewestFirst(readLegacyFrames());
  }
}

export async function saveCustomFrameAsync(frame: CustomSavedFrame): Promise<boolean> {
  try {
    const db = await openFramesDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(frame);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Gagal menyimpan frame PNG.'));
    });
    return true;
  } catch {
    // Fallback to localStorage only if IndexedDB is unavailable
    try {
      const prev = readLegacyFrames();
      window.localStorage.setItem(
        LEGACY_CUSTOM_FRAMES_KEY,
        JSON.stringify([frame, ...prev])
      );
      return true;
    } catch {
      return false;
    }
  }
}

export async function deleteCustomFrameAsync(id: string): Promise<boolean> {
  try {
    const db = await openFramesDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Gagal menghapus frame PNG.'));
    });
    return true;
  } catch {
    try {
      const prev = readLegacyFrames().filter((item) => item.id !== id);
      window.localStorage.setItem(LEGACY_CUSTOM_FRAMES_KEY, JSON.stringify(prev));
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * Loads a PNG overlay keeping transparency, scaled down cleanly so it stays crisp and fast
 * even with 20 frames stored per strip layout inside IndexedDB.
 */
export async function fileToReusablePngDataUrl(file: File): Promise<string> {
  const rawUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal membaca file PNG.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Gagal memuat gambar PNG.'));
    el.src = rawUrl;
  });

  const maxDim = 1800;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
  if (scale >= 1 && rawUrl.length < 1_500_000) {
    return rawUrl;
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return rawUrl;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/png');
}

export function loadImageFromDataUrl(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar frame.'));
    img.src = dataUrl;
  });
}
