import { CancelOrderButton } from '../components/CancelOrderButton';
import { useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { lineTotal, useCart, type CartLine } from '../cart/CartContext';
import { api, itemErrors, parseError } from '../lib/api';
import { checkedSubtotal, useCartCheck } from '../hooks/useCartCheck';
import { useDineIn } from '../hooks/useDineIn';
import { usePublicSettings } from '../hooks/usePublicSettings';
import { useStore } from '../hooks/useStore';
import { PAYMENT_LABEL, rupiah, typeLabel } from '../lib/format';
import type { Order, PaymentMethod } from '../lib/types';

const METHOD_META: Record<PaymentMethod, { icon: string; description: string }> = {
  qris: { icon: 'qr_code_2', description: 'Bayar sekarang dari app. Pesanan hangus bila tidak dibayar dalam 15 menit.' },
  cashier: { icon: 'point_of_sale', description: 'Bayar tunai atau di mesin kasir saat QR pesanan discan di restoran.' },
  va: { icon: 'account_balance', description: 'Transfer lewat nomor Virtual Account.' },
};

// Pesan pengganti untuk kode yang perlu dijelaskan dari sisi pelanggan. Kode lain memakai pesan BE.
const ERROR_MESSAGE: Record<string, string> = {
  PAYMENT_GATEWAY_ERROR: 'Pembayaran sedang tidak bisa diproses. Coba lagi sebentar lagi.',
  ORDER_IN_PROGRESS: 'Pesanan lain sedang diproses. Coba lagi sebentar.',
  TABLE_INVALID: 'QR meja ini sudah tidak berlaku. Scan ulang QR di meja, keranjangmu tetap tersimpan.',
  ORDER_EXPIRED: 'Pesanan tertutup sebelum tagihan selesai dibuat. Coba lagi.',
};

/** Pengingatnya muncul di dekat tombol bayar: digulir supaya tidak tertutup menu bawah. */
const showInFull = (element: HTMLElement | null) => element?.scrollIntoView({ block: 'center' });

export default function CheckoutReview() {
  const { lines, orderType, total: localTotal, toInput, clear } = useCart();
  const { outcome: check } = useCartCheck();
  const navigate = useNavigate();
  const { visit } = useStore();
  const { isBlocked, isReady: isDineInKnown, mustType, isTableMissing, tableNumber, tableToken } = useDineIn();
  const queryClient = useQueryClient();
  const [error, setError] = useState<{ message: string; code?: string; byItem: Record<number, string[]>; unfinished?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const {methods, ready: settingsReady, isError: settingsError, refetch: refetchSettings, closedMessage} = usePublicSettings();
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  // Bila pemeriksaan gagal, pakai perkiraan lokal: BE tetap menghitung ulang saat pesanan dibuat.
  const total = check?.result?.total ?? localTotal;
  const lock = useRef(false); // BE tidak menangani dobel klik
  const placed = useRef(false); // pesanan sudah dibuat: jangan jalankan guard keranjang kosong

  const enabled = methods.filter((paymentMethod) => paymentMethod.enabled);
  // Pilihan awal: metode aktif pertama. Pilihan lama yang sudah dinonaktifkan BE dibuang.
  const chosen: PaymentMethod | null =
    method && enabled.some((paymentMethod) => paymentMethod.id === method) ? method : (enabled[0]?.id ?? null);

  if (placed.current) return null;
  if (!lines.length) return <Navigate to="/cart" replace />;
  if (!orderType || (orderType === 'dine_in' && isDineInKnown && (isBlocked || isTableMissing))) return <Navigate to="/checkout/type" replace />;

  // Token hanya dikirim bila tipenya sama dengan QR-nya. Bawa pulang dari QR meja tetap boleh, tanpa nomor meja.
  const isDineIn = orderType === 'dine_in';
  const token = isDineIn ? tableToken : visit.table?.order_type === 'takeaway' ? visit.table.token : null;
  const table = token ? { table_token: token } : isDineIn && tableNumber ? { table_number: tableNumber } : {};

  const lineAmount = (line: CartLine, index: number) => {
    const lineCheck = check?.result?.items[index];
    return lineCheck ? checkedSubtotal(line, lineCheck) : lineTotal(line);
  };

  const pay = async () => {
    if (lock.current || !check || !settingsReady || !chosen) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    try {
      const response = await api.post('/orders', { order_type: orderType, payment_method: chosen, items: toInput(), ...table });
      const order = response.data.data as Order;
      queryClient.setQueryData(['order', order.code], order);
      // navigate React Router bisa tertunda (transition), jadi tandai dulu agar guard tidak lompat ke /cart.
      placed.current = true;
      // QRIS: layar tagihan. Bayar di kasir: langsung ke QR pesanan.
      navigate(chosen === 'cashier' ? `/orders/${order.code}` : `/orders/${order.code}/pay`, { replace: true });
      clear();
    } catch (caughtError) {
      const parsedError = parseError(caughtError);
      setError({
        message: ERROR_MESSAGE[parsedError.code ?? ''] ?? parsedError.message,
        code: parsedError.code,
        byItem: itemErrors(parsedError.errors),
        unfinished: parsedError.code === 'UNFINISHED_ORDER' ? parsedError.errors?.order_code?.[0] : undefined,
      });
      if (parsedError.code === 'DINE_IN_FULL' || parsedError.code === 'BRANCH_CLOSED') queryClient.invalidateQueries({ queryKey: ['settings-public'] });
      lock.current = false;
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl pb-6">
      <h1 className="mb-3 font-headline text-xl font-extrabold">Detail Pesanan</h1>

      <div className="mb-3 flex items-center justify-between rounded-2xl bg-surface-container-lowest p-4 shadow-sm">
        <div>
          <p className="text-xs text-on-surface-variant">Tipe pesanan</p>
          <p className="font-headline font-bold">{typeLabel(orderType)}{isDineIn && tableNumber && `, Meja ${tableNumber}`}</p>
          {isDineIn && mustType && !tableNumber && <p className="text-xs text-on-surface-variant">Nomor meja diisi kasir saat pesanan discan.</p>}
          <p className="text-xs text-on-surface-variant">{visit.branch.name}</p>
        </div>
        <Link to="/checkout/type" className="text-sm font-bold text-primary">Ubah</Link>
      </div>

      <ul className="mb-3 divide-y divide-surface-container-high rounded-2xl bg-surface-container-lowest px-4 shadow-sm">
        {lines.map((line, index) => (
          <li key={line.key} data-testid="review-item" className="flex justify-between gap-3 py-3 text-sm">
            <div className="min-w-0 wrap-anywhere">
              <p className="font-semibold">{line.qty}x {line.name}</p>
              {line.spice_level !== null && <p className="text-xs text-on-surface-variant">Pedas level {line.spice_level}</p>}
              {line.addons.length > 0 && <p className="text-xs text-on-surface-variant">{line.addons.map((addon) => addon.name).join(', ')}</p>}
              {line.note && <p className="truncate text-xs text-on-surface-variant">"{line.note}"</p>}
              {error?.byItem[index]?.map((message) => <p key={message} className="text-xs font-semibold text-error">{message}</p>)}
            </div>
            <span className="shrink-0 font-semibold">{rupiah(lineAmount(line, index))}</span>
          </li>
        ))}
        <li className="flex justify-between py-3">
          <span className="font-semibold">Total</span>
          <span className="font-headline text-lg font-extrabold">{rupiah(total)}</span>
        </li>
      </ul>

      <h2 className="mb-2 font-headline text-base font-bold">Metode pembayaran</h2>
      {!settingsReady && (
        <div className="mb-3 rounded-2xl bg-surface-container-lowest p-4 text-sm shadow-sm" aria-busy={!settingsError}>
          {settingsError ? (
            <>
              <p className="mb-2 text-on-error-container">Gagal memuat metode pembayaran.</p>
              <button type="button" onClick={() => refetchSettings()} className="font-bold text-primary underline">
                Coba lagi
              </button>
            </>
          ) : (
            <p className="text-on-surface-variant">Memuat metode pembayaran...</p>
          )}
        </div>
      )}
      <div role="radiogroup" aria-label="Metode pembayaran" className="mb-3 flex flex-col gap-2">
        {methods.map((paymentMethod) => {
          const meta = METHOD_META[paymentMethod.id];
          const active = chosen === paymentMethod.id;
          return (
            <button
              key={paymentMethod.id}
              type="button"
              role="radio"
              aria-checked={active}
              disabled={!paymentMethod.enabled || busy}
              onClick={() => setMethod(paymentMethod.id)}
              className={`flex items-center gap-3 rounded-2xl p-3 text-left shadow-sm disabled:opacity-50 ${
                active ? 'bg-secondary-fixed ring-2 ring-primary' : 'bg-surface-container-lowest'
              }`}
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-on-primary">
                <span className="icon" style={{ fontSize: 24 }}>{meta.icon}</span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-headline text-sm font-bold">
                  {paymentMethod.label || PAYMENT_LABEL[paymentMethod.id]}
                  {!paymentMethod.enabled && ' (Segera hadir)'}
                </span>
                <span className="block text-xs text-on-surface-variant">{meta.description}</span>
              </span>
              <span className="icon text-primary">{active ? 'radio_button_checked' : 'radio_button_unchecked'}</span>
            </button>
          );
        })}
      </div>
      <p className="mb-3 text-xs text-on-surface-variant">Harga akhir dihitung ulang oleh sistem.</p>

      {error?.unfinished && (
        <div ref={showInFull} className="mb-3 flex flex-col gap-2 rounded-2xl bg-secondary-fixed p-4" data-testid="unfinished-order">
          <p className="font-headline text-sm font-bold">{error.message}</p>
          <Link to={`/orders/${error.unfinished}/pay`} className="flex h-12 items-center justify-center rounded-xl bg-primary font-headline font-bold text-on-primary">
            Selesaikan pembayaran
          </Link>
          <CancelOrderButton code={error.unfinished} label="Batalkan pesanan itu" onCancelled={() => setError(null)} />
        </div>
      )}
      {error && !error.unfinished && (
        <div className="mb-3 rounded-lg bg-error-container p-3 text-xs text-on-error-container">
          <p>{error.message}</p>
          {(error.code === 'STOCK_INSUFFICIENT' || Object.keys(error.byItem).length > 0) && <Link to="/cart" className="mt-1 inline-block font-bold underline">Periksa keranjang</Link>}
          {error.code === 'TABLE_NUMBER_INVALID' && <Link to="/checkout/type" className="mt-1 inline-block font-bold underline">Ubah nomor meja</Link>}
          {error.code === 'DINE_IN_FULL' && <Link to="/checkout/type" className="mt-1 inline-block font-bold underline">Ganti tipe pesanan</Link>}
        </div>
      )}

      <button
        onClick={pay}
        disabled={busy || !!closedMessage || !check || !settingsReady || !chosen || (isDineIn && !isDineInKnown)}
        className="flex h-12 w-full items-center justify-center rounded-xl bg-primary font-headline font-bold text-on-primary shadow-md disabled:opacity-60"
      >
        {closedMessage
          ? 'Cabang sedang tutup'
          : busy
          ? 'Memproses...'
          : !check
            ? 'Memeriksa harga...'
          : chosen === 'cashier'
            ? `Pesan, bayar di kasir ${rupiah(total)}`
            : `Bayar ${rupiah(total)}`}
      </button>
    </div>
  );
}