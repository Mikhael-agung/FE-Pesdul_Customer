import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useBrand } from '../hooks/useBrand';
import { StoreContext } from '../hooks/useStore';
import { api, parseError } from '../lib/api';
import { DEFAULT_SLUG, openVisit, restoreVisit, scannedAddress, type Branch, type Visit } from '../lib/visit';
import type { OrderType } from '../lib/types';
import { StoreScreen } from '../components/StoreScreen';

type State =
  | { phase: 'loading'; slug: string; token: string | null }
  | { phase: 'choose'; slug: string; branches: Branch[] }
  | { phase: 'invalid-qr'; slug: string }
  | { phase: 'failed'; slug: string; token: string | null; message: string }
  | { phase: 'ready'; visit: Visit };

type TableReply = { branch: Branch; order_type: OrderType; table: { number: string } | null };

function initialState(company: string | null): State {
  const slug = company ?? DEFAULT_SLUG;
  const token = scannedAddress()?.token ?? null;
  const visit = token ? null : restoreVisit(slug);
  return visit ? { phase: 'ready', visit } : { phase: 'loading', slug, token };
}

/** Hasilnya: kunjungan yang siap dipakai, atau daftar cabang untuk dipilih. */
async function resolve(slug: string, token: string | null, signal: AbortSignal): Promise<Visit | Branch[]> {
  if (token) {
    const scan = (await api.get<{ data: TableReply }>(`/companies/${slug}/tables/${encodeURIComponent(token)}`, { signal })).data.data;
    return { slug, branch: scan.branch, table: { token, number: scan.table?.number ?? null, order_type: scan.order_type }, hasOtherBranches: false };
  }
  const branches = (await api.get<{ data: Branch[] }>(`/companies/${slug}/branches`, { signal })).data.data;
  return branches.length === 1 ? { slug, branch: branches[0], table: null, hasOtherBranches: false } : branches;
}

/** Tentukan usaha, cabang, dan meja sebelum aplikasi dibuka, supaya menu dan pesanan tidak pernah salah cabang. */
export function StoreProvider({ children }: { children: ReactNode }) {
  const { slug: company } = useBrand();
  const queryClient = useQueryClient();
  const [state, setState] = useState<State>(() => initialState(company));

  const open = useCallback(
    (visit: Visit) => {
      openVisit(visit, visit.slug === company ? company : null);
      queryClient.clear(); // menu dan stok cabang sebelumnya
      setState({ phase: 'ready', visit });
    },
    [company, queryClient],
  );

  useEffect(() => {
    if (state.phase !== 'loading') return;
    const { slug, token } = state;
    const controller = new AbortController();
    resolve(slug, token, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        if (Array.isArray(result)) setState({ phase: 'choose', slug, branches: result });
        else open(result);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        const { code, message } = parseError(error);
        if (code === 'TABLE_NOT_FOUND') setState({ phase: 'invalid-qr', slug });
        else if (code === 'COMPANY_NOT_FOUND' && slug !== DEFAULT_SLUG) setState({ phase: 'loading', slug: DEFAULT_SLUG, token: null });
        else setState({ phase: 'failed', slug, token, message });
      });
    return () => controller.abort();
  }, [state, open]);

  const visit = state.phase === 'ready' ? state.visit : null;
  const store = useMemo(
    () => visit && { visit, changeBranch: () => setState({ phase: 'loading', slug: visit.slug, token: null }) },
    [visit],
  );
  if (store) return <StoreContext value={store}>{children}</StoreContext>;

  if (state.phase === 'choose') {
    const { slug, branches } = state;
    if (branches.length === 0) return <StoreScreen title="Belum ada cabang yang buka" text="Coba lagi nanti, atau tanya staf restoran." />;
    return (
      <StoreScreen title="Pilih cabang" text="Menu dan pesananmu mengikuti cabang ini. Sudah di meja? Scan QR di meja saja.">
        <ul className="flex flex-col gap-2">
          {branches.map((branch) => (
            <li key={branch.code}>
              <button
                onClick={() => open({ slug, branch, table: null, hasOtherBranches: true })}
                className="flex min-h-16 w-full items-center gap-3 rounded-2xl bg-surface-container-lowest p-4 text-left shadow-sm transition-transform active:scale-[0.99]"
              >
                <span className="min-w-0 flex-1">
                  <span className="block font-headline font-bold wrap-anywhere">{branch.name}</span>
                  {branch.address && <span className="block text-xs text-on-surface-variant">{branch.address}</span>}
                </span>
                <span className="icon text-primary">chevron_right</span>
              </button>
            </li>
          ))}
        </ul>
      </StoreScreen>
    );
  }
  if (state.phase === 'invalid-qr')
    return (
      <StoreScreen
        title="QR tidak berlaku"
        text="QR ini mungkin sudah diganti. Scan ulang QR di meja, atau minta bantuan staf."
        action={{ label: 'Pesan tanpa QR meja', run: () => setState({ phase: 'loading', slug: state.slug, token: null }) }}
      />
    );
  if (state.phase === 'failed')
    return (
      <StoreScreen
        title="Restoran belum bisa dibuka"
        text={state.message}
        action={{ label: 'Coba lagi', run: () => setState({ phase: 'loading', slug: state.slug, token: state.token }) }}
      />
    );
  return <p className="py-20 text-center text-sm text-on-surface-variant" role="status">Memuat restoran...</p>;
}
