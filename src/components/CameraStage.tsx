import { useRef } from 'react';
import type { RefObject } from 'react';
import { CameraOff, RefreshCw, Upload } from 'lucide-react';
import { type FilterId, getFilterOption } from '../types/booth';

interface CameraStageProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  cameraState: 'loading' | 'ready' | 'error';
  cameraError: string | null;
  mirrored: boolean;
  showGrid: boolean;
  filter: FilterId;
  countdown: number | null;
  flashKey: number;
  statusMessage: string;
  isCapturing: boolean;
  remainingSeconds?: number | null;
  totalShotsTaken?: number;
  onRetryCamera: () => void;
  onUploadFiles: (files: FileList) => void;
}

export function CameraStage({
  videoRef,
  cameraState,
  cameraError,
  mirrored,
  showGrid,
  filter,
  countdown,
  flashKey,
  statusMessage,
  isCapturing,
  remainingSeconds = null,
  totalShotsTaken = 0,
  onRetryCamera,
  onUploadFiles,
}: CameraStageProps) {
  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };
  const isLowTime = remainingSeconds !== null && remainingSeconds <= 30;
  const isWarnTime = remainingSeconds !== null && remainingSeconds <= 120 && !isLowTime;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const filterOption = getFilterOption(filter);

  return (
    <div className="relative w-full aspect-[4/3] bg-[#050507] rounded-2xl overflow-hidden border border-white/10">
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{
          filter: filterOption.css,
          transform: mirrored ? 'scaleX(-1)' : 'none',
        }}
        className={`w-full h-full object-cover transition-[transform,opacity] duration-200 ${
          cameraState === 'ready' ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Rule-of-thirds composition grid overlay */}
      {cameraState === 'ready' && showGrid && (
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="absolute top-0 bottom-0 left-1/3 w-px bg-white/25" />
          <div className="absolute top-0 bottom-0 left-2/3 w-px bg-white/25" />
          <div className="absolute left-0 right-0 top-1/3 h-px bg-white/25" />
          <div className="absolute left-0 right-0 top-2/3 h-px bg-white/25" />
        </div>
      )}

      {/* Subtle corner viewfinder framing guides */}
      {cameraState === 'ready' && (
        <div className="pointer-events-none absolute inset-5" aria-hidden="true">
          <span className="absolute top-0 left-0 w-5 h-5 border-t border-l border-white/35" />
          <span className="absolute top-0 right-0 w-5 h-5 border-t border-r border-white/35" />
          <span className="absolute bottom-0 left-0 w-5 h-5 border-b border-l border-white/35" />
          <span className="absolute bottom-0 right-0 w-5 h-5 border-b border-r border-white/35" />
        </div>
      )}

      {/* Loading state */}
      {cameraState === 'loading' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 px-6 text-center bg-[#09090b]">
          <RefreshCw className="w-6 h-6 text-amber-400 animate-spin" />
          <p className="text-sm font-medium text-zinc-200">Menghubungkan ke kamera…</p>
          <p className="text-xs text-zinc-400 max-w-xs">
            Izinkan akses kamera pada browser untuk mulai mengambil foto.
          </p>
        </div>
      )}

      {/* Camera unavailable / denied fallback with real upload option */}
      {cameraState === 'error' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-5 px-8 text-center bg-[#0c0c0f]">
          <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
            <CameraOff className="w-6 h-6 text-zinc-300" />
          </div>
          <div className="space-y-1.5 max-w-md">
            <h2 className="text-lg font-semibold text-zinc-100 font-[var(--font-display)]">
              Kamera belum aktif
            </h2>
            <p className="text-sm text-zinc-400 leading-relaxed">
              {cameraError ||
                'Tidak dapat mengakses webcam. Periksa izin kamera atau unggah foto langsung dari perangkat Anda.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={onRetryCamera}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 text-zinc-950 text-sm font-semibold hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Coba Lagi
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white/10 text-zinc-100 text-sm font-medium hover:bg-white/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              Unggah Foto
            </button>
          </div>
        </div>
      )}

      {/* Hidden file input for fallback upload */}
      <input
        ref={fileInputRef}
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

      {/* Countdown overlay */}
      {countdown !== null && (
        <div
          className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35"
          aria-live="assertive"
        >
          <span
            key={countdown}
            className="animate-countdown-pop font-[var(--font-display)] text-[clamp(5.5rem,14vw,9.5rem)] font-extrabold leading-none text-white tabular-nums drop-shadow-[0_12px_36px_rgba(0,0,0,0.85)]"
          >
            {countdown}
          </span>
        </div>
      )}

      {/* Camera shutter flash burst */}
      {flashKey > 0 && (
        <div
          key={flashKey}
          className="pointer-events-none absolute inset-0 bg-white animate-flash-burst"
          aria-hidden="true"
        />
      )}

      {/* Top scrim timer & shot count (clean unboxed text) */}
      {cameraState === 'ready' && (remainingSeconds !== null || totalShotsTaken > 0) && (
        <div className="pointer-events-none absolute inset-x-0 top-0 px-5 pt-4 pb-10 bg-gradient-to-b from-black/75 via-black/30 to-transparent flex items-start justify-between gap-4">
          {remainingSeconds !== null ? (
            <span
              className={`font-mono text-sm font-semibold tabular-nums tracking-wider ${
                isLowTime
                  ? 'text-red-400'
                  : isWarnTime
                    ? 'text-amber-400'
                    : 'text-zinc-100'
              }`}
            >
              Sisa waktu {formatTimer(remainingSeconds)}
            </span>
          ) : (
            <span />
          )}
          {totalShotsTaken > 0 && (
            <span className="font-mono text-xs font-medium text-zinc-200 tabular-nums whitespace-nowrap">
              {totalShotsTaken} foto tersimpan
            </span>
          )}
        </div>
      )}

      {/* Bottom scrim status line (clean unboxed text over scrim) */}
      {cameraState === 'ready' && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 px-5 pt-12 pb-4 bg-gradient-to-t from-black/80 via-black/35 to-transparent flex items-end justify-between gap-4">
          <p className="text-sm font-medium text-zinc-100 tracking-wide">
            {statusMessage}
          </p>
          {isCapturing && (
            <span className="text-xs font-mono text-amber-400 tabular-nums whitespace-nowrap shrink-0">
              REC
            </span>
          )}
        </div>
      )}
    </div>
  );
}
