import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { QRCodeSVG } from 'qrcode.react';
import { CancelOrderButton } from '../components/CancelOrderButton';
import { Countdown } from '../components/Countdown';
import { ReceiptCard } from '../components/ReceiptCard';
import { StatusBadge } from '../components/StatusBadge';
import { useOrder } from '../hooks/useOrder';
import { usePublicSettings } from '../hooks/usePublicSettings';
import { api, parseError } from '../lib/api';
import { cleanTableNumber, dateTime, rupiah, typeLabel } from '../lib/format';
import type { Order, OrderStatus, OrderType } from '../lib/types';

const STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'paid', label: 'Dibayar' },
  { status: 'cooking', label: 'Dimasak' },
  { status: 'done', label: 'Siap' },
  { status: 'picked_up', label: 'Diambil' },
];


export default function OrderDetail() {
  const { code = '' } = useParams();
  const queryClient = useQueryClient();
  const orderQuery = useOrder(code, 10_000);
  const { tableInput } = usePublicSettings();
  const [confirm, setConfirm] = useState(false);
  const [tableNumber, setTableNumber] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [timedOut, setTimedOut] = useState(false);

  if (orderQuery.isLoading) return <p className="py-10 text-center text-sm">Memuat...</p>;
  if (orderQuery.isError || !orderQuery.data) return <p className="py-10 text-center text-sm text-error">Pesanan tidak ditemukan.</p>;
  const order = orderQuery.data;
  const isPastDeadline = new Date(order.expires_at).getTime() <= Date.now();
  const isExpired = order.status === 'expired' || (order.status === 'pending_payment' && (timedOut || isPastDeadline));

  // Ditutup sebelum batas bayarnya lewat berarti tagihannya yang gagal.
  const billFailed = order.payment_method === 'qris' && order.status === 'expired' && !isPastDeadline;

  const other: OrderType = order.order_type === 'dine_in' ? 'takeaway' : 'dine_in';

  const canGiveTable = other === 'dine_in' && tableInput !== null;

  const cancelChange = () => {
    setConfirm(false);
    setTableNumber('');
    setErrorMessage('');
  };

  const change = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setErrorMessage('');
    try {
      const response = await api.patch(`/orders/${code}/type`, { order_type: other, ...(canGiveTable && tableNumber && { table_number: tableNumber }) });
      queryClient.setQueryData(['order', code], response.data.data as Order);
      cancelChange();
    } catch (caughtError) {
      const parsedError = parseError(caughtError);
      setErrorMessage(parsedError.message);
      // Nomor meja salah: panelnya tetap terbuka supaya bisa langsung dibetulkan.
      if (parsedError.code === 'TABLE_NUMBER_INVALID') return;
      setConfirm(false);
      queryClient.invalidateQueries({ queryKey: ['order', code] });
    } finally {
      setBusy(false);
    }
  };

  const refundedTotal = order.refunded_total ?? 0;
  const currentStepIndex = STEPS.findIndex((step) => step.status === order.status);
  const cashierPending = order.payment_method === 'cashier' && order.status === 'pending_payment' && !isExpired;
  const showQr = !!order.qr_token && (order.status === 'paid' || cashierPending);

  return (
    <div className="mx-auto max-w-xl pb-6">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h1 className="font-headline text-xl font-extrabold">{order.code}</h1>
          <p className="text-xs text-on-surface-variant">{dateTime(order.created_at)} · {typeLabel(order.order_type)}{order.table_number && `, Meja ${order.table_number}`}</p>
        </div>
        <StatusBadge
          status={isExpired ? 'expired' : order.status}
          label={isExpired ? 'Kedaluwarsa' : cashierPending ? 'Bayar di kasir' : order.status_label}
        />
      </div>

      {order.status === 'pending_payment' && !cashierPending && !isExpired && (
        <Link to={`/orders/${order.code}/pay`} className="mb-3 flex h-12 items-center justify-center rounded-xl bg-primary font-headline font-bold text-on-primary">
          Lanjut bayar
        </Link>
      )}
      {order.status === 'pending_payment' && !isExpired && (
        <div className="mb-3">
          <CancelOrderButton code={order.code} />
        </div>
      )}
      {order.status === 'cancelled' && (
        <div className="mb-3 rounded-2xl bg-surface-container-high p-4 text-center">
          <p className="font-headline font-bold">Pesanan dibatalkan</p>
          <Link to="/" className="mt-3 flex h-11 items-center justify-center rounded-xl bg-primary font-headline font-bold text-on-primary">
            Buat pesanan baru
          </Link>
        </div>
      )}
      {refundedTotal > 0 && (
        <div className="mb-3 rounded-2xl bg-surface-container-high p-4 text-center" data-testid="refund-banner">
          <p className="font-headline font-bold">{order.status === 'refunded' ? 'Pesanan direfund' : 'Sebagian pesanan direfund'}</p>
          <p className="mt-1 text-sm">{rupiah(refundedTotal)} dikembalikan. Kalau uangnya belum kamu terima, hubungi kasir.</p>
        </div>
      )}
      {isExpired && (
        <div className="mb-3 rounded-2xl bg-error-container p-4 text-center text-on-error-container" data-testid="expired-banner">
          <p className="font-headline font-bold">{billFailed ? 'Tagihan gagal' : 'Waktu pembayaran habis'}</p>
          <p className="mt-1 text-xs">
            {order.payment_method === 'cashier'
              ? 'Pesanan kedaluwarsa karena tidak discan dan dibayar di kasir tepat waktu.'
              : billFailed
                ? 'Pembayaran tidak bisa diproses.'
                : 'Pesanan kedaluwarsa karena tidak dibayar dalam 15 menit.'}{' '}
            Silakan buat pesanan baru.
          </p>
          <Link to="/" className="mt-3 flex h-11 items-center justify-center rounded-xl bg-primary font-headline font-bold text-on-primary">
            Buat pesanan baru
          </Link>
        </div>
      )}

      {cashierPending && (
        <div className="mb-3 rounded-2xl bg-secondary-fixed p-4 text-center" data-testid="cashier-banner">
          <p className="text-xs text-on-surface-variant">Bayar di kasir</p>
          <p className="font-headline text-2xl font-extrabold">{rupiah(order.total)}</p>
          <p className="mt-1 text-xs">
            Datang ke restoran dan bayar sebelum <Countdown expiresAt={order.expires_at} onExpire={() => {
              setTimedOut(true);
              orderQuery.refetch();
            }} />
          </p>
        </div>
      )}

      {currentStepIndex >= 0 && (
        <ol className="mb-3 flex rounded-2xl bg-surface-container-lowest p-3 shadow-sm" aria-label="Progres pesanan">
          {STEPS.map((step, stepIndex) => (
            <li key={step.status} className="flex flex-1 flex-col items-center gap-1 text-center">
              <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${stepIndex <= currentStepIndex ? 'bg-primary text-on-primary' : 'bg-surface-container-high text-outline'}`}>
                {stepIndex < currentStepIndex ? <span className="icon" style={{ fontSize: 16 }}>check</span> : stepIndex + 1}
              </span>
              <span className={`text-[11px] ${stepIndex <= currentStepIndex ? 'font-bold' : 'text-outline'}`}>{step.label}</span>
            </li>
          ))}
        </ol>
      )}

      {showQr && order.qr_token && (
        <div className="mb-3 rounded-2xl bg-surface-container-lowest p-5 text-center shadow-sm">
          <p className="mb-3 text-sm font-semibold">
            {cashierPending ? 'Tunjukkan QR ini ke kasir untuk bayar dan memesan' : 'Tunjukkan QR ini ke kasir'}
          </p>
          <div className="mx-auto flex w-fit rounded-xl bg-white p-3">
            <QRCodeSVG value={order.qr_token} size={208} level="M" />
          </div>
          <p className="mt-3 text-xs text-on-surface-variant">Atau sebutkan kode pesanan</p>
          <p data-testid="order-code" className="font-headline text-lg font-extrabold tracking-wide">{order.code}</p>
          {order.order_type === 'dine_in' && !order.table_number && tableInput !== null && (
            <p className="mt-3 rounded-lg bg-surface-container p-3 text-xs">Sebutkan nomor mejamu ke kasir, supaya pesanan diantar ke meja yang benar.</p>
          )}
        </div>
      )}

      {(order.status === 'cooking' || order.status === 'done') && (
        <div className="mb-3 rounded-2xl bg-secondary-fixed p-4 text-center">
          <p className="font-headline font-bold">{order.status === 'done' ? 'Pesanan siap, silakan ambil!' : 'Pesanan sedang dimasak'}</p>
          {order.status === 'cooking' && (order.estimate_minutes ?? 0) > 0 && (
            <p className="text-sm">Estimasi sekitar {order.estimate_minutes} menit</p>
          )}
        </div>
      )}
      {(order.status === 'paid' || cashierPending) && order.estimate_minutes === null && (
        <p className="mb-3 text-center text-xs text-on-surface-variant">Estimasi muncul setelah QR discan kasir.</p>
      )}

      {/* key: struk memuat tipe pesanan, meja, nama kasir, dan refund, jadi dimuat ulang bila salah satunya berubah */}
      {(currentStepIndex >= 0 || order.status === 'refunded') && <ReceiptCard key={`${order.order_type}:${order.table_number}:${order.status === 'paid'}:${refundedTotal}`} code={order.code} />}

      {order.can_change_type && !isExpired && (
        <div className="mb-3 rounded-2xl bg-surface-container-lowest p-4 shadow-sm">
          {!confirm ? (
            <button onClick={() => setConfirm(true)} className="w-full text-left text-sm font-bold text-primary">
              Ganti ke {typeLabel(other)}
            </button>
          ) : (
            <form onSubmit={change}>
              <p className="mb-3 text-sm">QR lama akan hangus dan diganti QR baru. Lanjut ganti ke <b>{typeLabel(other)}</b>?</p>
              {canGiveTable && (
                <div className="mb-3">
                  <label htmlFor="table-number" className="text-sm font-bold">Nomor meja</label>
                  <p id="table-number-hint" className="mb-2 text-xs text-on-surface-variant">Belum dapat meja? Kosongkan saja, nanti diisi kasir.</p>
                  <input
                    id="table-number"
                    aria-describedby="table-number-hint"
                    value={tableNumber}
                    onChange={(changeEvent) => setTableNumber(cleanTableNumber(changeEvent.target.value))}
                    placeholder="mis. A1"
                    autoComplete="off"
                    autoCapitalize="characters"
                    className="h-12 w-full rounded-xl bg-surface-container-low px-4 text-center font-headline text-xl font-extrabold placeholder:font-normal placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              )}
              <div className="flex gap-2">
                <button type="button" onClick={cancelChange} className="h-10 flex-1 rounded-lg bg-surface-container-high text-sm font-semibold">Batal</button>
                <button type="submit" disabled={busy} className="h-10 flex-1 rounded-lg bg-primary text-sm font-bold text-on-primary disabled:opacity-60">
                  {busy ? 'Memproses...' : 'Ya, ganti'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
      {errorMessage && <p className="mb-3 rounded-lg bg-error-container p-3 text-xs text-on-error-container">{errorMessage}</p>}

      <ul className="divide-y divide-surface-container-high rounded-2xl bg-surface-container-lowest px-4 shadow-sm">
        {order.items.map((orderItem, itemIndex) => (
          <li key={itemIndex} className="flex justify-between gap-3 py-3 text-sm">
            <div className="min-w-0 wrap-anywhere">
              <p className="font-semibold">{orderItem.qty}x {orderItem.name}</p>
              {orderItem.spice_level !== null && <p className="text-xs text-on-surface-variant">Pedas level {orderItem.spice_level}</p>}
              {!!orderItem.addons?.length && <p className="text-xs text-on-surface-variant">{orderItem.addons.map((addon) => addon.name).join(', ')}</p>}
              {orderItem.note && <p className="truncate text-xs text-on-surface-variant">"{orderItem.note}"</p>}
            </div>
            <span className="shrink-0 font-semibold">{rupiah(orderItem.subtotal ?? orderItem.qty * orderItem.unit_price)}</span>
          </li>
        ))}
        <li className="flex justify-between py-3">
          <span className="font-semibold">Total</span>
          <span className="font-headline font-extrabold">{rupiah(order.total)}</span>
        </li>
      </ul>
    </div>
  );
}