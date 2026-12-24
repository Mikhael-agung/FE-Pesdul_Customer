import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import { Countdown } from "../components/Countdown";
import { useOrder } from "../hooks/useOrder";
import { usePaymentStatus } from "../hooks/usePaymentStatus";
import { api, parseError } from "../lib/api";
import { rupiah } from "../lib/format";
import type { Order } from "../lib/types";

export default function Pay() {
  const { code = "" } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const order = useOrder(code);
  const pending = order.data?.status === "pending_payment";
  const status = usePaymentStatus(code, !!pending && order.data?.payment_method !== "cashier");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  // Status berubah dari polling: sinkronkan order, lalu pindah ke detail bila sudah dibayar.
  const orderStatus = status.data?.order_status;
  useEffect(() => {
    if (!orderStatus || orderStatus === "pending_payment") return;
    queryClient.invalidateQueries({ queryKey: ["order", code] });
    if (orderStatus === "paid") navigate(`/orders/${code}`, { replace: true });
  }, [orderStatus, code, navigate, queryClient]);

  if (order.isLoading)
    return <p className="py-10 text-center text-sm">Memuat...</p>;
  if (order.isError || !order.data)
    return (
      <p className="py-10 text-center text-sm text-error">
        Pesanan tidak ditemukan.
      </p>
    );

  const currentOrder = order.data;
  if(currentOrder.payment_method === "cashier") return <Navigate to={`/orders/${code}`} replace />;
  const pay = status.data?.payment ?? currentOrder.payment;

  if (currentOrder.status === "expired")
    return (
      <div className="mx-auto flex max-w-xl flex-col items-center gap-3 py-16 text-center">
        <span className="icon text-error" style={{ fontSize: 56 }}>
          timer_off
        </span>
        <h1 className="font-headline text-lg font-extrabold">
          Pesanan kedaluwarsa
        </h1>
        <p className="text-sm text-on-surface-variant">
          Waktu pembayaran 15 menit habis. Silakan buat pesanan baru.
        </p>
        <Link
          to="/"
          className="rounded-xl bg-primary px-5 py-3 text-sm font-bold text-on-primary"
        >
          Kembali ke menu
        </Link>
      </div>
    );

  if (!pending)
    return (
      <div className="py-16 text-center">
        <Link
          to={`/orders/${code}`}
          className="font-bold text-primary underline"
        >
          Lihat pesanan
        </Link>
      </div>
    );

  const failed = pay && (pay.status === "failed" || pay.status === "expired");

  const retry = async () => {
    setBusy(true);
    setMessage("");
    try {
      const response = await api.post(`/orders/${code}/payment/retry`);
      queryClient.setQueryData(["order", code], response.data.data as Order);
      queryClient.invalidateQueries({ queryKey: ["pay-status", code] });
    } catch (caughtError) {
      setMessage(parseError(caughtError).message);
      queryClient.invalidateQueries({ queryKey: ["order", code] });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md text-center">
      <h1 className="font-headline text-xl font-extrabold">
        Bayar dengan QRIS
      </h1>
      <p className="mt-1 text-xs text-on-surface-variant">
        Kode pesanan {currentOrder.code}
      </p>

      <div className="my-4 rounded-2xl bg-surface-container-lowest p-5 shadow-sm">
        <p className="text-xs text-on-surface-variant">Sisa waktu bayar</p>
        <p className="font-headline text-3xl font-extrabold">
          <Countdown
            expiresAt={currentOrder.expires_at}
            onExpire={() => queryClient.invalidateQueries({ queryKey: ["order", code] })}
          />
        </p>

        <div className="mx-auto my-4 flex w-fit rounded-xl bg-white p-3">
          {failed ? (
            <div className="flex h-56 w-56 items-center justify-center text-sm text-error">
              Tagihan gagal/kedaluwarsa
            </div>
          ) : pay?.qr_string ? (
            <QRCodeSVG value={pay.qr_string} size={224} level="M" />
          ) : pay?.qr_url ? (
            <img src={pay.qr_url} alt="QRIS" className="h-56 w-56" />
          ) : (
            <div className="h-56 w-56" />
          )}
        </div>

        <p className="text-xs text-on-surface-variant">Total</p>
        <p className="font-headline text-xl font-extrabold">
          {rupiah(currentOrder.total)}
        </p>

        {/* wajib hapus */} 
        {import.meta.env.DEV && pay?.qr_url && (
          <div className="mt-4 flex flex-col gap-2 border-t border-outline-variant pt-4 text-xs">
            <p className="font-bold text-on-surface-variant">Mode sandbox</p>
            <button
              onClick={() => navigator.clipboard.writeText(pay.qr_url!)}
              className="h-10 rounded-lg bg-surface-container-high font-semibold"
            >
              Salin URL QR
            </button>
            <a
              href={pay.qr_url}
              target="_blank"
              rel="noreferrer"
              className="flex h-10 items-center justify-center rounded-lg bg-surface-container-high font-semibold"
            >
              Buka gambar QR
            </a>
            <a
              href="https://simulator.sandbox.midtrans.com/v2/qris/index"
              target="_blank"
              rel="noreferrer"
              className="flex h-10 items-center justify-center rounded-lg bg-primary font-semibold text-on-primary"
            >
              Buka simulator Midtrans
            </a>
          </div>
        )}
      </div>

      {message && (
        <p className="mb-3 rounded-lg bg-error-container p-3 text-xs text-on-error-container">
          {message}
        </p>
      )}

      {failed ? (
        <button
          onClick={retry}
          disabled={busy}
          className="h-12 w-full rounded-xl bg-primary font-headline font-bold text-on-primary disabled:opacity-60"
        >
          {busy ? "Membuat ulang..." : "Buat ulang tagihan"}
        </button>
      ) : (
        <button
          onClick={() => status.refetch()}
          disabled={status.isFetching}
          className="h-12 w-full rounded-xl bg-primary font-headline font-bold text-on-primary disabled:opacity-60"
        >
          {status.isFetching ? "Memeriksa..." : "Cek status pembayaran"}
        </button>
      )}
      <p className="mt-3 text-xs text-on-surface-variant">
        Status diperiksa otomatis tiap 5 detik.
      </p>
    </div>
  );
}
