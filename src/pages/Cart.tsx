import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../cart/CartContext';
import { CartItem, type LineCheck } from '../components/CartItem';
import { api, itemErrors, parseError } from '../lib/api';
import { rupiah } from '../lib/format';

type Result = { valid: boolean; total: number; items: LineCheck[] };
type Outcome = { sig: string; result?: Result; error?: string; lineErrors?: Record<number, string[]> };

export default function Cart() {
  const { lines, setQty, setNote, toInput, total } = useCart();
  const nav = useNavigate();
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  // Validasi ke BE tiap isi keranjang berubah (debounce).
  const sig = useMemo(() => JSON.stringify(lines.map((l) => [l.menu_id, l.qty, l.spice_level, l.addons.map((addon) => addon.id)])), [lines]);
  const [retryCount, setRetryCount] = useState(0);
  useEffect(() => {
    if (!lines.length) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const r = await api.post('/cart/validate', { items: toInput() });
        if (!cancelled) setOutcome({ sig, result: r.data.data });
      } catch (e) {
        if (cancelled) return;
        const parsed = parseError(e);
        const lineErrors = itemErrors(parsed.errors);
        setOutcome({ sig, error: parsed.message, lineErrors: Object.keys(lineErrors).length ? lineErrors : undefined });
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, retryCount]);

  if (!lines.length)
    return (
      <div className="flex flex-col items-center gap-3 py-20 text-center">
        <span className="icon text-outline" style={{ fontSize: 56 }}>shopping_cart</span>
        <p className="text-sm text-on-surface-variant">Keranjang masih kosong.</p>
        <Link to="/" className="rounded-xl bg-primary px-5 py-3 text-sm font-bold text-on-primary">Lihat menu</Link>
      </div>
    );

  // Hasil untuk isi keranjang sebelumnya tidak dipakai: urutan dan jumlahnya bisa sudah beda.
  const current = outcome?.sig === sig ? outcome : null;
  const res = current?.result;
  const lineErrors = current?.lineErrors;
  const menuQty = (menuId: number) => lines.reduce((sum, l) => sum + (l.menu_id === menuId ? l.qty : 0), 0);

  return (
    <div className="mx-auto max-w-xl pb-6">
      <h1 className="mb-3 font-headline text-xl font-extrabold">Keranjang</h1>
      <ul className="flex flex-col gap-3">
        {lines.map((l, index) => (
          <CartItem
            key={l.key}
            line={l}
            check={res?.items[index]}
            menuQty={menuQty(l.menu_id)}
            errors={lineErrors?.[index]}
            onQty={(q) => setQty(l.key, q)}
            onNote={(n) => setNote(l.key, n)}
          />
        ))}
      </ul>

      {current?.error && (
        <p className="mt-3 rounded-lg bg-error-container p-3 text-xs text-on-error-container">
          {lineErrors ? 'Ada item yang perlu diperbaiki.' : current.error}
        </p>
      )}

      <div className="mt-4 flex items-center justify-between rounded-2xl bg-surface-container-lowest p-4 shadow-sm">
        <span className="text-sm text-on-surface-variant">Total</span>
        <span data-testid="total" className="font-headline text-lg font-extrabold">{rupiah(res?.total ?? total)}</span>
      </div>

      {current?.error && !lineErrors ? (
        <button
          onClick={() => {
            setOutcome(null);
            setRetryCount((count) => count + 1);
          }}
          className="mt-4 h-12 w-full rounded-xl bg-surface-container-high font-headline font-bold"
        >
          Coba Lagi
        </button>
      ) : (
        <button
          disabled={!res?.valid}
          onClick={() => nav('/checkout/type')}
          className="mt-4 h-12 w-full rounded-xl bg-primary font-headline font-bold text-on-primary shadow-md disabled:opacity-50"
        >
          {current ? 'Lanjut ke Checkout' : 'Memeriksa stok...'}
        </button>

      )}
    </div>
  );
}
