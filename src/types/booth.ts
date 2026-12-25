export type LayoutId = 'strip3' | 'jepreto3' | 'grid4' | 'strip4' | 'strip6' | 'single1';

export type ThemeId = 'white' | 'obsidian' | 'cream' | 'espresso' | 'sage';

export type FilterId = 'normal' | 'bw' | 'warm' | 'cool' | 'matte';

export type FrameStyleId = 'classic' | 'editorial' | 'minimal';

export type PrintFormatId = 'single-strip' | 'dual-4r';

export type AppView = 'studio' | 'gallery' | 'cashier' | 'guide';

export function isStripLayout(layout: LayoutId): boolean {
  return layout === 'strip3' || layout === 'jepreto3' || layout === 'strip4';
}

export interface LayoutOption {
  id: LayoutId;
  label: string;
  shortLabel: string;
  shots: number;
  printHint: string;
}

export interface ThemeOption {
  id: ThemeId;
  label: string;
  bg: string;
  text: string;
  muted: string;
  slotBg: string;
  border: string;
  swatchRing: string;
}

export interface FilterOption {
  id: FilterId;
  label: string;
  css: string;
}

export interface FrameStyleOption {
  id: FrameStyleId;
  label: string;
}

export interface SavedStrip {
  id: string;
  createdAt: string;
  layout: LayoutId;
  theme: ThemeId;
  filter: FilterId;
  frameStyle: FrameStyleId;
  caption: string;
  imageDataUrl: string;
  width: number;
  height: number;
}

export interface BoothPreferences {
  layout: LayoutId;
  theme: ThemeId;
  filter: FilterId;
  frameStyle: FrameStyleId;
  printFormat: PrintFormatId;
  countdownSeconds: 3 | 5 | 10;
  mirrored: boolean;
  soundEnabled: boolean;
  showGrid: boolean;
  customCaption: string;
}

export const LAYOUT_OPTIONS: LayoutOption[] = [
  {
    id: 'strip3',
    label: 'Strip 3 Foto',
    shortLabel: 'Strip 3',
    shots: 3,
    printHint: 'Cocok cetak 2×6 inci',
  },
  {
    id: 'jepreto3',
    label: 'Strip 3 Frame PNG (600×1650)',
    shortLabel: 'Strip PNG',
    shots: 3,
    printHint: 'Rasio 600×1650 px',
  },
  {
    id: 'grid4',
    label: 'Grid 2×2 (4 Foto)',
    shortLabel: 'Grid 2×2',
    shots: 4,
    printHint: 'Cocok kertas 4R',
  },
  {
    id: 'strip4',
    label: 'Strip 4 Foto',
    shortLabel: 'Strip 4',
    shots: 4,
    printHint: 'Cocok cetak 2×6 inci',
  },
  {
    id: 'strip6',
    label: 'Strip 6 Foto (4R)',
    shortLabel: 'Strip 6 4R',
    shots: 6,
    printHint: 'Cetak kertas 4R (1200×1800)',
  },
  {
    id: 'single1',
    label: 'Portrait 1 Foto',
    shortLabel: 'Single',
    shots: 1,
    printHint: 'Cocok cetak Polaroid',
  },
];

export const THEME_OPTIONS: ThemeOption[] = [
  {
    id: 'white',
    label: 'Putih Klasik',
    bg: '#ffffff',
    text: '#111113',
    muted: '#6b7280',
    slotBg: '#e4e4e7',
    border: 'rgba(17, 17, 19, 0.12)',
    swatchRing: '#d4d4d8',
  },
  {
    id: 'obsidian',
    label: 'Hitam Elegan',
    bg: '#121215',
    text: '#f4f4f5',
    muted: '#a1a1aa',
    slotBg: '#232329',
    border: 'rgba(255, 255, 255, 0.1)',
    swatchRing: '#52525b',
  },
  {
    id: 'cream',
    label: 'Cream Hangat',
    bg: '#f5ede0',
    text: '#3b2818',
    muted: '#7c624b',
    slotBg: '#e3d5bf',
    border: 'rgba(59, 40, 24, 0.12)',
    swatchRing: '#d6c3a5',
  },
  {
    id: 'espresso',
    label: 'Espresso',
    bg: '#231915',
    text: '#f3e7d8',
    muted: '#b39984',
    slotBg: '#362721',
    border: 'rgba(243, 231, 216, 0.1)',
    swatchRing: '#5c4033',
  },
  {
    id: 'sage',
    label: 'Sage Studio',
    bg: '#dce3da',
    text: '#1f2d22',
    muted: '#4d6152',
    slotBg: '#c6d1c3',
    border: 'rgba(31, 45, 34, 0.12)',
    swatchRing: '#a8b8a4',
  },
];

export const FILTER_OPTIONS: FilterOption[] = [
  { id: 'normal', label: 'Normal', css: 'none' },
  {
    id: 'bw',
    label: 'B&W Studio',
    css: 'grayscale(100%) contrast(116%) brightness(102%)',
  },
  {
    id: 'warm',
    label: 'Warm Vintage',
    css: 'sepia(28%) saturate(118%) brightness(104%) contrast(102%)',
  },
  {
    id: 'cool',
    label: 'Film Cool',
    css: 'contrast(106%) saturate(88%) hue-rotate(-8deg) brightness(102%)',
  },
  {
    id: 'matte',
    label: 'Soft Matte',
    css: 'contrast(92%) brightness(106%) saturate(92%)',
  },
];

export const FRAME_STYLE_OPTIONS: FrameStyleOption[] = [
  { id: 'classic', label: 'Klasik' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'minimal', label: 'Minimal' },
];

export const DEFAULT_PREFERENCES: BoothPreferences = {
  layout: 'strip3',
  theme: 'white',
  filter: 'normal',
  frameStyle: 'classic',
  printFormat: 'single-strip',
  countdownSeconds: 3,
  mirrored: true,
  soundEnabled: true,
  showGrid: false,
  customCaption: '',
};

export function getLayoutOption(id: LayoutId): LayoutOption {
  return LAYOUT_OPTIONS.find((item) => item.id === id) ?? LAYOUT_OPTIONS[0];
}

export function getThemeOption(id: ThemeId): ThemeOption {
  return THEME_OPTIONS.find((item) => item.id === id) ?? THEME_OPTIONS[0];
}

export function getFilterOption(id: FilterId): FilterOption {
  return FILTER_OPTIONS.find((item) => item.id === id) ?? FILTER_OPTIONS[0];
}
