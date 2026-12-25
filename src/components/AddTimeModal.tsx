import { useEffect, useState } from 'react';
import { Clock, KeyRound, QrCode, X } from 'lucide-react';
import {
  DEFAULT_CASHIER_PIN,
  type AddTimeOption,
  type PaymentConfig,
  formatRupiah,
} from '../types/payment';

interface AddTimeModalProps {
  open: boolean;
  config: PaymentConfig;
  remainingSeconds: number | null;
  onConfirmAddTime: (pkg: AddTimeOption) => void;
  onClose: () => void;
}

export function AddTimeModal({
  open,
  config,
  remainingSeconds,
  onConfirmAddTime,
  onClose,
}: AddTimeModalProps) {
  const packages = config.addTimePackages;
  const [selectedMinutes, setSelectedMinutes] = useState<3 | 5 | 10>(3);
  const [pinInput, setPinInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPinInput('');
    setErrorMsg(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, open]);

  if (!open) return null;

  const selectedPkg =
    packages.find((p) => p.minutes === selectedMinutes) ?? packages[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (config.enabled && pinInput.trim() !== config.pin) {
      setErrorMsg('PIN kasir salah. Periksa kembali lalu coba lagi.');
      return;
    }
    setErrorMsg(null);
    setPinInput('');
    onConfirmAddTime(selectedPkg);
  };

  const formatTimer = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/82 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Tambah waktu sesi foto"
      onClick={onClose}
    >
      <div
        className="relative max-w-lg w-full rounded-2xl bg-[#141417] border border-white/12 p-5 md:p-6 space-y-5 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup"
          className="absolute top-4 right-4 p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="space-y-1 pr-8">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 tabular-nums">
            <Clock className="w-3.5 h-3.5" />
            <span>
              {remainingSeconds !== null && remainingSeconds > 0
                ? `Sisa waktu saat ini: ${formatTimer(remainingSeconds)}`
                : 'Waktu sesi habis'}
            </span>
          </div>
          <h2 className="text-xl font-bold text-zinc-100 font-[var(--font-display)]">
            Tambah Waktu (Add Time)
          </h2>
          <p className="text-xs text-zinc-400">
            Pilih tambahan durasi foto. Foto yang sudah diambil sebelumnya tetap tersimpan di rol sesi.
          </p>
        </div>

        {/* Add-Time Options */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {packages.map((pkg) => {
            const active = selectedPkg.minutes === pkg.minutes;
            return (
              <button
                key={pkg.minutes}
                type="button"
                onClick={() => {
                  setSelectedMinutes(pkg.minutes);
                  setErrorMsg(null);
                }}
                className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-amber-500/14 border-amber-400 text-white'
                    : 'bg-[#1a1a1f] border-white/8 text-zinc-300 hover:border-white/25'
                }`}
              >
                <p className="text-base font-bold font-[var(--font-display)] tabular-nums">
                  +{pkg.minutes} menit
                </p>
                <p className="text-xs font-semibold text-amber-400 mt-1 tabular-nums">
                  {formatRupiah(pkg.price)}
                </p>
              </button>
            );
          })}
        </div>

        {/* QRIS Preview if payment lock is ON */}
        {config.enabled && (
          <div className="rounded-xl bg-[#09090b] border border-white/8 p-4 flex flex-col sm:flex-row items-center gap-4">
            {config.qrisImageDataUrl ? (
              <div className="bg-white p-2 rounded-lg w-28 h-28 shrink-0 flex items-center justify-center">
                <img
                  src={config.qrisImageDataUrl}
                  alt={`QRIS ${config.merchantName}`}
                  className="max-w-full max-h-full object-contain"
                />
              </div>
            ) : (
              <div className="w-20 h-20 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center shrink-0">
                <QrCode className="w-7 h-7 text-zinc-500" />
              </div>
            )}
            <div className="space-y-1 text-center sm:text-left">
              <p className="text-sm font-semibold text-zinc-100">{config.merchantName}</p>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Scan QRIS lalu bayar{' '}
                <span className="text-amber-400 font-semibold tabular-nums">
                  {formatRupiah(selectedPkg.price)}
                </span>{' '}
                untuk tambahan +{selectedPkg.minutes} menit, kemudian konfirmasi dengan PIN kasir.
              </p>
            </div>
          </div>
        )}

        {/* Confirmation Form */}
        <form onSubmit={handleSubmit} className="space-y-3">
          {config.enabled && (
            <div className="space-y-1.5">
              <div className="relative">
                <KeyRound className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  inputMode="numeric"
                  value={pinInput}
                  onChange={(e) => {
                    setPinInput(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder="Masukkan PIN kasir"
                  aria-label="PIN kasir untuk tambah waktu"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#1a1a1f] border border-white/10 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/70 focus:outline-none tracking-widest"
                />
              </div>
              {config.pin === DEFAULT_CASHIER_PIN && (
                <p className="text-[11px] text-zinc-500">
                  PIN kasir awal: <span className="font-mono text-zinc-300">1234</span>
                </p>
              )}
            </div>
          )}

          {errorMsg && (
            <p className="text-xs text-red-400 font-medium" role="alert">
              {errorMsg}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl bg-white/10 text-zinc-200 text-sm font-medium hover:bg-white/15 transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-amber-500 text-zinc-950 text-sm font-bold hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap"
            >
              {config.enabled
                ? `Konfirmasi +${selectedPkg.minutes} Menit (${formatRupiah(selectedPkg.price)})`
                : `Tambahkan +${selectedPkg.minutes} Menit`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
