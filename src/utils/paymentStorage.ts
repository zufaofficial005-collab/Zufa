import {
  DEFAULT_PAYMENT_CONFIG,
  type PaymentConfig,
  type PaymentTransaction,
  type VoucherCode,
} from '../types/payment';

const PAYMENT_CONFIG_KEY = 'zufa_studio_payment_config_v1';
const TRANSACTIONS_KEY = 'zufa_studio_transactions_v1';
const VOUCHERS_KEY = 'zufa_studio_vouchers_v1';

export function loadPaymentConfig(): PaymentConfig {
  try {
    const raw = window.localStorage.getItem(PAYMENT_CONFIG_KEY);
    if (!raw) return DEFAULT_PAYMENT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<PaymentConfig>;
    const hasAddTimeConfig = Array.isArray(parsed.addTimePackages) && parsed.addTimePackages.length > 0;
    return {
      ...DEFAULT_PAYMENT_CONFIG,
      ...parsed,
      sessionMinutes: hasAddTimeConfig
        ? Math.min(5, Math.max(1, Number(parsed.sessionMinutes) || 5))
        : 5,
      prices: {
        ...DEFAULT_PAYMENT_CONFIG.prices,
        ...(parsed.prices ?? {}),
      },
      addTimePackages: hasAddTimeConfig
        ? parsed.addTimePackages!
        : DEFAULT_PAYMENT_CONFIG.addTimePackages,
    };
  } catch {
    return DEFAULT_PAYMENT_CONFIG;
  }
}

export function persistPaymentConfig(config: PaymentConfig): boolean {
  try {
    window.localStorage.setItem(PAYMENT_CONFIG_KEY, JSON.stringify(config));
    return true;
  } catch {
    return false;
  }
}

export function loadTransactions(): PaymentTransaction[] {
  try {
    const raw = window.localStorage.getItem(TRANSACTIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistTransactions(items: PaymentTransaction[]): void {
  try {
    window.localStorage.setItem(TRANSACTIONS_KEY, JSON.stringify(items.slice(0, 300)));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadVouchers(): VoucherCode[] {
  try {
    const raw = window.localStorage.getItem(VOUCHERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function persistVouchers(items: VoucherCode[]): void {
  try {
    window.localStorage.setItem(VOUCHERS_KEY, JSON.stringify(items.slice(0, 100)));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Scales an uploaded QRIS image to fit cleanly inside localStorage while remaining crisp to scan.
 */
export async function optimizeQrisImage(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca gambar QRIS.'));
      el.src = objectUrl;
    });

    const maxDim = 900;
    const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    }
    return canvas.toDataURL('image/jpeg', 0.9);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
