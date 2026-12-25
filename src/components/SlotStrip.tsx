import { useRef } from 'react';
import { Camera, Upload } from 'lucide-react';
import { type FilterId, getFilterOption } from '../types/booth';

interface SlotStripProps {
  totalShots: number;
  thumbnails: (string | null)[];
  filter: FilterId;
  activeSlotIndex: number | null;
  cameraReady: boolean;
  isCapturing: boolean;
  onRetakeSlot: (slotIndex: number) => void;
  onUploadToSlot: (slotIndex: number, file: File) => void;
}

export function SlotStrip({
  totalShots,
  thumbnails,
  filter,
  activeSlotIndex,
  cameraReady,
  isCapturing,
  onRetakeSlot,
  onUploadToSlot,
}: SlotStripProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingSlotRef = useRef<number>(0);
  const filterCss = getFilterOption(filter).css;

  const hasAnyPhoto = thumbnails.some(Boolean);
  if (!hasAnyPhoto && activeSlotIndex === null) {
    return null;
  }

  return (
    <div className="pt-4 border-t border-white/8">
      <div className="flex items-center justify-between gap-4 mb-3">
        <p className="text-xs font-medium text-zinc-400">
          Hasil per jepretan · Klik slot untuk foto ulang atau ganti gambar
        </p>
      </div>

      <div
        className={`grid gap-3 ${
          totalShots === 6 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'
        }`}
      >
        {Array.from({ length: totalShots }).map((_, index) => {
          const thumb = thumbnails[index] ?? null;
          const isActive = activeSlotIndex === index;

          return (
            <div
              key={index}
              className={`group relative aspect-[4/3] rounded-xl overflow-hidden bg-[#18181c] border transition-colors ${
                isActive ? 'border-amber-500' : 'border-white/10 hover:border-white/25'
              }`}
            >
              {thumb ? (
                <img
                  src={thumb}
                  alt={`Foto ${index + 1}`}
                  style={{ filter: filterCss }}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs font-mono text-zinc-500 tabular-nums">
                  0{index + 1}
                </div>
              )}

              {/* Subtle index label */}
              <span className="pointer-events-none absolute top-2 left-2 text-[11px] font-mono font-medium text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] tabular-nums">
                0{index + 1}
              </span>

              {/* Hover / focus actions */}
              {!isCapturing && (
                <div className="absolute inset-0 bg-black/65 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center justify-center gap-2">
                  {cameraReady && (
                    <button
                      type="button"
                      onClick={() => onRetakeSlot(index)}
                      title={`Foto ulang slot ${index + 1}`}
                      className="p-2 rounded-lg bg-amber-500 text-zinc-950 hover:bg-amber-400 transition-colors cursor-pointer"
                    >
                      <Camera className="w-4 h-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      pendingSlotRef.current = index;
                      fileInputRef.current?.click();
                    }}
                    title={`Unggah foto untuk slot ${index + 1}`}
                    className="p-2 rounded-lg bg-white/15 text-white hover:bg-white/25 transition-colors cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            onUploadToSlot(pendingSlotRef.current, file);
            e.target.value = '';
          }
        }}
      />
    </div>
  );
}
