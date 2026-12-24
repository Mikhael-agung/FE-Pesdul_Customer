import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { WaitlistEntry } from '../lib/types';

/** Nomor antrean pelanggan hari ini di cabang ini. Hanya dipantau terus selama masih berjalan. */
export const useWaitlist = () =>
  useQuery({
    queryKey: ['waitlist'],
    queryFn: async () => (await api.get('/waitlist')).data.data as WaitlistEntry | null,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'called' ? 5000 : status === 'waiting' ? 10_000 : false;
    },
  });
