import { useEffect, useMemo, useState } from 'react';
import { useCart, type CartLine } from '../cart/CartContext';
import { addonsPrice } from '../lib/addons';
import { api, itemErrors, parseError } from '../lib/api';

export type LineCheck = {
  menu_id: number;
  unit_price: number;
  qty: number;
  available: boolean;
  stock_remaining: number;
  /** Tidak dikirim BE lama. */
  subtotal?: number;
  unavailable_addon_ids?: number[];
};

type Result = { valid: boolean; total: number; items: LineCheck[] };
type Outcome = { sig: string; result?: Result; error?: string; lineErrors?: Record<number, string[]> };

export const checkedSubtotal = (line: CartLine, check: LineCheck) =>
  check.subtotal ?? check.qty * (check.unit_price + addonsPrice(line.addons));

/** Periksa isi keranjang ke BE tiap kali berubah. `outcome` null selama isi yang sekarang belum selesai diperiksa. */
export function useCartCheck(delayMs = 0) {
  const { lines, toInput } = useCart();
  const [latest, setLatest] = useState<Outcome | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const sig = useMemo(
    () => JSON.stringify(lines.map((l) => [l.menu_id, l.qty, l.spice_level, l.addons.map((addon) => addon.id)])),
    [lines],
  );

  useEffect(() => {
    if (!lines.length) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const r = await api.post('/cart/validate', { items: toInput() });
        if (!cancelled) setLatest({ sig, result: r.data.data });
      } catch (e) {
        if (cancelled) return;
        const parsed = parseError(e);
        const lineErrors = itemErrors(parsed.errors);
        setLatest({ sig, error: parsed.message, lineErrors: Object.keys(lineErrors).length ? lineErrors : undefined });
      }
    }, delayMs);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, retryCount]);

  const retry = () => {
    setLatest(null);
    setRetryCount((count) => count + 1);
  };

  // Hasil untuk isi keranjang sebelumnya tidak dipakai: urutan dan jumlahnya bisa sudah beda.
  return { outcome: latest?.sig === sig ? latest : null, retry };
}
