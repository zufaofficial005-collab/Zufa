import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  Lock,
  Printer,
  RefreshCw,
} from 'lucide-react';
import { GoogleSignInButton } from './GoogleSignInButton';

export interface DriveUploadState {
  status: 'idle' | 'needs-auth' | 'uploading' | 'done' | 'error';
  progressCurrent: number;
  progressTotal: number;
  folderUrl: string | null;
  folderName: string | null;
  errorMessage: string | null;
  shareWarning?: string | null;
}

interface SessionCompleteViewProps {
  totalRawPhotos: number;
  stripPreviewDataUrl: string | null;
  driveState: DriveUploadState;
  googleUserEmail: string | null;
  isSigningIn: boolean;
  isKioskMode: boolean;
  onSignInAndUpload: () => void;
  onSwitchAccountAndUpload: () => void;
  onRetryUpload: () => void;
  onDownloadStrip: () => void;
  onPrintStrip: () => void;
  onBackToStudio: () => void;
  onOpenAddTime: () => void;
  onFinishSession: () => void;
  onNotify: (text: string, tone?: 'info' | 'success') => void;
}

export function SessionCompleteView({
  totalRawPhotos,
  stripPreviewDataUrl,
  driveState,
  googleUserEmail,
  isSigningIn,
  isKioskMode,
  onSignInAndUpload,
  onSwitchAccountAndUpload,
  onRetryUpload,
  onDownloadStrip,
  onPrintStrip,
  onBackToStudio,
  onOpenAddTime,
  onFinishSession,
  onNotify,
}: SessionCompleteViewProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    if (!driveState.folderUrl) {
      setQrDataUrl(null);
      return;
    }

    void QRCode.toDataURL(driveState.folderUrl, {
      width: 520,
      margin: 2,
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });

    return () => {
      active = false;
    };
  }, [driveState.folderUrl]);

  const handleCopyLink = async () => {
    if (!driveState.folderUrl) return;
    try {
      await navigator.clipboard.writeText(driveState.folderUrl);
      setCopied(true);
      onNotify('Link folder Google Drive disalin.', 'success');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify('Gagal menyalin link.');
    }
  };

  return (
    <section className="max-w-5xl mx-auto px-5 md:px-8 py-8 md:py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-white/8">
        <div className="space-y-1">
          <p className="text-xs font-semibold text-amber-400">
            Sesi selesai · {totalRawPhotos} foto tersimpan di rol sesi
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight text-zinc-100 font-[var(--font-display)]">
            Scan Kode QR untuk Unduh Semua Foto
          </h1>
          <p className="text-sm text-zinc-400">
            Seluruh foto individu dan photostrip akhir disimpan dalam satu folder Google Drive agar mudah diunduh dari ponsel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <button
            type="button"
            onClick={onOpenAddTime}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1a1a1f] border border-white/12 text-zinc-100 text-sm font-semibold hover:bg-[#23232a] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Clock className="w-4 h-4 text-amber-400" />
            + Tambah Waktu
          </button>

          <button
            type="button"
            onClick={onFinishSession}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 text-zinc-950 text-sm font-bold hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap"
          >
            {isKioskMode ? (
              <>
                <Lock className="w-4 h-4" />
                Selesai & Kunci Ulang
              </>
            ) : (
              'Mulai Sesi Baru'
            )}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Final Photostrip Preview */}
        <div className="lg:col-span-5 rounded-2xl bg-[#141417] border border-white/8 p-5 flex flex-col justify-between gap-5">
          <div className="flex-1 rounded-xl bg-[#09090b] p-5 flex items-center justify-center min-h-[320px]">
            {stripPreviewDataUrl ? (
              <img
                src={stripPreviewDataUrl}
                alt="Photostrip hasil sesi"
                className="max-h-[420px] max-w-full w-auto h-auto rounded-sm shadow-[0_18px_40px_rgba(0,0,0,0.65)]"
              />
            ) : (
              <p className="text-sm text-zinc-500">Belum ada photostrip tersusun.</p>
            )}
          </div>

          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onDownloadStrip}
                disabled={!stripPreviewDataUrl}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-zinc-100 text-zinc-950 text-sm font-semibold hover:bg-white transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <Download className="w-4 h-4" />
                Unduh Strip
              </button>
              <button
                type="button"
                onClick={onPrintStrip}
                disabled={!stripPreviewDataUrl}
                className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#1e1e24] border border-white/10 text-zinc-100 text-sm font-semibold hover:bg-[#27272f] transition-colors disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-4 h-4" />
                Cetak Foto
              </button>
            </div>
            <button
              type="button"
              onClick={onBackToStudio}
              className="w-full py-2.5 rounded-xl text-xs font-medium text-zinc-400 hover:text-zinc-100 hover:bg-white/5 transition-colors cursor-pointer"
            >
              Atur ulang pilihan foto & frame strip
            </button>
          </div>
        </div>

        {/* Right: Google Drive Upload + Scannable QR Code */}
        <div className="lg:col-span-7 rounded-2xl bg-[#141417] border border-white/8 p-6 md:p-8 flex flex-col items-center justify-center text-center gap-6">
          {driveState.status === 'done' && qrDataUrl && driveState.folderUrl ? (
            <>
              <div className="bg-white p-4 rounded-2xl shadow-[0_18px_48px_rgba(0,0,0,0.55)]">
                <img
                  src={qrDataUrl}
                  alt="Kode QR folder Google Drive"
                  className="w-56 h-56 sm:w-64 sm:h-64 object-contain"
                />
              </div>

              <div className="space-y-1.5 max-w-md">
                <h2 className="text-lg font-bold text-zinc-100 font-[var(--font-display)]">
                  Arahkan kamera ponsel ke kode QR
                </h2>
                <p className="text-sm text-zinc-400">
                  Folder <span className="text-zinc-200 font-medium">{driveState.folderName}</span> berisi{' '}
                  <span className="tabular-nums text-zinc-200 font-medium">
                    {totalRawPhotos} foto
                  </span>{' '}
                  dan photostrip siap diunduh.
                </p>
                {googleUserEmail && (
                  <p className="text-xs text-zinc-500">
                    Tersimpan di akun: <span className="text-zinc-300">{googleUserEmail}</span>
                  </p>
                )}
              </div>

              {driveState.shareWarning && (
                <div className="max-w-md w-full rounded-xl bg-amber-500/10 border border-amber-500/25 px-4 py-3 text-xs text-amber-200 text-left leading-relaxed">
                  Foto sudah tersimpan, tetapi berbagi tautan publik otomatis dibatasi oleh kebijakan akun Google ini. Buka folder di Google Drive lalu ubah akses ke <span className="font-semibold">Siapa saja yang memiliki link</span> sebelum pelanggan memindai kode QR.
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-3">
                <a
                  href={driveState.folderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 text-zinc-950 text-sm font-bold hover:bg-amber-400 transition-colors whitespace-nowrap"
                >
                  <ExternalLink className="w-4 h-4" />
                  Buka Folder Google Drive
                </a>

                <button
                  type="button"
                  onClick={() => void handleCopyLink()}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1e1e24] border border-white/10 text-zinc-200 text-sm font-medium hover:bg-[#27272f] transition-colors cursor-pointer whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="w-4 h-4 text-amber-400" />
                      Tersalin
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      Salin Link
                    </>
                  )}
                </button>
              </div>
              <button
                type="button"
                disabled={isSigningIn}
                onClick={onSwitchAccountAndUpload}
                className="text-xs text-zinc-400 hover:text-zinc-200 underline underline-offset-4 cursor-pointer disabled:opacity-50"
              >
                Simpan ke akun Google lain
              </button>
            </>
          ) : driveState.status === 'uploading' ? (
            <div className="w-full max-w-sm space-y-5 py-10">
              <RefreshCw className="w-8 h-8 text-amber-400 animate-spin mx-auto" />
              <div className="space-y-1.5">
                <h2 className="text-lg font-semibold text-zinc-100 font-[var(--font-display)]">
                  Menyimpan ke Google Drive…
                </h2>
                <p className="text-sm text-zinc-400 tabular-nums">
                  Mengunggah {driveState.progressCurrent} dari {driveState.progressTotal} file
                </p>
              </div>
              <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-amber-500 transition-[width] duration-300"
                  style={{
                    width: `${
                      driveState.progressTotal > 0
                        ? Math.round(
                            (driveState.progressCurrent / driveState.progressTotal) * 100
                          )
                        : 10
                    }%`,
                  }}
                />
              </div>
            </div>
          ) : driveState.status === 'needs-auth' ? (
            <div className="max-w-md space-y-5 py-8">
              <div className="w-12 h-12 mx-auto rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
                <FolderOpen className="w-6 h-6 text-amber-400" />
              </div>
              <div className="space-y-1.5">
                <h2 className="text-lg font-bold text-zinc-100 font-[var(--font-display)]">
                  Hubungkan Google Drive untuk Kode QR
                </h2>
                <p className="text-sm text-zinc-400 leading-relaxed">
                  Masuk dengan akun Google pemilik studio (atau akun Google lainnya) agar semua foto sesi ini otomatis disimpan ke Google Drive dan menghasilkan kode QR unduhan.
                </p>
                {driveState.errorMessage && (
                  <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/25 rounded-lg px-3 py-2 mt-2">
                    {driveState.errorMessage}
                  </p>
                )}
              </div>
              <GoogleSignInButton
                onClick={onSignInAndUpload}
                disabled={isSigningIn}
                label={isSigningIn ? 'Menghubungkan…' : 'Sign in with Google'}
              />
            </div>
          ) : (
            <div className="max-w-md space-y-5 py-8">
              <div className="w-12 h-12 mx-auto rounded-xl bg-red-500/10 border border-red-500/25 flex items-center justify-center">
                <FolderOpen className="w-6 h-6 text-red-400" />
              </div>
              <div className="space-y-2">
                <h2 className="text-lg font-semibold text-zinc-100 font-[var(--font-display)]">
                  Gagal terhubung ke Google Drive
                </h2>
                <p className="text-sm text-zinc-300 leading-relaxed">
                  {driveState.errorMessage || 'Periksa koneksi internet lalu coba lagi.'}
                </p>
                {googleUserEmail && (
                  <p className="text-xs text-zinc-500">
                    Akun aktif: {googleUserEmail}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onRetryUpload}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 text-zinc-950 text-sm font-bold hover:bg-amber-400 transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  Coba Unggah Lagi
                </button>
                <GoogleSignInButton
                  onClick={onSwitchAccountAndUpload}
                  disabled={isSigningIn}
                  label={isSigningIn ? 'Menghubungkan…' : 'Ganti Akun Google'}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
