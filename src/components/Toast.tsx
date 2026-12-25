import { useEffect } from 'react';
import { Check, Info } from 'lucide-react';

export interface ToastMessage {
  id: number;
  text: string;
  tone?: 'info' | 'success';
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(onDismiss, 3200);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;

  return (
    <div
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 animate-toast-enter"
      role="status"
      aria-live="polite"
    >
      <div className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-[#1c1c21] border border-white/14 text-sm text-zinc-100 shadow-[0_12px_36px_rgba(0,0,0,0.6)] whitespace-nowrap">
        {toast.tone === 'success' ? (
          <Check className="w-4 h-4 text-amber-400 shrink-0" />
        ) : (
          <Info className="w-4 h-4 text-zinc-400 shrink-0" />
        )}
        <span>{toast.text}</span>
      </div>
    </div>
  );
}
