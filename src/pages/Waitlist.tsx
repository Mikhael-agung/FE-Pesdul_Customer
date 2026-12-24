import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Countdown } from '../components/Countdown';
import { useDineIn } from '../hooks/useDineIn';
import { useStore } from '../hooks/useStore';
import { useWaitlist } from '../hooks/useWaitlist';
import { api, parseError } from '../lib/api';
import type { WaitlistEntry } from '../lib/types';

const MAX_PARTY = 20;
const primary = 'flex h-12 w-full items-center justify-center rounded-xl bg-primary font-headline font-bold text-on-primary shadow-md disabled:opacity-60';
const stepper = 'flex h-12 w-12 items-center justify-center rounded-xl bg-surface-container-high disabled:opacity-40';

export default function Waitlist() {
  const { visit } = useStore();
  const { isFull, isBlocked, isReady } = useDineIn();
  const waitlist = useWaitlist();
  const queryClient = useQueryClient();
  const [partySize, setPartySize] = useState(2);
  const [isConfirming, setIsConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const entry = waitlist.data;
  const isActive = entry?.status === 'waiting' || entry?.status === 'called';

  const run = async (action: () => Promise<WaitlistEntry | null>) => {
    setBusy(true);
    setErrorMessage('');
    try {
      const updated = await action();
      if (updated) queryClient.setQueryData(['waitlist'], updated);
    } catch (caughtError) {
      setErrorMessage(parseError(caughtError).message);
    } finally {
      // Status penuh dan nomor bisa berubah dari sisi pelayan, jadi selalu ambil yang terbaru.
      await Promise.all([queryClient.invalidateQueries({ queryKey: ['waitlist'] }), queryClient.invalidateQueries({ queryKey: ['settings-public'] })]);
      setIsConfirming(false);
      setBusy(false);
    }
  };
  const join = () => run(async () => (await api.post('/waitlist', { party_size: partySize })).data.data as WaitlistEntry);
  const cancel = () => run(async () => {
    await api.delete('/waitlist');
    return null;
  });

  if (waitlist.isError)
    return (
      <div className="py-10 text-center text-sm">
        <p className="mb-2 text-error">Gagal memuat antrean.</p>
        <button onClick={() => waitlist.refetch()} className="rounded-lg bg-surface-container-high px-4 py-2 font-semibold">Coba lagi</button>
      </div>
    );
  if (!isReady || waitlist.isLoading) return <p className="py-10 text-center text-sm">Memuat...</p>;

  return (
    <div className="mx-auto max-w-xl pb-6">
      <h1 className="font-headline text-xl font-extrabold">Antrean meja</h1>
      <p className="mb-4 text-xs text-on-surface-variant">{visit.branch.name}</p>

      {entry && isActive && (
        <section data-testid="waitlist-ticket" className={`mb-3 rounded-2xl p-5 text-center shadow-sm ${entry.status === 'called' ? 'bg-secondary-fixed ring-2 ring-primary' : 'bg-surface-container-lowest'}`}>
          <p className="text-sm text-on-surface-variant">Nomormu</p>
          <p className="font-headline text-7xl font-extrabold leading-tight tabular-nums">{entry.number}</p>
          <div aria-live="polite">
            {entry.status === 'called' ? (
              <>
                <p className="font-headline text-lg font-bold">Giliranmu, Meja {entry.table_number}</p>
                <p className="mt-1 text-sm">
                  Datang ke pelayan sebelum{' '}
                  <b>{entry.call_expires_at && <Countdown expiresAt={entry.call_expires_at} onExpire={() => waitlist.refetch()} />}</b> habis. Lewat dari itu, meja ditawarkan ke nomor berikutnya.
                </p>
              </>
            ) : (
              <>
                <p className="font-headline text-lg font-bold">{entry.position === 1 ? 'Kamu berikutnya' : `${(entry.position ?? 1) - 1} nomor di depanmu`}</p>
                <p className="mt-1 text-sm text-on-surface-variant">Untuk {entry.party_size} orang. Buka halaman ini supaya tahu saat dipanggil, waktu datangnya 5 menit.</p>
              </>
            )}
          </div>
        </section>
      )}
      {isActive &&
        (isConfirming ? (
          <div className="rounded-2xl bg-surface-container-lowest p-4 shadow-sm">
            <p className="mb-3 text-sm">Nomormu akan hilang. Kalau antre lagi, mulai dari belakang.</p>
            <div className="flex gap-2">
              <button onClick={() => setIsConfirming(false)} className="h-11 flex-1 rounded-lg bg-surface-container-high text-sm font-semibold">Tetap antre</button>
              <button onClick={cancel} disabled={busy} className="h-11 flex-1 rounded-lg bg-primary text-sm font-bold text-on-primary disabled:opacity-60">
                {busy ? 'Memproses...' : 'Ya, batalkan'}
              </button>
            </div>
          </div>
        ) : (
          <button onClick={() => setIsConfirming(true)} className="h-11 w-full text-sm font-bold text-primary">Batalkan nomor</button>
        ))}

      {entry?.status === 'seated' && (
        <section data-testid="waitlist-ticket" className="mb-3 rounded-2xl bg-secondary-fixed p-5 text-center">
          <p className="font-headline text-2xl font-extrabold">Meja {entry.table_number} untukmu</p>
          <p className="mt-1 text-sm">{isBlocked ? 'Scan QR di meja itu untuk memesan. Berlaku 30 menit sejak dikonfirmasi pelayan.' : 'Silakan pesan dari sini.'}</p>
          {!isBlocked && <Link to="/" className={`${primary} mt-4`}>Lihat menu</Link>}
        </section>
      )}

      {!isActive && entry?.status !== 'seated' && (
        <>
          {entry?.status === 'no_show' && <p className="mb-3 rounded-lg bg-amber-100 p-3 text-xs text-amber-800">Nomor {entry.number} hangus karena belum datang ke pelayan. Kamu bisa ambil nomor baru.</p>}
          {isFull ? (
            <section className="rounded-2xl bg-surface-container-lowest p-5 shadow-sm">
              <p className="font-headline font-bold" id="party-label">Untuk berapa orang?</p>
              <div className="my-4 flex items-center justify-center gap-5" role="group" aria-labelledby="party-label">
                <button aria-label="Kurangi" disabled={partySize <= 1} onClick={() => setPartySize(partySize - 1)} className={stepper}><span className="icon">remove</span></button>
                <output className="w-14 text-center font-headline text-4xl font-extrabold tabular-nums">{partySize}</output>
                <button aria-label="Tambah" disabled={partySize >= MAX_PARTY} onClick={() => setPartySize(partySize + 1)} className={stepper}><span className="icon">add</span></button>
              </div>
              <button onClick={join} disabled={busy} className={primary}>{busy ? 'Memproses...' : 'Ambil nomor antrean'}</button>
            </section>
          ) : (
            <section className="rounded-2xl bg-surface-container-lowest p-5 text-center shadow-sm">
              <p className="mb-4 text-sm">Masih ada tempat, jadi kamu bisa langsung memesan.</p>
              <Link to="/" className={primary}>Lihat menu</Link>
            </section>
          )}
        </>
      )}
      {errorMessage && <p role="alert" className="mt-3 rounded-lg bg-error-container p-3 text-xs text-on-error-container">{errorMessage}</p>}
    </div>
  );
}
