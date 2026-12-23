import { usePublicSettings } from './usePublicSettings';
import { useStore } from './useStore';
import { useWaitlist } from './useWaitlist';

/** Saat penuh, makan di tempat hanya untuk yang sudah diberi meja pelayan dan men-scan QR meja itu. */
export function useDineIn() {
  const { visit } = useStore();
  const { dineInFull: isFull, ready } = usePublicSettings();
  const { data: entry, isLoading } = useWaitlist();
  const hasSeat = entry?.status === 'seated' && !!visit.table?.number && visit.table.number === entry.table_number;
  return { isFull, entry, isBlocked: isFull && !hasSeat, isReady: ready && !isLoading };
}
