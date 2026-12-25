import { Trash2 } from 'lucide-react';
import { type FilterId, getFilterOption } from '../types/booth';

export interface SessionShotItem {
  id: string;
  thumbUrl: string;
}

interface SessionRollProps {
  shots: SessionShotItem[];
  selectedIds: (string | null)[];
  totalSlots: number;
  filter: FilterId;
  onToggleShotInStrip: (shotId: string) => void;
  onDeleteShot: (shotId: string) => void;
}

export function SessionRoll({
  shots,
  selectedIds,
  totalSlots,
  filter,
  onToggleShotInStrip,
  onDeleteShot,
}: SessionRollProps) {
  if (shots.length === 0) return null;
  const filterCss = getFilterOption(filter).css;

  return (
    <div className="pt-4 border-t border-white/8 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-zinc-300 tabular-nums">
          Rol Foto Sesi · {shots.length} foto diambil (bebas tanpa batas)
        </p>
        <p className="text-xs text-zinc-500">
          Klik foto untuk memilih {totalSlots} foto terbaik ke dalam photostrip
        </p>
      </div>

      <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
        {shots.map((shot, idx) => {
          const slotIndex = selectedIds.findIndex((id) => id === shot.id);
          const isSelected = slotIndex !== -1;

          return (
            <div
              key={shot.id}
              className={`group relative shrink-0 w-28 sm:w-32 aspect-[4/3] rounded-xl overflow-hidden bg-[#18181c] border transition-all snap-start ${
                isSelected
                  ? 'border-amber-400 ring-1 ring-amber-400/50'
                  : 'border-white/10 hover:border-white/25'
              }`}
            >
              <button
                type="button"
                onClick={() => onToggleShotInStrip(shot.id)}
                title={
                  isSelected
                    ? `Hapus dari slot ${slotIndex + 1} photostrip`
                    : 'Masukkan ke photostrip'
                }
                className="w-full h-full cursor-pointer block"
              >
                <img
                  src={shot.thumbUrl}
                  alt={`Jepretan ${idx + 1}`}
                  style={{ filter: filterCss }}
                  className="w-full h-full object-cover"
                />
              </button>

              <span className="pointer-events-none absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-black/70 text-[10px] font-mono text-zinc-200 tabular-nums">
                #{idx + 1}
              </span>

              {isSelected && (
                <span className="pointer-events-none absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-amber-500 text-zinc-950 text-[10px] font-bold tabular-nums">
                  Strip {slotIndex + 1}
                </span>
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteShot(shot.id);
                }}
                title="Hapus foto ini dari rol"
                className="absolute top-1.5 right-1.5 p-1 rounded-md bg-black/70 text-zinc-300 opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-red-400 transition-opacity cursor-pointer"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
