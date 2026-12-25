import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  type LayoutId,
  type PrintFormatId,
  getLayoutOption,
  isStripLayout,
} from '../types/booth';
import {
  BUILT_IN_FRAMES,
  FRAME_CATEGORIES,
  type CustomSavedFrame,
  type FrameCategory,
  type FrameTemplate,
  type FrameTemplateId,
} from '../types/frames';
import { formatRupiah } from '../types/payment';
import { renderPhotoFrame } from '../utils/canvasRenderer';
import { loadImageFromDataUrl } from '../utils/frameStorage';

interface FramePickerViewProps {
  layout: LayoutId;
  printFormat: PrintFormatId;
  paidAmount?: number | null;
  activeTemplateId: FrameTemplateId;
  activeCustomFrameId: string | null;
  customFrames: CustomSavedFrame[];
  mode: 'post-payment' | 'browse';
  onPrintFormatChange: (format: PrintFormatId) => void;
  onSelectBuiltIn: (template: FrameTemplate) => void;
  onSelectCustom: (frame: CustomSavedFrame) => void;
  onContinue: () => void;
  onClose?: () => void;
}

function BuiltInFrameCard({
  template,
  layout,
  printFormat,
  selected,
  onClick,
}: {
  template: FrameTemplate;
  layout: LayoutId;
  printFormat: PrintFormatId;
  selected: boolean;
  onClick: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!canvasRef.current) return;
    renderPhotoFrame(canvasRef.current, {
      layout,
      theme: template.theme,
      filter: 'normal',
      frameStyle: template.frameStyle,
      printFormat,
      frameTemplateId: template.id,
      photos: [],
      customCaption: '',
    });
  }, [layout, printFormat, template]);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group shrink-0 snap-start w-[224px] sm:w-[244px] md:w-[260px] text-left rounded-2xl border overflow-hidden flex flex-col transition-all cursor-pointer ${
        selected
          ? 'bg-[#1a1a20] border-amber-400 ring-1 ring-amber-400/50'
          : 'bg-[#141417] border-white/8 hover:border-white/25'
      }`}
    >
      <div className="relative w-full aspect-[3/4] bg-[#09090b] p-5 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          className="max-h-full max-w-full w-auto h-auto rounded-sm shadow-[0_12px_28px_rgba(0,0,0,0.55)] group-hover:scale-[1.02] transition-transform duration-200"
        />
        {selected && (
          <span
            className="absolute top-3 right-3 w-7 h-7 rounded-full bg-amber-500 text-zinc-950 flex items-center justify-center shadow-lg"
            aria-label="Dipilih"
          >
            <Check className="w-4 h-4 stroke-[3]" />
          </span>
        )}
      </div>

      <div className="px-4 py-3.5 border-t border-white/8 w-full">
        <p className="text-sm font-semibold text-zinc-100 truncate">{template.name}</p>
        <p className="text-xs text-zinc-400 mt-0.5 truncate">{template.subtitle}</p>
      </div>
    </button>
  );
}

function CustomFrameCard({
  frame,
  layout,
  printFormat,
  selected,
  onClick,
}: {
  frame: CustomSavedFrame;
  layout: LayoutId;
  printFormat: PrintFormatId;
  selected: boolean;
  onClick: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let active = true;
    void loadImageFromDataUrl(frame.dataUrl)
      .then((img) => {
        if (!active || !canvasRef.current) return;
        renderPhotoFrame(canvasRef.current, {
          layout,
          theme: 'white',
          filter: 'normal',
          frameStyle: 'classic',
          printFormat,
          photos: [],
          customCaption: '',
          customFrameOverlay: img,
          showFooterWithOverlay: false,
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [frame.dataUrl, layout, printFormat]);

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group shrink-0 snap-start w-[224px] sm:w-[244px] md:w-[260px] text-left rounded-2xl border overflow-hidden flex flex-col transition-all cursor-pointer ${
        selected
          ? 'bg-[#1a1a20] border-amber-400 ring-1 ring-amber-400/50'
          : 'bg-[#141417] border-white/8 hover:border-white/25'
      }`}
    >
      <div className="relative w-full aspect-[3/4] bg-[#09090b] p-5 flex items-center justify-center">
        <canvas
          ref={canvasRef}
          className="max-h-full max-w-full w-auto h-auto rounded-sm shadow-[0_12px_28px_rgba(0,0,0,0.55)] group-hover:scale-[1.02] transition-transform duration-200"
        />
        {selected && (
          <span
            className="absolute top-3 right-3 w-7 h-7 rounded-full bg-amber-500 text-zinc-950 flex items-center justify-center shadow-lg"
            aria-label="Dipilih"
          >
            <Check className="w-4 h-4 stroke-[3]" />
          </span>
        )}
      </div>

      <div className="px-4 py-3.5 border-t border-white/8 w-full">
        <p className="text-sm font-semibold text-zinc-100 truncate">{frame.name}</p>
        <p className="text-xs text-zinc-400 mt-0.5 truncate">
          Frame PNG ·{' '}
          {frame.layoutHint === 'any'
            ? 'Semua layout'
            : getLayoutOption(frame.layoutHint).shortLabel}
        </p>
      </div>
    </button>
  );
}

