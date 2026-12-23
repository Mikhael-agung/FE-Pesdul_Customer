import { Link } from 'react-router-dom';
import { useDineIn } from '../hooks/useDineIn';

/** Jalan kembali ke nomor antrean dari halaman menu. */
export function WaitlistBanner() {
  const { entry, isBlocked } = useDineIn();
  if (!entry || !(entry.status === 'waiting' || entry.status === 'called' || (entry.status === 'seated' && isBlocked))) return null;
  const isCalled = entry.status === 'called';
  return (
    <Link to="/checkout/waitlist" className={`mb-3 flex min-h-12 items-center justify-between gap-3 rounded-xl px-4 py-2 text-sm font-bold shadow-sm ${isCalled ? 'bg-primary text-on-primary' : 'bg-secondary-fixed'}`}>
      {isCalled ? `Nomor ${entry.number} dipanggil, datang ke pelayan` : entry.status === 'seated' ? `Meja ${entry.table_number} untukmu` : `Nomor antreanmu ${entry.number}`}
      <span className="icon">chevron_right</span>
    </Link>
  );
}
