import { useEffect, useState } from 'react';
import { Camera, Download, Printer, Trash2, X } from 'lucide-react';
import {
  type SavedStrip,
  getFilterOption,
  getLayoutOption,
  getThemeOption,
} from '../types/booth';

interface GalleryViewProps {
  strips: SavedStrip[];
  onDeleteStrip: (id: string) => void;
  onClearAll: () => void;
  onPrintDataUrl: (dataUrl: string) => void;
  onGoToStudio: () => void;
}

export function GalleryView({
  strips,
  onDeleteStrip,
  onClearAll,
  onPrintDataUrl,
  onGoToStudio,
}: GalleryViewProps) {
  const [selectedStrip, setSelectedStrip] = useState<SavedStrip | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!selectedStrip) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSelectedStrip(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedStrip]);

  const downloadStrip = (strip: SavedStrip) => {
    const link = document.createElement('a');
    link.download = `Zufa-Studio-${strip.id}.png`;
    link.href = strip.imageDataUrl;
    link.click();
  };

  const formatTimestamp = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <section className="max-w-7xl mx-auto px-5 md:px-8 py-8 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-white/8">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-zinc-100 font-[var(--font-display)]">
            Galeri Sesi
          </h1>
          <p className="text-sm text-zinc-400 mt-1 tabular-nums">
            {strips.length} foto tersimpan di browser ini · Tidak diunggah ke server
          </p>
        </div>

        {strips.length > 0 && (
          <div className="flex items-center gap-2.5">
            {confirmClear ? (
              <>
                <span className="text-xs text-zinc-400">Hapus semua?</span>
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                  }}
                  className="px-3.5 py-2 rounded-lg bg-red-500/90 text-white text-xs font-semibold hover:bg-red-500 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Ya, Hapus
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="px-3.5 py-2 rounded-lg bg-white/10 text-zinc-200 text-xs font-medium hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
                >
                  Batal
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#141417] border border-white/10 text-zinc-300 text-xs font-medium hover:text-white hover:border-white/20 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Kosongkan Galeri
              </button>
            )}
          </div>
        )}
      </div>

      {strips.length === 0 ? (
        <div className="rounded-2xl bg-[#141417] border border-white/8 px-6 py-20 text-center flex flex-col items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
            <Camera className="w-6 h-6 text-zinc-300" />
          </div>
          <div className="space-y-1 max-w-sm">
            <h2 className="text-lg font-semibold text-zinc-100 font-[var(--font-display)]">
              Belum ada foto tersimpan
            </h2>
            <p className="text-sm text-zinc-400">
              Mulai sesi foto di Studio lalu tekan Simpan ke Galeri Lokal untuk melihat koleksi di sini.
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToStudio}
            className="mt-1 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 text-zinc-950 text-sm font-semibold hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap"
          >
            Buka Studio
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {strips.map((strip) => {
            const layoutLabel = getLayoutOption(strip.layout).shortLabel;
            const filterLabel = getFilterOption(strip.filter).label;
            const themeLabel = getThemeOption(strip.theme).label;

            return (
              <article
                key={strip.id}
                className="group rounded-2xl bg-[#141417] border border-white/8 overflow-hidden flex flex-col hover:border-white/20 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => setSelectedStrip(strip)}
                  className="w-full bg-[#09090b] p-5 flex items-center justify-center aspect-[3/4] cursor-pointer focus-visible:outline-amber-500"
                >
                  <img
                    src={strip.imageDataUrl}
                    alt={`Foto ${layoutLabel} ${strip.caption || ''}`}
                    className="max-h-full max-w-full w-auto h-auto object-contain rounded-sm shadow-[0_12px_30px_rgba(0,0,0,0.55)] group-hover:scale-[1.02] transition-transform duration-200"
                  />
                </button>

                <div className="p-4 flex items-end justify-between gap-3 border-t border-white/8">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-zinc-100 truncate">
                      {strip.caption || 'Zufa Studio'}
                    </p>
                    <p className="text-xs text-zinc-400 mt-0.5 truncate">
                      {layoutLabel} · {themeLabel} · {filterLabel}
                    </p>
                    <p className="text-[11px] text-zinc-500 mt-1 tabular-nums">
                      {formatTimestamp(strip.createdAt)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => downloadStrip(strip)}
                      title="Unduh foto"
                      className="p-2 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/8 transition-colors cursor-pointer"
                    >
                      <Download className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteStrip(strip.id)}
                      title="Hapus foto"
                      className="p-2 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-white/8 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Fullscreen Lightbox Modal */}
      {selectedStrip && (
        <div
          className="fixed inset-0 z-50 bg-black/88 backdrop-blur-sm flex items-center justify-center p-4 md:p-8"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedStrip(null)}
        >
          <div
            className="relative max-w-4xl w-full max-h-[92vh] rounded-2xl bg-[#141417] border border-white/12 p-5 md:p-6 flex flex-col md:flex-row gap-6 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedStrip(null)}
              aria-label="Tutup pratinjau"
              className="absolute top-4 right-4 p-2 rounded-lg bg-white/8 text-zinc-200 hover:bg-white/15 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex-1 bg-[#09090b] rounded-xl p-4 flex items-center justify-center min-h-[280px] max-h-[76vh]">
              <img
                src={selectedStrip.imageDataUrl}
                alt="Pratinjau foto tersimpan"
                className="max-h-[70vh] max-w-full w-auto h-auto object-contain rounded-sm"
              />
            </div>

            <div className="md:w-64 shrink-0 flex flex-col justify-between gap-6 pt-2 md:pt-8">
              <div className="space-y-3">
                <h3 className="text-xl font-bold text-zinc-100 font-[var(--font-display)]">
                  {selectedStrip.caption || 'Zufa Studio'}
                </h3>
                <div className="space-y-1.5 text-sm text-zinc-400">
                  <p>Layout: {getLayoutOption(selectedStrip.layout).label}</p>
                  <p>Frame: {getThemeOption(selectedStrip.theme).label}</p>
                  <p>Filter: {getFilterOption(selectedStrip.filter).label}</p>
                  <p className="text-xs text-zinc-500 pt-1 tabular-nums">
                    {formatTimestamp(selectedStrip.createdAt)}
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => downloadStrip(selectedStrip)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-zinc-100 text-zinc-950 text-sm font-semibold hover:bg-white transition-colors cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Unduh PNG
                </button>
                <button
                  type="button"
                  onClick={() => onPrintDataUrl(selectedStrip.imageDataUrl)}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#1e1e24] border border-white/10 text-zinc-100 text-sm font-semibold hover:bg-[#27272f] transition-colors cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  Cetak Foto
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteStrip(selectedStrip.id);
                    setSelectedStrip(null);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-zinc-400 hover:text-red-400 hover:bg-white/5 text-sm font-medium transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                  Hapus dari Galeri
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
