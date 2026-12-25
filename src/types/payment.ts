import type { LayoutId } from './booth';

export const DEFAULT_CASHIER_PIN = '1234';

export interface AddTimeOption {
  minutes: 3 | 5 | 10;
  price: number;
}

export interface PaymentConfig {
  enabled: boolean;
  merchantName: string;
  qrisImageDataUrl: string | null;
  pin: string;
  instructionNote: string;
  sessionMinutes: number;
  driveRootFolderName: string;
  prices: Record<LayoutId, number>;
  addTimePackages: AddTimeOption[];
}

export interface VoucherCode {
  code: string;
  layout: LayoutId;
  createdAt: string;
  used: boolean;
  usedAt?: string;
}

export interface PaymentTransaction {
  id: string;
  createdAt: string;
  layout: LayoutId;
  amount: number;
  method: 'pin' | 'voucher';
  reference?: string;
  kind?: 'session' | 'add_time';
  addTimeMinutes?: number;
}

export interface ActivePaidSession {
  id: string;
  layout: LayoutId;
  amount: number;
  startedAt: string;
  method: 'pin' | 'voucher';
}

export const DEFAULT_PAYMENT_CONFIG: PaymentConfig = {
  enabled: true,
  merchantName: 'Zufa Studio',
  qrisImageDataUrl: null,
  pin: DEFAULT_CASHIER_PIN,
  instructionNote:
    'Scan kode QRIS di atas menggunakan aplikasi e-wallet atau mobile banking Anda, lalu konfirmasi ke kasir atau masukkan kode voucher.',
  sessionMinutes: 5,
  driveRootFolderName: 'Zufa Studio Photos',
  prices: {
    strip3: 25000,
    jepreto3: 25000,
    grid4: 30000,
    strip4: 30000,
    strip6: 35000,
    single1: 20000,
  },
  addTimePackages: [
    { minutes: 3, price: 3000 },
    { minutes: 5, price: 5000 },
    { minutes: 10, price: 15000 },
  ],
};

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function generateVoucherCodeString(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `ZF-${suffix}`;
}
