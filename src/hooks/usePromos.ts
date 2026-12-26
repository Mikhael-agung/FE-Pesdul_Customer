import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { Promo } from '../lib/types';

export const usePromos = () =>
  useQuery({
    queryKey: ['promos'],
    queryFn: async () => (await api.get('/promos')).data.data as Promo[],
    staleTime: 5 * 60_000,
  });
