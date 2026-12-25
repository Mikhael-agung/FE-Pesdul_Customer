import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, parseError } from '../lib/api';

/** Batalkan pesanan yang belum dibayar, supaya bisa memesan lagi. */
export function CancelOrderButton({ code, label = 'Batalkan pesanan', onCancelled }: { code: string; label?: string; onCancelled?: () => void }) {
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const cancel = async () => {
    if (!window.confirm(`Batalkan pesanan ${code}?`)) return;
    setBusy(true);
    setErrorMessage('');
    try {
      await api.post(`/orders/${code}/cancel`);
      onCancelled?.();
    } catch (caughtError) {
      setErrorMessage(parseError(caughtError).message);
    } finally {
      // Status pesanan, riwayat, dan stok menu ikut berubah. Gagal batal pun bisa berarti pesanannya sudah dibayar.
      void queryClient.invalidateQueries();
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" onClick={cancel} disabled={busy} className="h-12 w-full rounded-xl border border-error bg-surface-container-lowest font-headline font-bold text-error disabled:opacity-60">
        {busy ? 'Membatalkan...' : label}
      </button>
      {errorMessage && <p role="alert" className="mt-2 rounded-lg bg-error-container p-3 text-xs text-on-error-container">{errorMessage}</p>}
    </>
  );
}
