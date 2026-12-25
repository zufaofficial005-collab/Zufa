import { useRef } from 'react';
import {
  Camera,
  Download,
  FlipHorizontal2,
  Grid3X3,
  ImagePlus,
  RotateCcw,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  FILTER_OPTIONS,
  LAYOUT_OPTIONS,
  THEME_OPTIONS,
  type BoothPreferences,
  type FilterId,
  type LayoutId,
  type ThemeId,
} from '../types/booth';

interface BoothControlsProps {
  prefs: BoothPreferences;
  devices: MediaDeviceInfo[];
  selectedDeviceId: string;
  cameraReady: boolean;
  isCapturing: boolean;
  hasCapturedPhotos: boolean;
  isSessionComplete: boolean;
  customFrameName: string | null;
  activeFrameName: string;
  showFooterWithOverlay: boolean;
  onOpenFramePicker: () => void;
  onLayoutChange: (layout: LayoutId) => void;
  onThemeChange: (theme: ThemeId) => void;
  onFilterChange: (filter: FilterId) => void;
  onCountdownChange: (seconds: 3 | 5 | 10) => void;
  onToggleMirror: () => void;
  onToggleSound: () => void;
  onToggleGrid: () => void;
  onCaptionChange: (caption: string) => void;
  onDeviceChange: (deviceId: string) => void;
  onStartSession: () => void;
  onCancelSession: () => void;
  onCaptureSingle: () => void;
  onClearSession: () => void;
  onUploadFiles: (files: FileList) => void;
  onUploadFrame: (file: File) => void;
  onRemoveFrame: () => void;
  onToggleFooterWithOverlay: () => void;
  onDownloadTemplate: () => void;
}

const TIMER_OPTIONS: (3 | 5 | 10)[] = [3, 5, 10];

