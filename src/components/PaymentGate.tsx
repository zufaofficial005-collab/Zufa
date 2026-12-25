import { useState } from 'react';
import { KeyRound, QrCode, Settings, Ticket, Upload } from 'lucide-react';
import { LAYOUT_OPTIONS, type LayoutId, getLayoutOption } from '../types/booth';
import {
  DEFAULT_CASHIER_PIN,
  type PaymentConfig,
  type VoucherCode,
  formatRupiah,
} from '../types/payment';

interface PaymentGateProps {
  config: PaymentConfig;
  vouchers: VoucherCode[];
  initialLayout: LayoutId;
  onUnlockWithPin: (layout: LayoutId) => void;
  onUnlockWithVoucher: (voucher: VoucherCode) => void;
  onOpenCashier: () => void;
}

export function PaymentGate({
  config,
  vouchers,
  initialLayout,
  onUnlockWithPin,
  onUnlockWithVoucher,
  onOpenCashier,
}: PaymentGateProps) {
  const [selectedLayout, setSelectedLayout] = useState<LayoutId>(initialLayout);
  const [unlockTab, setUnlockTab] = useState<'pin' | 'voucher'>('pin');
  const [pinInput, setPinInput] = useState('');
  const [voucherInput, setVoucherInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedOption = getLayoutOption(selectedLayout);
  const selectedPrice = config.prices[selectedLayout] ?? 0;

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() !== config.pin) {
      setErrorMsg('PIN kasir salah. Periksa kembali lalu coba lagi.');
      return;
    }
    setErrorMsg(null);
    setPinInput('');
    onUnlockWithPin(selectedLayout);
  };

  const handleVoucherSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = voucherInput.trim().toUpperCase();
    if (!code) {
      setErrorMsg('Masukkan kode voucher terlebih dahulu.');
      return;
    }
    const match = vouchers.find((v) => v.code.toUpperCase() === code);
    if (!match) {
      setErrorMsg('Kode voucher tidak ditemukan.');
      return;
    }
    if (match.used) {
      setErrorMsg('Kode voucher ini sudah pernah digunakan.');
      return;
    }
    setErrorMsg(null);
    setVoucherInput('');
    onUnlockWithVoucher(match);
  };

  return (
    <section className="max-w-5xl mx-auto px-5 md:px-8 py-8 md:py-12">
      <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h1 className="text-2xl md:text-4xl font-bold tracking-tight text-zinc-100 font-[var(--font-display)] text-balance">
            Bayar via QRIS untuk memulai sesi
          </h1>
          <p className="text-sm text-zinc-400">
            Pilih paket foto, selesaikan pembayaran ke {config.merchantName}, lalu konfirmasi untuk membuka kamera.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenCashier}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#141417] border border-white/10 text-xs font-medium text-zinc-300 hover:text-white hover:border-white/25 transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <Settings className="w-3.5 h-3.5" />
          Pengaturan Kasir
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Package selection */}
        <div className="lg:col-span-6 rounded-2xl bg-[#141417] border border-white/8 p-5 md:p-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-baseline justify-between gap-3 pb-3 border-b border-white/8">
              <h2 className="text-base font-semibold text-zinc-100 font-[var(--font-display)]">
                01. Pilih Paket Foto
              </h2>
              <span className="text-xs text-zinc-400">1 sesi cetak</span>
            </div>

            <div className="space-y-2.5">
              {LAYOUT_OPTIONS.map((option) => {
                const isActive = selectedLayout === option.id;
                const price = config.prices[option.id] ?? 0;

                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => {
                      setSelectedLayout(option.id);
                      setErrorMsg(null);
                    }}
                    className={`w-full text-left px-4 py-3.5 rounded-xl border transition-colors flex items-center justify-between gap-4 cursor-pointer ${
                      isActive
                        ? 'bg-amber-500/12 border-amber-400/70 text-white'
                        : 'bg-[#1a1a1f] border-white/8 text-zinc-200 hover:border-white/20'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{option.label}</p>
                      <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
                        {option.shots} foto · {option.printHint}
                      </p>
                    </div>
                    <span className="text-base font-bold font-[var(--font-display)] text-amber-400 tabular-nums whitespace-nowrap shrink-0">
                      {formatRupiah(price)}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-white/8 flex items-baseline justify-between gap-4">
            <span className="text-sm text-zinc-400">Total Pembayaran</span>
            <span className="text-2xl font-bold font-[var(--font-display)] text-zinc-100 tabular-nums">
              {formatRupiah(selectedPrice)}
            </span>
          </div>
        </div>

        {/* Right: QRIS display + PIN / Voucher unlock */}
        <div className="lg:col-span-6 rounded-2xl bg-[#141417] border border-white/8 p-5 md:p-6 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex items-baseline justify-between gap-3 pb-3 border-b border-white/8">
              <h2 className="text-base font-semibold text-zinc-100 font-[var(--font-display)]">
                02. Scan QRIS & Konfirmasi
              </h2>
              <span className="text-xs text-zinc-400 truncate max-w-[160px]">
                {selectedOption.shortLabel}
              </span>
            </div>

            {/* Real QRIS image container */}
            <div className="rounded-xl bg-[#09090b] border border-white/8 p-5 flex flex-col items-center justify-center text-center gap-3">
              {config.qrisImageDataUrl ? (
                <>
                  <div className="bg-white p-3 rounded-xl shadow-[0_12px_32px_rgba(0,0,0,0.45)] max-w-[240px] w-full">
                    <img
                      src={config.qrisImageDataUrl}
                      alt={`QRIS ${config.merchantName}`}
                      className="w-full h-auto object-contain rounded-sm"
                    />
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-sm font-semibold text-zinc-100">{config.merchantName}</p>
                    <p className="text-xs text-amber-400 font-medium tabular-nums">
                      Nominal: {formatRupiah(selectedPrice)}
                    </p>
                  </div>
                </>
              ) : (
                <div className="py-6 space-y-3 max-w-xs">
                  <div className="w-12 h-12 mx-auto rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
                    <QrCode className="w-6 h-6 text-zinc-300" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-zinc-100">
                      Gambar QRIS belum diunggah
                    </p>
                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Unggah foto kode QRIS toko Anda di menu Kasir agar pelanggan bisa langsung memindai dan membayar.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onOpenCashier}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white/10 text-zinc-100 text-xs font-semibold hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Unggah QRIS Sekarang
                  </button>
                </div>
              )}
            </div>

            <p className="text-xs text-zinc-400 leading-relaxed">
              {config.instructionNote}
            </p>
          </div>

          {/* Unlock form */}
          <div className="space-y-3 pt-4 border-t border-white/8">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-[#0b0b0d] border border-white/8">
              <button
                type="button"
                onClick={() => {
                  setUnlockTab('pin');
                  setErrorMsg(null);
                }}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  unlockTab === 'pin'
                    ? 'bg-white/14 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                PIN Kasir
              </button>
              <button
                type="button"
                onClick={() => {
                  setUnlockTab('voucher');
                  setErrorMsg(null);
                }}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  unlockTab === 'voucher'
                    ? 'bg-white/14 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Ticket className="w-3.5 h-3.5" />
                Kode Voucher
              </button>
            </div>

            {unlockTab === 'pin' ? (
              <form onSubmit={handlePinSubmit} className="space-y-2.5">
                <div className="flex gap-2.5">
                  <input
                    type="password"
                    inputMode="numeric"
                    value={pinInput}
                    onChange={(e) => {
                      setPinInput(e.target.value);
                      setErrorMsg(null);
                    }}
                    placeholder="Masukkan PIN kasir"
                    aria-label="PIN kasir"
                    className="flex-1 px-4 py-3 rounded-xl bg-[#1a1a1f] border border-white/10 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/70 focus:outline-none tracking-widest"
                  />
                  <button
                    type="submit"
                    className="px-5 py-3 rounded-xl bg-amber-500 text-zinc-950 text-sm font-bold hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Buka Sesi
                  </button>
                </div>
                {config.pin === DEFAULT_CASHIER_PIN && (
                  <p className="text-[11px] text-zinc-500">
                    PIN kasir awal: <span className="font-mono text-zinc-300">1234</span> · Ubah di menu Kasir agar aman untuk pelanggan.
                  </p>
                )}
              </form>
            ) : (
              <form onSubmit={handleVoucherSubmit} className="flex gap-2.5">
                <input
                  type="text"
                  value={voucherInput}
                  onChange={(e) => {
                    setVoucherInput(e.target.value.toUpperCase());
                    setErrorMsg(null);
                  }}
                  placeholder="Contoh: ZF-48K2"
                  aria-label="Kode voucher"
                  className="flex-1 px-4 py-3 rounded-xl bg-[#1a1a1f] border border-white/10 text-sm font-mono text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/70 focus:outline-none uppercase"
                />
                <button
                  type="submit"
                  className="px-5 py-3 rounded-xl bg-amber-500 text-zinc-950 text-sm font-bold hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Pakai Kode
                </button>
              </form>
            )}

            {errorMsg && (
              <p className="text-xs text-red-400 font-medium" role="alert">
                {errorMsg}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
