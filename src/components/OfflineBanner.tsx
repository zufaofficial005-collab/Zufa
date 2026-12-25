import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineBanner() {
  const isOnline = useOnlineStatus();

  if (isOnline) {
    return null;
  }

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-40 max-w-xs sm:max-w-sm flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#1a1a1f]/95 border border-amber-500/40 text-amber-200 text-xs font-medium shadow-[0_12px_32px_rgba(0,0,0,0.6)] backdrop-blur-md"
    >
      <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
      <span>Mode Offline — Foto, frame, cetak & galeri lokal tetap aktif. Google Drive perlu internet.</span>
    </div>
  );
}