export function BoothControls({
  prefs,
  devices,
  selectedDeviceId,
  cameraReady,
  isCapturing,
  hasCapturedPhotos,
  isSessionComplete,
  customFrameName,
  activeFrameName,
  showFooterWithOverlay,
  onOpenFramePicker,
  onLayoutChange,
  onThemeChange,
  onFilterChange,
  onCountdownChange,
  onToggleMirror,
  onToggleSound,
  onToggleGrid,
  onCaptionChange,
  onDeviceChange,
  onStartSession,
  onCancelSession,
  onCaptureSingle,
  onClearSession,
  onUploadFiles,
  onUploadFrame,
  onRemoveFrame,
  onToggleFooterWithOverlay,
  onDownloadTemplate,
}: BoothControlsProps) {
  const uploadInputRef = useRef<HTMLInputElement>(null);
  const frameInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-5">
      {/* Primary Session Trigger Row */}
      <div className="flex flex-col sm:flex-row items-stretch gap-3">
        {isCapturing ? (
          <button
            type="button"
            onClick={onCancelSession}
            className="flex-1 inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-xl bg-zinc-800 text-zinc-100 text-base font-semibold hover:bg-zinc-700 transition-colors cursor-pointer whitespace-nowrap"
          >
            Batalkan Hitung Mundur
          </button>
        ) : (
          <button
            type="button"
            onClick={onCaptureSingle}
            disabled={!cameraReady}
            className="flex-1 inline-flex items-center justify-center gap-2.5 px-6 py-4 rounded-xl bg-amber-500 text-zinc-950 text-base font-bold tracking-wide hover:bg-amber-400 active:scale-[0.99] transition-all disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            <Camera className="w-5 h-5" />
            Ambil Foto (Bebas)
          </button>
        )}

        <button
          type="button"
          onClick={onStartSession}
          disabled={!cameraReady || isCapturing}
          title="Ambil foto beruntun otomatis sebanyak slot photostrip"
          className="px-5 py-4 rounded-xl bg-[#18181c] border border-white/10 text-zinc-100 text-sm font-semibold hover:bg-[#222228] transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
        >
          {isSessionComplete ? 'Auto-Strip Lagi' : 'Auto-Strip'}
        </button>

        <button
          type="button"
          onClick={() => uploadInputRef.current?.click()}
          disabled={isCapturing}
          title="Unggah foto dari perangkat"
          className="inline-flex items-center justify-center gap-2 px-4 py-4 rounded-xl bg-[#18181c] border border-white/10 text-zinc-200 text-sm font-medium hover:bg-[#222228] transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Upload className="w-4 h-4" />
          <span className="sm:hidden lg:inline">Unggah</span>
        </button>

        <input
          ref={uploadInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onUploadFiles(e.target.files);
              e.target.value = '';
            }
          }}
        />
      </div>

      {/* Studio Settings Grid separated cleanly with hairline borders */}
      <div className="pt-4 border-t border-white/8 space-y-4">
        {/* Layout selector */}
        <div className="grid grid-cols-1 sm:grid-cols-[110px_1fr] gap-2 sm:gap-4 items-start sm:items-center">
          <span className="text-sm text-zinc-400">Layout</span>
          <div className="flex flex-wrap gap-2">
            {LAYOUT_OPTIONS.map((option) => {
              const active = prefs.layout === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  disabled={isCapturing}
                  onClick={() => onLayoutChange(option.id)}
                  className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
                    active
                      ? 'bg-zinc-100 text-zinc-950'
                      : 'bg-[#18181c] text-zinc-300 border border-white/8 hover:text-white hover:border-white/20'
                  }`}
                >
                  {option.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        {/* Frame Theme selector */}
        <div className="grid grid-cols-1 sm:grid-cols-[110px_1fr] gap-2 sm:gap-4 items-start sm:items-center">
          <span className="text-sm text-zinc-400">Warna Frame</span>
          <div className="flex flex-wrap gap-2">
            {THEME_OPTIONS.map((theme) => {
              const active = prefs.theme === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => onThemeChange(theme.id)}
                  className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white/15 text-white border border-amber-400/70'
                      : 'bg-[#18181c] text-zinc-300 border border-white/8 hover:text-white hover:border-white/20'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-sm border shrink-0"
                    style={{
                      backgroundColor: theme.bg,
                      borderColor: theme.swatchRing,
                    }}
                    aria-hidden="true"
                  />
                  {theme.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Filter selector */}
        <div className="grid grid-cols-1 sm:grid-cols-[110px_1fr] gap-2 sm:gap-4 items-start sm:items-center">
          <span className="text-sm text-zinc-400">Filter Foto</span>
          <div className="flex flex-wrap gap-2">
            {FILTER_OPTIONS.map((item) => {
              const active = prefs.filter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onFilterChange(item.id)}
                  className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-zinc-100 text-zinc-950'
                      : 'bg-[#18181c] text-zinc-300 border border-white/8 hover:text-white hover:border-white/20'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Timer & Quick Camera Toggles */}
        <div className="grid grid-cols-1 sm:grid-cols-[110px_1fr] gap-2 sm:gap-4 items-start sm:items-center">
          <span className="text-sm text-zinc-400">Timer & Opsi</span>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center p-1 rounded-lg bg-[#18181c] border border-white/8">
              {TIMER_OPTIONS.map((sec) => {
                const active = prefs.countdownSeconds === sec;
                return (
                  <button
                    key={sec}
                    type="button"
                    disabled={isCapturing}
                    onClick={() => onCountdownChange(sec)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold tabular-nums transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap ${
                      active
                        ? 'bg-amber-500 text-zinc-950'
                        : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    {sec} dtk
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onToggleMirror}
              aria-pressed={prefs.mirrored}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                prefs.mirrored
                  ? 'bg-white/12 text-white border-white/25'
                  : 'bg-[#18181c] text-zinc-400 border-white/8 hover:text-zinc-200'
              }`}
            >
              <FlipHorizontal2 className="w-3.5 h-3.5" />
              Cermin
            </button>

            <button
              type="button"
              onClick={onToggleGrid}
              aria-pressed={prefs.showGrid}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                prefs.showGrid
                  ? 'bg-white/12 text-white border-white/25'
                  : 'bg-[#18181c] text-zinc-400 border-white/8 hover:text-zinc-200'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              Grid
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              aria-pressed={prefs.soundEnabled}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                prefs.soundEnabled
                  ? 'bg-white/12 text-white border-white/25'
                  : 'bg-[#18181c] text-zinc-400 border-white/8 hover:text-zinc-200'
              }`}
            >
              {prefs.soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5" />
              ) : (
                <VolumeX className="w-3.5 h-3.5" />
              )}
              Suara
            </button>

            {(hasCapturedPhotos || customFrameName) && !isCapturing && (
              <button
                type="button"
                onClick={onClearSession}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium text-zinc-400 hover:text-zinc-100 hover:bg-white/8 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            )}
          </div>
        </div>

        {/* Transparent PNG Frame Overlay row */}
        <div className="grid grid-cols-1 sm:grid-cols-[110px_1fr] gap-2 sm:gap-4 items-start sm:items-center">
          <span className="text-sm text-zinc-400">Frame</span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenFramePicker}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-amber-500/15 border border-amber-400/60 text-amber-300 text-sm font-semibold hover:bg-amber-500/22 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Pilih Frame · {activeFrameName}
            </button>

            <button
              type="button"
              onClick={() => frameInputRef.current?.click()}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                customFrameName
                  ? 'bg-white/15 text-white border-white/30'
                  : 'bg-[#18181c] text-zinc-200 border-white/10 hover:text-white hover:border-white/25'
              }`}
            >
              <ImagePlus className="w-4 h-4" />
              {customFrameName ? 'Ganti PNG' : 'Upload PNG'}
            </button>

            <button
              type="button"
              onClick={onDownloadTemplate}
              title="Unduh file PNG transparan dengan lubang sesuai slot layout aktif untuk diedit di Canva/Figma"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#18181c] border border-white/8 text-xs font-medium text-zinc-300 hover:text-white hover:border-white/20 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Template PNG
            </button>

            {customFrameName && (
              <>
                <button
                  type="button"
                  onClick={onToggleFooterWithOverlay}
                  aria-pressed={showFooterWithOverlay}
                  className={`px-3 py-2 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    showFooterWithOverlay
                      ? 'bg-white/12 text-white border-white/25'
                      : 'bg-[#18181c] text-zinc-400 border-white/8 hover:text-zinc-200'
                  }`}
                >
                  Teks Footer
                </button>
                <button
                  type="button"
                  onClick={onRemoveFrame}
                  title="Hapus frame PNG kustom"
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs font-medium text-zinc-400 hover:text-red-400 hover:bg-white/8 transition-colors cursor-pointer max-w-[180px]"
                >
                  <X className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{customFrameName}</span>
                </button>
              </>
            )}

            <input
              ref={frameInputRef}
              type="file"
              accept="image/png"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  onUploadFrame(file);
                  e.target.value = '';
                }
              }}
            />
          </div>
        </div>

        {/* Custom Frame Caption & Camera Switcher */}
        <div className="grid grid-cols-1 sm:grid-cols-[110px_1fr] gap-2 sm:gap-4 items-start sm:items-center">
          <label htmlFor="custom-caption" className="text-sm text-zinc-400">
            Teks Frame
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              id="custom-caption"
              type="text"
              maxLength={42}
              value={prefs.customCaption}
              onChange={(e) => onCaptionChange(e.target.value)}
              placeholder="Tanggal hari ini (opsional: Wisuda, Ultah, dll.)"
              className="flex-1 px-3.5 py-2 rounded-lg bg-[#18181c] border border-white/10 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/70 focus:outline-none transition-colors"
            />
            {devices.length > 1 && (
              <select
                aria-label="Pilih kamera"
                value={selectedDeviceId}
                onChange={(e) => onDeviceChange(e.target.value)}
                disabled={isCapturing}
                className="px-3 py-2 rounded-lg bg-[#18181c] border border-white/10 text-sm text-zinc-200 focus:border-amber-500/70 focus:outline-none cursor-pointer disabled:opacity-50"
              >
                {devices.map((device, index) => (
                  <option key={device.deviceId} value={device.deviceId}>
                    {device.label || `Kamera ${index + 1}`}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
