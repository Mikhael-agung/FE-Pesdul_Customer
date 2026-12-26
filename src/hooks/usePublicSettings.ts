import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { PaymentMethodInfo, PublicSettings } from '../lib/types';


const DEFAULT_METHODS: PaymentMethodInfo[] = [{ id: 'qris', label: 'QRIS', enabled: true }];

export const usePublicSettings = () => {
    const settingsQuery = useQuery({
        queryKey: ['settings-public'],
        queryFn: async () => (await api.get('/settings/public')).data.data as PublicSettings,
        staleTime: 60_000,
        // Cabang bisa ditutup atau lewat jam tutup selagi halaman terbuka.
        refetchInterval: 60_000,
    });
    const ordering = settingsQuery.data?.ordering;
    const ready = settingsQuery.isSuccess;
    return {
        ...settingsQuery,
        ready,
        closedMessage: ordering && !ordering.open
            ? (ordering.reopens ? `Cabang sedang tutup. Buka lagi ${ordering.reopens}.` : 'Cabang sedang tidak menerima pesanan.')
            : null,
        dineInFull: settingsQuery.data?.dine_in_full ?? false,
        tableInput: settingsQuery.data?.table_input ?? null,
        methods: ready ? (settingsQuery.data?.payment_methods ?? DEFAULT_METHODS) : [],
    };
};