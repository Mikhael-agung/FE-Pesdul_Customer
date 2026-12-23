import { useEffect, useState } from 'react';
import { api } from '../lib/api';

export function ReceiptCard({ code }: { code: string }) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => () => {
    if (imageUrl) URL.revokeObjectURL(imageUrl);
  }, [imageUrl]);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const response = await api.get<Blob>(`/orders/${code}/receipt`, { params: { format: 'png' }, responseType: 'blob' });
      setImageUrl(URL.createObjectURL(response.data));
    } catch {
      setError('Struk gagal dimuat. Coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  const save = () => {
    if (!imageUrl) return;
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `receipt-${code}.png`;
    link.click();
  };

  return (
    <div className="mb-3 rounded-2xl bg-surface-container-lowest p-4 shadow-sm">
      {!imageUrl ? (
        <button
          onClick={load}
          disabled={loading}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary font-headline font-bold text-on-primary disabled:opacity-60"
        >
          <span className="icon" style={{ fontSize: 20 }}>receipt_long</span>
          {loading ? 'Memuat struk...' : 'Lihat Struk'}
        </button>
      ) : (
        <>
          <img src={imageUrl} alt={`Struk ${code}`} className="mx-auto w-full max-w-sm rounded-lg border border-surface-container-high" />
          <button
            onClick={save}
            className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary font-headline font-bold text-on-primary"
          >
            <span className="icon" style={{ fontSize: 20 }}>download</span>
            Simpan Struk
          </button>
        </>
      )}
      {error && <p className="mt-2 text-center text-xs text-error">{error}</p>}
    </div>
  );
}
