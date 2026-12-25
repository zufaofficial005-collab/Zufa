import { useMemo, useRef, useState } from 'react';
import {
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  Lock,
  LogOut,
  Plus,
  QrCode,
  RefreshCw,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import { GoogleSignInButton } from './GoogleSignInButton';
import type { DriveFolderInfo } from '../utils/googleDrive';
import { LAYOUT_OPTIONS, type LayoutId, getLayoutOption } from '../types/booth';
import type { CustomSavedFrame } from '../types/frames';
import {
  DEFAULT_CASHIER_PIN,
  type PaymentConfig,
  type PaymentTransaction,
  type VoucherCode,
  formatRupiah,
  generateVoucherCodeString,
} from '../types/payment';
import {
  MAX_CUSTOM_FRAMES_PER_LAYOUT,
  countCustomFramesForLayout,
  fileToReusablePngDataUrl,
} from '../utils/frameStorage';
import { optimizeQrisImage } from '../utils/paymentStorage';

interface CashierViewProps {
  config: PaymentConfig;
  transactions: PaymentTransaction[];
  vouchers: VoucherCode[];
  customFrames: CustomSavedFrame[];
  onUpdateConfig: (next: PaymentConfig) => void;
  onAddVoucher: (voucher: VoucherCode) => void;
  onDeleteVoucher: (code: string) => void;
  onAddCustomFrame: (frame: CustomSavedFrame) => Promise<boolean>;
  onDeleteCustomFrame: (id: string) => void;
  onClearTransactions: () => void;
  onQuickStartFree: () => void;
  onNotify: (text: string, tone?: 'info' | 'success') => void;
  googleUserEmail: string | null;
  isGoogleSigningIn: boolean;
  driveFolders: DriveFolderInfo[];
  driveRootUrl: string | null;
  driveError: string | null;
  isLoadingDriveFolders: boolean;
  onGoogleSignIn: () => void;
  onGoogleLogout: () => void;
  onRefreshDriveFolders: () => void;
  onDeleteDriveFolder: (folder: DriveFolderInfo) => Promise<void>;
}

export function CashierView({
  config,
  transactions,
  vouchers,
  customFrames,
  onUpdateConfig,
  onAddVoucher,
  onDeleteVoucher,
  onAddCustomFrame,
  onDeleteCustomFrame,
  onClearTransactions,
  onQuickStartFree,
  onNotify,
  googleUserEmail,
  isGoogleSigningIn,
  driveFolders,
  driveRootUrl,
  driveError,
  isLoadingDriveFolders,
  onGoogleSignIn,
  onGoogleLogout,
  onRefreshDriveFolders,
  onDeleteDriveFolder,
}: CashierViewProps) {
  const [unlocked, setUnlocked] = useState(!config.enabled);
  const [pinEntry, setPinEntry] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  const [newPin, setNewPin] = useState('');
  const [voucherLayout, setVoucherLayout] = useState<LayoutId>('strip3');
  const [confirmClearTx, setConfirmClearTx] = useState(false);

  const [newFrameName, setNewFrameName] = useState('');
  const [newFrameLayout, setNewFrameLayout] = useState<LayoutId | 'any'>('jepreto3');
  const [frameFilter, setFrameFilter] = useState<'all' | LayoutId | 'any'>('all');
  const [isUploadingFrames, setIsUploadingFrames] = useState(false);
  const [pendingDeleteFolder, setPendingDeleteFolder] = useState<DriveFolderInfo | null>(null);
  const [isDeletingFolder, setIsDeletingFolder] = useState(false);

  const qrisInputRef = useRef<HTMLInputElement>(null);
  const customFrameInputRef = useRef<HTMLInputElement>(null);

  const stats = useMemo(() => {
    const todayKey = new Date().toISOString().slice(0, 10);
    let todayTotal = 0;
    let todayCount = 0;
    let allTotal = 0;

    transactions.forEach((tx) => {
      allTotal += tx.amount;
      if (tx.createdAt.slice(0, 10) === todayKey) {
        todayTotal += tx.amount;
        todayCount += 1;
      }
    });

    const activeVouchers = vouchers.filter((v) => !v.used).length;
    return { todayTotal, todayCount, allTotal, activeVouchers };
  }, [transactions, vouchers]);

  const handleUnlockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinEntry.trim() !== config.pin) {
      setPinError('PIN kasir tidak sesuai.');
      return;
    }
    setUnlocked(true);
    setPinEntry('');
    setPinError(null);
  };

  const handleQrisUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      onNotify('Pilih file gambar QRIS (PNG/JPG).');
      return;
    }
    try {
      const optimized = await optimizeQrisImage(file);
      onUpdateConfig({ ...config, qrisImageDataUrl: optimized });
      onNotify('Gambar QRIS berhasil disimpan.', 'success');
    } catch {
      onNotify('Gagal memproses gambar QRIS.');
    }
  };

  const selectedLayoutFrameCount = countCustomFramesForLayout(customFrames, newFrameLayout);
  const visibleSavedFrames = useMemo(
    () =>
      frameFilter === 'all'
        ? customFrames
        : customFrames.filter((f) => f.layoutHint === frameFilter),
    [customFrames, frameFilter]
  );

  const handleAddReusableFrames = async (fileList: FileList) => {
    const files = Array.from(fileList).filter((f) => f.type.includes('png'));
    if (files.length === 0) {
      onNotify('Gunakan file PNG transparan untuk koleksi frame.');
      return;
    }

    const available = MAX_CUSTOM_FRAMES_PER_LAYOUT - selectedLayoutFrameCount;
    if (available <= 0) {
      const label =
        newFrameLayout === 'any' ? 'Semua Layout' : getLayoutOption(newFrameLayout).shortLabel;
      onNotify(`Batas maksimal ${MAX_CUSTOM_FRAMES_PER_LAYOUT} frame untuk ${label} sudah penuh.`);
      return;
    }

    const toProcess = files.slice(0, available);
    setIsUploadingFrames(true);
    let addedCount = 0;

    try {
      for (let i = 0; i < toProcess.length; i++) {
        const file = toProcess[i];
        const dataUrl = await fileToReusablePngDataUrl(file);
        const fallbackName = file.name.replace(/\.png$/i, '').slice(0, 28) || 'Frame Kustom';
        const frameName =
          toProcess.length === 1 && newFrameName.trim()
            ? newFrameName.trim()
            : newFrameName.trim()
              ? `${newFrameName.trim()} ${i + 1}`.slice(0, 28)
              : fallbackName;

        const ok = await onAddCustomFrame({
          id: `cf-${Date.now()}-${i}`,
          name: frameName,
          dataUrl,
          layoutHint: newFrameLayout,
          createdAt: new Date(Date.now() + i).toISOString(),
        });
        if (ok) addedCount += 1;
      }

      if (addedCount > 0) {
        setNewFrameName('');
        const skippedNote =
          files.length > toProcess.length
            ? ` (${files.length - toProcess.length} dilewati karena batas ${MAX_CUSTOM_FRAMES_PER_LAYOUT}/jenis)`
            : '';
        onNotify(`${addedCount} frame PNG ditambahkan${skippedNote}.`, 'success');
      } else {
        onNotify('Gagal menyimpan frame PNG. Coba hapus beberapa frame lama.');
      }
    } catch {
      onNotify('Gagal memproses salah satu file PNG.');
    } finally {
      setIsUploadingFrames(false);
    }
  };

  const handleChangePin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newPin.trim();
    if (cleaned.length < 4 || cleaned.length > 8) {
      onNotify('PIN harus terdiri dari 4 sampai 8 karakter.');
      return;
    }
    onUpdateConfig({ ...config, pin: cleaned });
    setNewPin('');
    onNotify('PIN kasir berhasil diperbarui.', 'success');
  };

  const handleCreateVoucher = () => {
    let code = generateVoucherCodeString();
    while (vouchers.some((v) => v.code === code)) {
      code = generateVoucherCodeString();
    }
    onAddVoucher({
      code,
      layout: voucherLayout,
      createdAt: new Date().toISOString(),
      used: false,
    });
    onNotify(`Voucher ${code} dibuat.`, 'success');
  };

  const handleCopyVoucher = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      onNotify(`Kode ${code} disalin.`, 'success');
    } catch {
      onNotify(`Salin manual: ${code}`);
    }
  };

  const handleExportCsv = () => {
    if (transactions.length === 0) return;
    const header = 'ID,Waktu,Paket,Nominal,Metode,Referensi';
    const rows = transactions.map((tx) => {
      const label =
        tx.kind === 'add_time'
          ? `Tambah Waktu +${tx.addTimeMinutes ?? 3} menit`
          : getLayoutOption(tx.layout).label.replace(/,/g, ' ');
      const ref = (tx.reference ?? '').replace(/,/g, ' ');
      return `${tx.id},"${new Date(tx.createdAt).toLocaleString('id-ID')}","${label}",${tx.amount},${tx.method},"${ref}"`;
    });
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `transaksi-zufa-studio-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    onNotify('Riwayat transaksi diekspor ke CSV.', 'success');
  };

  if (!unlocked) {
    return (
      <section className="max-w-md mx-auto px-5 py-16 md:py-24">
        <div className="rounded-2xl bg-[#141417] border border-white/8 p-6 md:p-8 space-y-6">
          <div className="space-y-2 text-center">
            <div className="w-12 h-12 mx-auto rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
              <Lock className="w-5 h-5 text-amber-400" />
            </div>
            <h1 className="text-xl font-bold text-zinc-100 font-[var(--font-display)]">
              Panel Kasir & QRIS
            </h1>
            <p className="text-sm text-zinc-400">
              Masukkan PIN kasir untuk mengatur harga paket, gambar QRIS, voucher, dan laporan transaksi.
            </p>
          </div>

          <form onSubmit={handleUnlockSubmit} className="space-y-3">
            <input
              type="password"
              inputMode="numeric"
              value={pinEntry}
              onChange={(e) => {
                setPinEntry(e.target.value);
                setPinError(null);
              }}
              placeholder="PIN kasir"
              aria-label="PIN kasir"
              className="w-full px-4 py-3 rounded-xl bg-[#1a1a1f] border border-white/10 text-center text-base tracking-[0.25em] text-zinc-100 placeholder:tracking-normal placeholder:text-zinc-500 focus:border-amber-500/70 focus:outline-none"
            />
            {pinError && (
              <p className="text-xs text-red-400 text-center" role="alert">
                {pinError}
              </p>
            )}
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-amber-500 text-zinc-950 text-sm font-bold hover:bg-amber-400 transition-colors cursor-pointer"
            >
              Buka Pengaturan
            </button>
          </form>

          {config.pin === DEFAULT_CASHIER_PIN && (
            <p className="text-[11px] text-zinc-500 text-center">
              PIN awal: <span className="font-mono text-zinc-300">1234</span> · Segera ubah setelah masuk.
            </p>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-6xl mx-auto px-5 md:px-8 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-white/8">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-zinc-100 font-[var(--font-display)]">
            Kasir & Pembayaran QRIS
          </h1>
          <p className="text-sm text-zinc-400 mt-1">
            Atur kunci pembayaran sebelum foto, kode QRIS statis, harga paket, voucher sekali pakai, dan transaksi lokal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onQuickStartFree}
            className="px-4 py-2 rounded-lg bg-white/10 text-zinc-100 text-xs font-semibold hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
          >
            Buka 1 Sesi Tanpa Kunci
          </button>
          {config.enabled && (
            <button
              type="button"
              onClick={() => setUnlocked(false)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#141417] border border-white/10 text-zinc-300 text-xs font-medium hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" />
              Kunci Panel
            </button>
          )}
        </div>
      </div>

      {/* Summary metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#141417] border border-white/8 p-5">
          <p className="text-xs text-zinc-400">Omzet Hari Ini</p>
          <p className="text-2xl font-bold font-[var(--font-display)] text-amber-400 mt-1 tabular-nums">
            {formatRupiah(stats.todayTotal)}
          </p>
        </div>
        <div className="rounded-2xl bg-[#141417] border border-white/8 p-5">
          <p className="text-xs text-zinc-400">Sesi Hari Ini</p>
          <p className="text-2xl font-bold font-[var(--font-display)] text-zinc-100 mt-1 tabular-nums">
            {stats.todayCount}
          </p>
        </div>
        <div className="rounded-2xl bg-[#141417] border border-white/8 p-5">
          <p className="text-xs text-zinc-400">Total Akumulasi</p>
          <p className="text-2xl font-bold font-[var(--font-display)] text-zinc-100 mt-1 tabular-nums">
            {formatRupiah(stats.allTotal)}
          </p>
        </div>
        <div className="rounded-2xl bg-[#141417] border border-white/8 p-5">
          <p className="text-xs text-zinc-400">Voucher Aktif</p>
          <p className="text-2xl font-bold font-[var(--font-display)] text-zinc-100 mt-1 tabular-nums">
            {stats.activeVouchers}
          </p>
        </div>
      </div>

      {/* Main settings grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Mode, QRIS Image, Merchant Info */}
        <div className="lg:col-span-6 space-y-6">
          <div className="rounded-2xl bg-[#141417] border border-white/8 p-5 space-y-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-zinc-100 font-[var(--font-display)]">
                  Wajib Bayar QRIS Sebelum Foto
                </h2>
                <p className="text-xs text-zinc-400 mt-0.5">
                  {config.enabled
                    ? 'Kamera terkunci sampai pelanggan membayar & dikonfirmasi PIN/voucher.'
                    : 'Mode bebas aktif. Siapa pun dapat langsung memotret tanpa bayar.'}
                </p>
              </div>
              <button
                type="button"
                aria-pressed={config.enabled}
                onClick={() => {
                  onUpdateConfig({ ...config, enabled: !config.enabled });
                  onNotify(
                    !config.enabled ? 'Mode bayar QRIS diaktifkan.' : 'Mode bebas diaktifkan.',
                    'success'
                  );
                }}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  config.enabled
                    ? 'bg-amber-500 text-zinc-950 hover:bg-amber-400'
                    : 'bg-white/10 text-zinc-200 hover:bg-white/15'
                }`}
              >
                {config.enabled ? (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    Aktif
                  </>
                ) : (
                  <>
                    <Unlock className="w-3.5 h-3.5" />
                    Nonaktif
                  </>
                )}
              </button>
            </div>

            <div className="pt-4 border-t border-white/8 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-100">Gambar QRIS Statis</h3>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Unggah foto/PNG QRIS resmi toko Anda. Disimpan secara lokal di perangkat ini.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => qrisInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 text-zinc-100 text-xs font-semibold hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {config.qrisImageDataUrl ? 'Ganti' : 'Unggah'}
                </button>
                <input
                  ref={qrisInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      void handleQrisUpload(file);
                      e.target.value = '';
                    }
                  }}
                />
              </div>

              {config.qrisImageDataUrl ? (
                <div className="rounded-xl bg-[#09090b] p-4 flex items-center gap-4 border border-white/8">
                  <div className="bg-white p-2 rounded-lg w-24 h-24 shrink-0 flex items-center justify-center">
                    <img
                      src={config.qrisImageDataUrl}
                      alt="QRIS Studio"
                      className="max-w-full max-h-full object-contain"
                    />
                  </div>
                  <div className="space-y-2 min-w-0">
                    <p className="text-sm font-medium text-zinc-100">QRIS aktif di layar bayar</p>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateConfig({ ...config, qrisImageDataUrl: null });
                        onNotify('Gambar QRIS dihapus.');
                      }}
                      className="inline-flex items-center gap-1.5 text-xs text-red-400 hover:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Hapus gambar
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl bg-[#09090b] border border-dashed border-white/15 p-6 text-center text-xs text-zinc-400 flex flex-col items-center gap-2">
                  <QrCode className="w-6 h-6 text-zinc-500" />
                  <span>Belum ada gambar QRIS diunggah</span>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-white/8 space-y-3">
              <div>
                <label htmlFor="merchant-name" className="block text-xs text-zinc-400 mb-1.5">
                  Nama Studio / Merchant
                </label>
                <input
                  id="merchant-name"
                  type="text"
                  value={config.merchantName}
                  onChange={(e) => onUpdateConfig({ ...config, merchantName: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#1a1a1f] border border-white/10 text-sm text-zinc-100 focus:border-amber-500/70 focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="payment-note" className="block text-xs text-zinc-400 mb-1.5">
                  Instruksi di Layar Bayar
                </label>
                <textarea
                  id="payment-note"
                  rows={2}
                  value={config.instructionNote}
                  onChange={(e) => onUpdateConfig({ ...config, instructionNote: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#1a1a1f] border border-white/10 text-sm text-zinc-100 focus:border-amber-500/70 focus:outline-none resize-none"
                />
              </div>
            </div>
          </div>

          {/* Change PIN */}
          <div className="rounded-2xl bg-[#141417] border border-white/8 p-5 space-y-3">
            <h2 className="text-base font-semibold text-zinc-100 font-[var(--font-display)]">
              Keamanan PIN Kasir
            </h2>
            <p className="text-xs text-zinc-400">
              PIN ini digunakan untuk membuka sesi foto setelah pembayaran diverifikasi dan membuka panel Kasir.
            </p>
            <form onSubmit={handleChangePin} className="flex gap-2.5 pt-1">
              <input
                type="password"
                inputMode="numeric"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="PIN baru (4–8 digit)"
                aria-label="PIN kasir baru"
                className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#1a1a1f] border border-white/10 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/70 focus:outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-lg bg-zinc-100 text-zinc-950 text-sm font-semibold hover:bg-white transition-colors cursor-pointer whitespace-nowrap"
              >
                Simpan PIN
              </button>
            </form>
          </div>
        </div>

        {/* Right: Pricing & Single-use Vouchers */}
        <div className="lg:col-span-6 space-y-6">
          {/* Package Pricing */}
          <div className="rounded-2xl bg-[#141417] border border-white/8 p-5 space-y-4">
            <h2 className="text-base font-semibold text-zinc-100 font-[var(--font-display)]">
              Harga per Paket Foto
            </h2>
            <div className="divide-y divide-white/8 border-t border-white/8">
              {LAYOUT_OPTIONS.map((option) => (
                <div
                  key={option.id}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-zinc-100 truncate">{option.label}</p>
                    <p className="text-xs text-zinc-400 tabular-nums">{option.shots} foto</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs text-zinc-500">Rp</span>
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      aria-label={`Harga ${option.label}`}
                      value={config.prices[option.id] ?? 0}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        onUpdateConfig({
                          ...config,
                          prices: { ...config.prices, [option.id]: val },
                        });
                      }}
                      className="w-28 px-3 py-1.5 rounded-lg bg-[#1a1a1f] border border-white/10 text-sm text-right text-zinc-100 tabular-nums focus:border-amber-500/70 focus:outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Add-Time Pricing */}
          <div className="rounded-2xl bg-[#141417] border border-white/8 p-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-zinc-100 font-[var(--font-display)]">
                Harga Tambah Waktu (Add Time)
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Biaya perpanjangan durasi ketika sesi foto sudah berjalan atau waktu habis.
              </p>
            </div>
            <div className="divide-y divide-white/8 border-t border-white/8">
              {config.addTimePackages.map((pkg, idx) => (
                <div
                  key={pkg.minutes}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <p className="text-sm font-medium text-zinc-100 tabular-nums">
                    +{pkg.minutes} menit
                  </p>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-xs text-zinc-500">Rp</span>
                    <input
                      type="number"
                      min={0}
                      step={500}
                      aria-label={`Harga tambah waktu ${pkg.minutes} menit`}
                      value={pkg.price}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        const next = config.addTimePackages.map((item, i) =>
                          i === idx ? { ...item, price: val } : item
                        );
                        onUpdateConfig({ ...config, addTimePackages: next });
                      }}
                      className="w-28 px-3 py-1.5 rounded-lg bg-[#1a1a1f] border border-white/10 text-sm text-right text-zinc-100 tabular-nums focus:border-amber-500/70 focus:outline-none"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Single-use Voucher Generator */}
          <div className="rounded-2xl bg-[#141417] border border-white/8 p-5 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-zinc-100 font-[var(--font-display)]">
                Kode Voucher Sekali Pakai
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">
                Buat kode unik untuk diberikan ke pelanggan setelah transfer agar bisa membuka kamera sendiri.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <select
                value={voucherLayout}
                onChange={(e) => setVoucherLayout(e.target.value as LayoutId)}
                aria-label="Paket untuk voucher"
                className="flex-1 px-3 py-2.5 rounded-lg bg-[#1a1a1f] border border-white/10 text-sm text-zinc-200 focus:border-amber-500/70 focus:outline-none cursor-pointer"
              >
                {LAYOUT_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label} ({formatRupiah(config.prices[option.id] ?? 0)})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleCreateVoucher}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-amber-500 text-zinc-950 text-sm font-bold hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Buat Kode
              </button>
            </div>

            {vouchers.length > 0 && (
              <div className="divide-y divide-white/8 border-t border-white/8 max-h-56 overflow-y-auto">
                {vouchers.map((v) => (
                  <div
                    key={v.code}
                    className="py-2.5 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <span
                        className={`font-mono font-semibold ${
                          v.used ? 'text-zinc-500 line-through' : 'text-zinc-100'
                        }`}
                      >
                        {v.code}
                      </span>
                      <p className="text-xs text-zinc-400 truncate">
                        {getLayoutOption(v.layout).shortLabel} ·{' '}
                        {v.used ? 'Sudah dipakai' : 'Siap pakai'}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {!v.used && (
                        <button
                          type="button"
                          onClick={() => void handleCopyVoucher(v.code)}
                          title="Salin kode"
                          className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteVoucher(v.code)}
                        title="Hapus voucher"
                        className="p-2 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-white/8 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Reusable Custom PNG Frame Collection (20 per layout type) */}
      <div className="rounded-2xl bg-[#141417] border border-white/8 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-zinc-100 font-[var(--font-display)]">
              Koleksi Frame Kustom (PNG)
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Maksimal {MAX_CUSTOM_FRAMES_PER_LAYOUT} frame PNG per jenis strip photo. Otomatis tampil geser kiri/kanan di layar Pilih Frame.
            </p>
          </div>
          <span className="text-xs text-zinc-300 font-medium tabular-nums whitespace-nowrap">
            {newFrameLayout === 'any' ? 'Semua' : getLayoutOption(newFrameLayout).shortLabel}:{' '}
            {selectedLayoutFrameCount}/{MAX_CUSTOM_FRAMES_PER_LAYOUT} · Total {customFrames.length}
          </span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            maxLength={28}
            value={newFrameName}
            onChange={(e) => setNewFrameName(e.target.value)}
            placeholder="Nama frame (opsional jika banyak file)"
            aria-label="Nama frame kustom"
            className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#1a1a1f] border border-white/10 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-amber-500/70 focus:outline-none"
          />
          <select
            value={newFrameLayout}
            onChange={(e) => setNewFrameLayout(e.target.value as LayoutId | 'any')}
            aria-label="Kecocokan layout frame"
            className="px-3 py-2.5 rounded-lg bg-[#1a1a1f] border border-white/10 text-sm text-zinc-200 focus:border-amber-500/70 focus:outline-none cursor-pointer"
          >
            <option value="jepreto3">Strip PNG (600×1650)</option>
            <option value="strip3">Strip 3 Foto</option>
            <option value="grid4">Grid 2×2</option>
            <option value="strip4">Strip 4 Foto</option>
            <option value="strip6">Strip 6 Foto (4R)</option>
            <option value="single1">Portrait 1 Foto</option>
            <option value="any">Semua Layout</option>
          </select>
          <button
            type="button"
            disabled={isUploadingFrames || selectedLayoutFrameCount >= MAX_CUSTOM_FRAMES_PER_LAYOUT}
            onClick={() => customFrameInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-zinc-100 text-zinc-950 text-sm font-semibold hover:bg-white transition-colors disabled:opacity-45 cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-4 h-4" />
            {isUploadingFrames ? 'Menyimpan…' : 'Tambah PNG'}
          </button>
          <input
            ref={customFrameInputRef}
            type="file"
            accept="image/png"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                void handleAddReusableFrames(e.target.files);
                e.target.value = '';
              }
            }}
          />
        </div>

        {customFrames.length > 0 && (
          <div className="space-y-3 pt-1">
            {/* Per-layout filter chips */}
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFrameFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
                  frameFilter === 'all'
                    ? 'bg-white/15 text-white'
                    : 'bg-[#1a1a1f] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Semua ({customFrames.length})
              </button>
              {LAYOUT_OPTIONS.map((opt) => {
                const count = countCustomFramesForLayout(customFrames, opt.id);
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFrameFilter(opt.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
                      frameFilter === opt.id
                        ? 'bg-white/15 text-white'
                        : 'bg-[#1a1a1f] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {opt.shortLabel} ({count}/{MAX_CUSTOM_FRAMES_PER_LAYOUT})
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => setFrameFilter('any')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer tabular-nums whitespace-nowrap ${
                  frameFilter === 'any'
                    ? 'bg-white/15 text-white'
                    : 'bg-[#1a1a1f] text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Semua Layout ({countCustomFramesForLayout(customFrames, 'any')}/{MAX_CUSTOM_FRAMES_PER_LAYOUT})
              </button>
            </div>

            {visibleSavedFrames.length === 0 ? (
              <p className="text-xs text-zinc-500 py-6 text-center rounded-xl bg-[#09090b] border border-white/8">
                Belum ada frame PNG untuk jenis layout ini.
              </p>
            ) : (
              <div className="flex gap-3 overflow-x-auto snap-x scroll-smooth pb-3 pt-1">
                {visibleSavedFrames.map((frame) => (
                  <div
                    key={frame.id}
                    className="shrink-0 snap-start w-[164px] rounded-xl bg-[#09090b] border border-white/8 p-3 flex flex-col gap-2"
                  >
                    <div className="aspect-[3/4] rounded-lg bg-white/5 flex items-center justify-center p-2 overflow-hidden">
                      <img
                        src={frame.dataUrl}
                        alt={frame.name}
                        className="max-h-full max-w-full object-contain"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-zinc-100 truncate">{frame.name}</p>
                        <p className="text-[11px] text-zinc-500 truncate">
                          {frame.layoutHint === 'any'
                            ? 'Semua'
                            : getLayoutOption(frame.layoutHint).shortLabel}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteCustomFrame(frame.id);
                          onNotify(`Frame "${frame.name}" dihapus.`);
                        }}
                        title="Hapus frame"
                        className="p-1.5 rounded-md text-zinc-400 hover:text-red-400 hover:bg-white/8 transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Google Drive & Session Timer Settings */}
      <div className="rounded-2xl bg-[#141417] border border-white/8 p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-zinc-100 font-[var(--font-display)]">
              Google Drive & Batas Waktu Sesi
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Hubungkan Google Drive agar seluruh foto tiap sesi tersimpan otomatis dan menghasilkan kode QR unduhan.
            </p>
          </div>
          {googleUserEmail ? (
            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              <button
                type="button"
                disabled={isGoogleSigningIn}
                onClick={onGoogleSignIn}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 text-zinc-100 text-xs font-semibold hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isGoogleSigningIn ? 'animate-spin' : ''}`} />
                Ganti Akun
              </button>
              <button
                type="button"
                onClick={onGoogleLogout}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1a1a1f] border border-white/10 text-xs font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                Putus ({googleUserEmail})
              </button>
            </div>
          ) : (
            <GoogleSignInButton
              onClick={onGoogleSignIn}
              disabled={isGoogleSigningIn}
              label={isGoogleSigningIn ? 'Menghubungkan…' : 'Sign in with Google'}
            />
          )}
        </div>

        {driveError && (
          <div
            role="alert"
            className="rounded-xl bg-red-500/10 border border-red-500/25 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <p className="text-xs text-red-200 leading-relaxed">{driveError}</p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isGoogleSigningIn}
                onClick={onGoogleSignIn}
                className="px-3 py-1.5 rounded-lg bg-amber-500 text-zinc-950 text-xs font-bold hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50"
              >
                Hubungkan Ulang / Ganti Akun
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-white/8">
          <div>
            <label htmlFor="session-minutes" className="block text-xs text-zinc-400 mb-1.5">
              Batas Waktu Dasar per Sesi (Maks. 5 Menit)
            </label>
            <select
              id="session-minutes"
              value={config.sessionMinutes ?? 5}
              onChange={(e) => {
                onUpdateConfig({ ...config, sessionMinutes: Number(e.target.value) });
                onNotify(`Batas sesi dasar diubah menjadi ${e.target.value} menit.`, 'success');
              }}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#1a1a1f] border border-white/10 text-sm text-zinc-100 focus:border-amber-500/70 focus:outline-none cursor-pointer"
            >
              <option value={3}>3 menit</option>
              <option value={5}>5 menit (maksimal)</option>
            </select>
          </div>
          <div>
            <label htmlFor="drive-folder-name" className="block text-xs text-zinc-400 mb-1.5">
              Nama Folder Utama di Google Drive
            </label>
            <input
              id="drive-folder-name"
              type="text"
              value={config.driveRootFolderName || 'Zufa Studio Photos'}
              onChange={(e) =>
                onUpdateConfig({ ...config, driveRootFolderName: e.target.value })
              }
              placeholder="Zufa Studio Photos"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#1a1a1f] border border-white/10 text-sm text-zinc-100 focus:border-amber-500/70 focus:outline-none"
            />
          </div>
        </div>

        {googleUserEmail && (
          <div className="pt-4 border-t border-white/8 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="text-xs font-medium text-zinc-300">
                  Folder Sesi di Google Drive ({driveFolders.length})
                </span>
                {driveRootUrl && (
                  <a
                    href={driveRootUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-amber-400 hover:text-amber-300"
                  >
                    <ExternalLink className="w-3 h-3" />
                    Buka Folder Utama
                  </a>
                )}
              </div>
              <button
                type="button"
                onClick={onRefreshDriveFolders}
                disabled={isLoadingDriveFolders}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1a1a1f] border border-white/10 text-xs text-zinc-300 hover:text-white cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isLoadingDriveFolders ? 'animate-spin' : ''}`} />
                Muat Ulang
              </button>
            </div>

            {isLoadingDriveFolders ? (
              <p className="text-xs text-zinc-500 py-4">Memuat daftar folder dari Google Drive…</p>
            ) : driveFolders.length === 0 ? (
              <div className="rounded-xl bg-[#09090b] border border-white/8 p-5 text-center text-xs text-zinc-500 flex flex-col items-center gap-1.5">
                <FolderOpen className="w-5 h-5 text-zinc-600" />
                <span>Belum ada folder sesi yang tersimpan di Google Drive.</span>
              </div>
            ) : (
              <div className="divide-y divide-white/8 border-t border-b border-white/8 max-h-60 overflow-y-auto">
                {driveFolders.map((folder) => (
                  <div
                    key={folder.id}
                    className="py-2.5 flex items-center justify-between gap-3 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="text-zinc-200 font-medium truncate">{folder.name}</p>
                      {folder.createdTime && (
                        <p className="text-[11px] text-zinc-500 tabular-nums">
                          {new Date(folder.createdTime).toLocaleString('id-ID', {
                            day: '2-digit',
                            month: 'short',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <a
                        href={folder.webViewLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 rounded-lg text-zinc-400 hover:text-amber-400 hover:bg-white/8 transition-colors"
                        title="Buka folder di Google Drive"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteFolder(folder)}
                        className="p-2 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-white/8 transition-colors cursor-pointer"
                        title="Hapus folder dari Google Drive"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Explicit Confirmation Modal for Google Drive Folder Deletion */}
      {pendingDeleteFolder && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="max-w-md w-full rounded-2xl bg-[#141417] border border-white/12 p-6 space-y-5">
            <div className="space-y-2">
              <h3 className="text-lg font-bold text-zinc-100 font-[var(--font-display)]">
                Hapus folder dari Google Drive?
              </h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Folder <span className="text-zinc-100 font-semibold">{pendingDeleteFolder.name}</span> beserta seluruh foto di dalamnya akan dihapus permanen dari Google Drive Anda.
              </p>
            </div>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isDeletingFolder}
                onClick={() => setPendingDeleteFolder(null)}
                className="px-4 py-2 rounded-lg bg-white/10 text-zinc-200 text-sm font-medium hover:bg-white/15 transition-colors cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isDeletingFolder}
                onClick={async () => {
                  setIsDeletingFolder(true);
                  await onDeleteDriveFolder(pendingDeleteFolder);
                  setIsDeletingFolder(false);
                  setPendingDeleteFolder(null);
                }}
                className="px-4 py-2 rounded-lg bg-red-500 text-white text-sm font-semibold hover:bg-red-400 transition-colors cursor-pointer disabled:opacity-60"
              >
                {isDeletingFolder ? 'Menghapus…' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transaction History */}
      <div className="rounded-2xl bg-[#141417] border border-white/8 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-zinc-100 font-[var(--font-display)]">
              Riwayat Transaksi
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5 tabular-nums">
              {transactions.length} catatan tersimpan di perangkat ini
            </p>
          </div>

          {transactions.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/10 text-zinc-100 text-xs font-medium hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh CSV
              </button>
              {confirmClearTx ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onClearTransactions();
                      setConfirmClearTx(false);
                    }}
                    className="px-3 py-2 rounded-lg bg-red-500 text-white text-xs font-semibold hover:bg-red-400 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Ya, Hapus
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearTx(false)}
                    className="px-3 py-2 rounded-lg bg-white/10 text-zinc-200 text-xs font-medium hover:bg-white/15 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Batal
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearTx(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#1a1a1f] border border-white/10 text-zinc-400 text-xs font-medium hover:text-zinc-100 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus Semua
                </button>
              )}
            </div>
          )}
        </div>

        {transactions.length === 0 ? (
          <p className="text-sm text-zinc-500 py-8 text-center">
            Belum ada transaksi tercatat. Setiap sesi yang dibuka melalui PIN kasir atau voucher akan otomatis masuk ke daftar ini.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-white/8 text-xs text-zinc-400">
                  <th className="py-2.5 pr-4 font-medium">Waktu</th>
                  <th className="py-2.5 pr-4 font-medium">Paket</th>
                  <th className="py-2.5 pr-4 font-medium">Metode</th>
                  <th className="py-2.5 text-right font-medium">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="text-zinc-200">
                    <td className="py-3 pr-4 text-xs text-zinc-400 whitespace-nowrap tabular-nums">
                      {new Date(tx.createdAt).toLocaleString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="py-3 pr-4 whitespace-nowrap">
                      {tx.kind === 'add_time'
                        ? `Tambah Waktu (+${tx.addTimeMinutes ?? 3} mnt)`
                        : getLayoutOption(tx.layout).shortLabel}
                    </td>
                    <td className="py-3 pr-4 text-xs text-zinc-400 whitespace-nowrap">
                      {tx.method === 'voucher'
                        ? `Voucher${tx.reference ? ` (${tx.reference})` : ''}`
                        : 'PIN Kasir'}
                    </td>
                    <td className="py-3 text-right font-semibold text-amber-400 whitespace-nowrap tabular-nums">
                      {formatRupiah(tx.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