export function FramePickerView({
  layout,
  printFormat,
  paidAmount = null,
  activeTemplateId,
  activeCustomFrameId,
  customFrames,
  mode,
  onPrintFormatChange,
  onSelectBuiltIn,
  onSelectCustom,
  onContinue,
  onClose,
}: FramePickerViewProps) {
  const [category, setCategory] = useState<FrameCategory>('all');
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const trackRef = useRef<HTMLDivElement | null>(null);

  const layoutInfo = getLayoutOption(layout);
  const supportsDual4R = isStripLayout(layout);

  // Show matching custom frames first (exact layout match or 'any'), then others
  const sortedCustomFrames = useMemo(() => {
    const exactOrAny = customFrames.filter(
      (f) => f.layoutHint === layout || f.layoutHint === 'any'
    );
    const others = customFrames.filter(
      (f) => f.layoutHint !== layout && f.layoutHint !== 'any'
    );
    return [...exactOrAny, ...others];
  }, [customFrames, layout]);

  const visibleBuiltIns =
    category === 'all'
      ? BUILT_IN_FRAMES
      : category === 'kustom'
        ? []
        : BUILT_IN_FRAMES.filter((f) => f.category === category);

  const visibleCustomFrames =
    category === 'all' || category === 'kustom' ? sortedCustomFrames : [];

  const totalVisible = visibleBuiltIns.length + visibleCustomFrames.length;

  const activeName = activeCustomFrameId
    ? customFrames.find((f) => f.id === activeCustomFrameId)?.name ?? 'Frame Kustom'
    : BUILT_IN_FRAMES.find((f) => f.id === activeTemplateId)?.name ?? 'Putih Klasik';

  const updateScrollButtons = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  }, []);

  useEffect(() => {
    const el = trackRef.current;
    if (el) {
      el.scrollTo({ left: 0, behavior: 'auto' });
    }
    const timer = window.setTimeout(updateScrollButtons, 60);
    return () => window.clearTimeout(timer);
  }, [category, totalVisible, updateScrollButtons]);

  useEffect(() => {
    updateScrollButtons();
    window.addEventListener('resize', updateScrollButtons);
    return () => window.removeEventListener('resize', updateScrollButtons);
  }, [updateScrollButtons]);

  const scrollTrack = (direction: 'left' | 'right') => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(260, Math.round(el.clientWidth * 0.72));
    el.scrollBy({
      left: direction === 'left' ? -step : step,
      behavior: 'smooth',
    });
  };

  return (
    <section className="max-w-7xl mx-auto px-5 md:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 border-b border-white/8">
        <div className="space-y-1.5">
          {mode === 'post-payment' && (
            <p className="text-xs font-semibold text-amber-400 tabular-nums">
              Pembayaran dikonfirmasi · {layoutInfo.label}
              {paidAmount !== null && paidAmount > 0 ? ` · ${formatRupiah(paidAmount)}` : ''}
            </p>
          )}
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-zinc-100 font-[var(--font-display)]">
            Pilih Frame Foto
          </h1>
          <p className="text-sm text-zinc-400">
            Geser ke kiri atau kanan untuk melihat semua desain frame sebelum mulai berpose.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#141417] border border-white/10 text-zinc-300 text-sm font-medium hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <X className="w-4 h-4" />
              Tutup
            </button>
          )}
          <button
            type="button"
            onClick={onContinue}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-amber-500 text-zinc-950 text-sm font-bold hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>
              {mode === 'post-payment' ? 'Pakai Frame & Mulai Foto' : 'Gunakan Frame Ini'}
            </span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Format Cetak Selector: 1 Strip Memanjang vs 2 Strip di Kertas 4R */}
      {supportsDual4R && (
        <div className="rounded-2xl bg-[#141417] border border-white/8 p-4 md:p-5 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-zinc-100 font-[var(--font-display)]">
              Pilih Susunan Strip & Ukuran Kertas
            </h2>
            <span className="text-xs text-zinc-400">Pratinjau frame otomatis menyesuaikan</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onPrintFormatChange('single-strip')}
              className={`text-left px-4 py-3.5 rounded-xl border transition-colors flex items-center justify-between gap-4 cursor-pointer ${
                printFormat === 'single-strip'
                  ? 'bg-amber-500/14 border-amber-400 text-white'
                  : 'bg-[#1a1a1f] border-white/8 text-zinc-300 hover:border-white/25'
              }`}
            >
              <div>
                <p className="text-sm font-semibold">1 Strip Memanjang</p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Tampilan tunggal memanjang ke bawah (rasio 2×6 inci)
                </p>
              </div>
              {printFormat === 'single-strip' && (
                <Check className="w-4 h-4 text-amber-400 shrink-0" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onPrintFormatChange('dual-4r')}
              className={`text-left px-4 py-3.5 rounded-xl border transition-colors flex items-center justify-between gap-4 cursor-pointer ${
                printFormat === 'dual-4r'
                  ? 'bg-amber-500/14 border-amber-400 text-white'
                  : 'bg-[#1a1a1f] border-white/8 text-zinc-300 hover:border-white/25'
              }`}
            >
              <div>
                <p className="text-sm font-semibold">2 Strip di Kertas 4R</p>
                <p className="text-xs text-zinc-400 mt-0.5">
                  2 strip kembar berdampingan dengan garis potong (1200×1800 px)
                </p>
              </div>
              {printFormat === 'dual-4r' && (
                <Check className="w-4 h-4 text-amber-400 shrink-0" />
              )}
            </button>
          </div>
        </div>
      )}

      {/* Category Filter + Selected Info + Carousel Arrows */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#141417] border border-white/8 self-start">
          {FRAME_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            const count =
              cat.id === 'kustom'
                ? customFrames.length
                : cat.id === 'all'
                  ? BUILT_IN_FRAMES.length + customFrames.length
                  : BUILT_IN_FRAMES.filter((f) => f.category === cat.id).length;

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                  active ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {cat.label} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between lg:justify-end gap-4">
          <p className="text-xs text-zinc-400 truncate">
            Terpilih: <span className="text-zinc-100 font-semibold">{activeName}</span>
          </p>

          {totalVisible > 0 && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={!canScrollLeft}
                onClick={() => scrollTrack('left')}
                aria-label="Geser frame ke kiri"
                className="w-9 h-9 rounded-lg bg-[#141417] border border-white/12 text-zinc-100 flex items-center justify-center hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={!canScrollRight}
                onClick={() => scrollTrack('right')}
                aria-label="Geser frame ke kanan"
                className="w-9 h-9 rounded-lg bg-[#141417] border border-white/12 text-zinc-100 flex items-center justify-center hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Horizontal Swipeable Frame Track */}
      {totalVisible === 0 ? (
        <div className="rounded-2xl bg-[#141417] border border-white/8 px-6 py-16 text-center space-y-2">
          <p className="text-base font-semibold text-zinc-100">Belum ada frame kustom PNG</p>
          <p className="text-sm text-zinc-400">
            Pemilik studio dapat menambahkan hingga 20 frame PNG per jenis strip di menu Kasir.
          </p>
        </div>
      ) : (
        <div className="relative">
          <div
            ref={trackRef}
            onScroll={updateScrollButtons}
            className="flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-4 pt-1 px-0.5"
          >
            {visibleCustomFrames.map((frame) => (
              <CustomFrameCard
                key={frame.id}
                frame={frame}
                layout={layout}
                printFormat={printFormat}
                selected={activeCustomFrameId === frame.id}
                onClick={() => onSelectCustom(frame)}
              />
            ))}

            {visibleBuiltIns.map((template) => (
              <BuiltInFrameCard
                key={template.id}
                template={template}
                layout={layout}
                printFormat={printFormat}
                selected={!activeCustomFrameId && activeTemplateId === template.id}
                onClick={() => onSelectBuiltIn(template)}
              />
            ))}
          </div>

          <p className="text-[11px] text-zinc-500 mt-1 text-right">
            Geser ke kiri / kanan atau klik tombol panah · {totalVisible} frame tersedia
          </p>
        </div>
      )}

      {/* Bottom confirmation bar */}
      <div className="pt-4 border-t border-white/8 flex flex-col sm:flex-row items-center justify-between gap-4">
        <p className="text-xs text-zinc-400">
          Layout aktif: <span className="text-zinc-200 font-medium">{layoutInfo.label}</span> ·{' '}
          {layoutInfo.shots} foto · {layoutInfo.printHint}
        </p>
        <button
          type="button"
          onClick={onContinue}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-amber-500 text-zinc-950 text-sm font-bold hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>
            {mode === 'post-payment'
              ? `Mulai Foto dengan "${activeName}"`
              : `Terapkan "${activeName}"`}
          </span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </section>
  );
}
