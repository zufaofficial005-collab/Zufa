import type { RefObject } from 'react';
import { Bookmark, Check, Download, Printer, QrCode } from 'lucide-react';
import {
  FRAME_STYLE_OPTIONS,
  type FrameStyleId,
  type LayoutId,
  type PrintFormatId,
  getLayoutOption,
  isStripLayout,
} from '../types/booth';

interface PreviewPanelProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  layout: LayoutId;
  frameStyle: FrameStyleId;
  printFormat: PrintFormatId;
  capturedCount: number;
  totalSessionShots: number;
  hasAnyPhoto: boolean;
  isSavedCurrent: boolean;
  customFrameName: string | null;
  onFrameStyleChange: (style: FrameStyleId) => void;
  onPrintFormatChange: (format: PrintFormatId) => void;
  onRemoveFrame: () => void;
  onDownload: () => void;
  onPrint: () => void;
  onSaveToGallery: () => void;
  onFinishToQr: () => void;
}

export function PreviewPanel({
  canvasRef,
  layout,
  frameStyle,
  printFormat,
  capturedCount,
  totalSessionShots,
  hasAnyPhoto,
  isSavedCurrent,
  customFrameName,
  onFrameStyleChange,
  onPrintFormatChange,
  onRemoveFrame,
  onDownload,
  onPrint,
  onSaveToGallery,
  onFinishToQr,
}: PreviewPanelProps) {
  const layoutInfo = getLayoutOption(layout);
  const stripMode = isStripLayout(layout);

  return (
    <aside className="flex flex-col justify-between gap-5 rounded-2xl bg-[#141417] border border-white/8 p-5 lg:sticky lg:top-6">
      {/* Header row with quiet metadata */}
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-zinc-100 font-[var(--font-display)]">
            Pratinjau Cetak
          </h2>
          <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
            {layoutInfo.label} · {capturedCount}/{layoutInfo.shots} foto · {layoutInfo.printHint}
          </p>
          {customFrameName && (
            <div className="flex items-center gap-2 mt-1 text-xs text-amber-400">
              <span className="truncate max-w-[200px]">Overlay: {customFrameName}</span>
              <span aria-hidden="true" className="text-zinc-600">·</span>
              <button
                type="button"
                onClick={onRemoveFrame}
                className="text-zinc-400 hover:text-zinc-100 underline underline-offset-2 cursor-pointer whitespace-nowrap"
              >
                Lepas
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Format Cetak (1 Strip vs 2 Strip 4R) for strip layouts */}
      {stripMode && (
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-zinc-400">Susunan Cetak</span>
          <div className="inline-flex items-center p-1 rounded-lg bg-[#0b0b0d] border border-white/8">
            <button
              type="button"
              onClick={() => onPrintFormatChange('single-strip')}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                printFormat === 'single-strip'
                  ? 'bg-amber-500 text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              1 Strip
            </button>
            <button
              type="button"
              onClick={() => onPrintFormatChange('dual-4r')}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                printFormat === 'dual-4r'
                  ? 'bg-amber-500 text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              2 Strip 4R
            </button>
          </div>
        </div>
      )}

      {/* Frame typography selector */}
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/8">
        <span className="text-xs text-zinc-400">Gaya Tipografi</span>
        <div className="inline-flex items-center p-1 rounded-lg bg-[#0b0b0d] border border-white/8">
          {FRAME_STYLE_OPTIONS.map((option) => {
            const active = frameStyle === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onFrameStyleChange(option.id)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-white/15 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Crisp centered canvas preview stage */}
      <div className="flex-1 flex items-center justify-center rounded-xl bg-[#09090b] px-4 py-6 min-h-[380px]">
        <canvas
          ref={canvasRef}
          className="max-h-[480px] max-w-full w-auto h-auto rounded-sm shadow-[0_20px_50px_rgba(0,0,0,0.65)]"
        />
      </div>

      {/* Export Actions */}
      <div className="space-y-2.5">
        <button
          type="button"
          onClick={onFinishToQr}
          disabled={totalSessionShots === 0 && !hasAnyPhoto}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl bg-amber-500 text-zinc-950 text-sm font-bold hover:bg-amber-400 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
        >
          <QrCode className="w-4 h-4" />
          Selesai & Kode QR ({totalSessionShots} foto)
        </button>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onDownload}
            disabled={!hasAnyPhoto}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-zinc-100 text-zinc-950 text-sm font-semibold hover:bg-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Unduh PNG
          </button>

          <button
            type="button"
            onClick={onPrint}
            disabled={!hasAnyPhoto}
            className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#1e1e24] border border-white/10 text-zinc-100 text-sm font-semibold hover:bg-[#27272f] transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            Cetak Foto
          </button>
        </div>

        <button
          type="button"
          onClick={onSaveToGallery}
          disabled={!hasAnyPhoto || isSavedCurrent}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-transparent border border-white/10 text-zinc-300 text-sm font-medium hover:text-white hover:bg-white/5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap"
        >
          {isSavedCurrent ? (
            <>
              <Check className="w-4 h-4 text-amber-400" />
              Tersimpan di Galeri
            </>
          ) : (
            <>
              <Bookmark className="w-4 h-4" />
              Simpan ke Galeri Lokal
            </>
          )}
        </button>
      </div>
    </aside>
  );
}
