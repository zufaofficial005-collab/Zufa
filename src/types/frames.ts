import type { FrameStyleId, LayoutId, ThemeId } from './booth';

export type FrameTemplateId =
  | 'classic-white'
  | 'noir-black'
  | 'warm-cream'
  | 'film-35mm'
  | 'sage-minimal'
  | 'linen-editorial'
  | 'checker-mono'
  | 'midnight-gold';

export type FrameCategory = 'all' | 'klasik' | 'film' | 'editorial' | 'kustom';

export interface FrameTemplate {
  id: FrameTemplateId;
  name: string;
  subtitle: string;
  category: Exclude<FrameCategory, 'all' | 'kustom'>;
  theme: ThemeId;
  frameStyle: FrameStyleId;
}

export interface CustomSavedFrame {
  id: string;
  name: string;
  dataUrl: string;
  layoutHint: LayoutId | 'any';
  createdAt: string;
}

export const FRAME_CATEGORIES: { id: FrameCategory; label: string }[] = [
  { id: 'all', label: 'Semua' },
  { id: 'klasik', label: 'Klasik' },
  { id: 'film', label: 'Film' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'kustom', label: 'Kustom PNG' },
];

export const BUILT_IN_FRAMES: FrameTemplate[] = [
  {
    id: 'classic-white',
    name: 'Putih Klasik',
    subtitle: 'Bersih & timeless',
    category: 'klasik',
    theme: 'white',
    frameStyle: 'classic',
  },
  {
    id: 'noir-black',
    name: 'Hitam Elegan',
    subtitle: 'Kontras gelap studio',
    category: 'klasik',
    theme: 'obsidian',
    frameStyle: 'minimal',
  },
  {
    id: 'film-35mm',
    name: 'Film 35mm',
    subtitle: 'Lubang rol kamera analog',
    category: 'film',
    theme: 'obsidian',
    frameStyle: 'minimal',
  },
  {
    id: 'warm-cream',
    name: 'Cream Arsip',
    subtitle: 'Garis ganda & serif hangat',
    category: 'editorial',
    theme: 'cream',
    frameStyle: 'editorial',
  },
  {
    id: 'sage-minimal',
    name: 'Sage Botanical',
    subtitle: 'Tenang dengan bingkai tipis',
    category: 'editorial',
    theme: 'sage',
    frameStyle: 'minimal',
  },
  {
    id: 'checker-mono',
    name: 'Monokrom Catur',
    subtitle: 'Aksen retro hitam putih',
    category: 'film',
    theme: 'white',
    frameStyle: 'classic',
  },
  {
    id: 'midnight-gold',
    name: 'Espresso Emas',
    subtitle: 'Bingkai ganda champagne',
    category: 'editorial',
    theme: 'espresso',
    frameStyle: 'editorial',
  },
  {
    id: 'linen-editorial',
    name: 'Editorial Garis',
    subtitle: 'Tipografi serif di kertas krem',
    category: 'klasik',
    theme: 'white',
    frameStyle: 'editorial',
  },
];

export function getBuiltInFrame(id: FrameTemplateId): FrameTemplate {
  return BUILT_IN_FRAMES.find((item) => item.id === id) ?? BUILT_IN_FRAMES[0];
}
