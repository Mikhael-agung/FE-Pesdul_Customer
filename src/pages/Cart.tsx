import { Link, useNavigate } from 'react-router-dom';
import { useCart } from '../cart/CartContext';
import { CartItem } from '../components/CartItem';
import { useCartCheck } from '../hooks/useCartCheck';
import { rupiah } from '../lib/format';

export default function Cart() {
  const { lines, orderType, setQty, setNote, total } = useCart();
  const navigate = useNavigate();
  const { outcome: current, retry } = useCartCheck(400);

  if (!lines.length)
    return (
      <div className="flex flex-col items-center gap-3 py-20 text-center">
        <span className="icon text-outline" style={{ fontSize: 56 }}>shopping_cart</span>
        <p className="text-sm text-on-surface-variant">Keranjang masih kosong.</p>
        <Link to="/" className="rounded-xl bg-primary px-5 py-3 text-sm font-bold text-on-primary">Lihat menu</Link>
      </div>
    );

  const result = current?.result;
  const lineErrors = current?.lineErrors;
  const menuQty = (menuId: number) => lines.reduce((sum, line) => sum + (line.menu_id === menuId ? line.qty : 0), 0);

  return (
    <div className="mx-auto max-w-xl pb-6">
      <h1 className="mb-3 font-headline text-xl font-extrabold">Keranjang</h1>
      <ul className="flex flex-col gap-3">
        {lines.map((line, index) => (
          <CartItem
            key={line.key}
            line={line}
            check={result?.items[index]}
            menuQty={menuQty(line.menu_id)}
            errors={lineErrors?.[index]}
            onQty={(qty) => setQty(line.key, qty)}
            onNote={(note) => setNote(line.key, note)}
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
        <span data-testid="total" className="font-headline text-lg font-extrabold">{rupiah(result?.total ?? total)}</span>
      </div>

      {current?.error && !lineErrors ? (
        <button
          onClick={retry}
          className="mt-4 h-12 w-full rounded-xl bg-surface-container-high font-headline font-bold"
        >
          Coba Lagi
        </button>
      ) : (
        <button
          disabled={!result?.valid}
          onClick={() => navigate(orderType ? '/checkout/review' : '/checkout/type')}
          className="mt-4 h-12 w-full rounded-xl bg-primary font-headline font-bold text-on-primary shadow-md disabled:opacity-50"
        >
          {current ? 'Lanjut ke Checkout' : 'Memeriksa stok...'}
        </button>

      )}
    </div>
  );
}
