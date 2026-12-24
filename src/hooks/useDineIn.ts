import { useCart } from '../cart/CartContext';
import { usePublicSettings } from './usePublicSettings';
import { useStore } from './useStore';
import { useWaitlist } from './useWaitlist';

/**
 * Boleh tidaknya makan di tempat, dan di meja berapa.
 * Saat penuh, hanya untuk yang sudah diberi meja oleh pelayan, dan hanya di meja itu.
 */
export function useDineIn() {
  const { visit } = useStore();
  const { typedTable } = useCart();
  const { dineInFull: isFull, tableInput, ready } = usePublicSettings();
  const { data: entry, isLoading } = useWaitlist();

  // Di mode manual, nomor dari QR meja tidak dipakai.
  const scanned = tableInput !== 'manual' && visit.table?.order_type === 'dine_in' ? visit.table : null;
  const seat = entry?.status === 'seated' ? entry.table_number : null;
  const hasSeat = seat !== null && (scanned === null || scanned.number === seat);
  const givenSeat = isFull && hasSeat ? seat : null;
  const mustType = tableInput !== null && scanned === null && givenSeat === null;

  return {
    isFull,
    entry,
    isBlocked: isFull && !hasSeat,
    isReady: ready && !isLoading,
    /** Nomor meja harus diketik pelanggan. */
    mustType,
    isTableMissing: mustType && typedTable === undefined,
    suggestedTable: typedTable ?? seat ?? '',
    tableNumber: scanned?.number ?? givenSeat ?? (mustType ? (typedTable ?? null) : null),
    tableToken: scanned?.token ?? null,
  };
}
