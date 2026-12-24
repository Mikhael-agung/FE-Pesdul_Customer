import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { isFinal } from '../lib/format';
import type { Order } from '../lib/types';

export const useOrder = (code: string, pollMs: number | false = false) =>
  useQuery({
    queryKey: ['order', code],
    // Kode dari alamat halaman: tanpa encode, "..%2Fauth%2Fme" membelokkan request ke rute API lain.
    queryFn: async () => (await api.get(`/orders/${encodeURIComponent(code)}`)).data.data as Order,
    refetchInterval: (query) => (pollMs && !isFinal(query.state.data?.status) ? pollMs : false),
  });
