import type { OrderStatus, OrderType, PaymentMethod } from './types';
import type { ScannedTable } from './visit';

const rupiahFormat = new Intl.NumberFormat('id-ID');
export const rupiah = (amount: number) => `Rp ${rupiahFormat.format(amount)}`;

export const typeLabel = (type: OrderType) => (type === 'dine_in' ? 'Makan di Tempat' : 'Bawa Pulang');

/** Nama tempat dari QR yang di-scan. Kosong bila dibuka tanpa QR. */
export const tableLabel = (table: ScannedTable | null) => (!table ? '' : table.number ? `Meja ${table.number}` : 'Bawa pulang');

export const PAYMENT_LABEL: Record<PaymentMethod, string> = {
  qris: 'QRIS',
  cashier: 'Bayar di Kasir',
  va: 'Virtual Account',
};

export const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  });

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending_payment: 'Menunggu pembayaran',
  paid: 'Dibayar',
  cooking: 'Dimasak',
  done: 'Siap diambil',
  picked_up: 'Diambil',
  refunded: 'Direfund',
  expired: 'Kedaluwarsa',
  cancelled: 'Dibatalkan',
};

export const isFinal = (status?: OrderStatus) => status === 'picked_up' || status === 'refunded' || status === 'expired' || status === 'cancelled';

/** Nomor meja disimpan huruf besar tanpa spasi. */
export const cleanTableNumber = (typed: string) => typed.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 10);
