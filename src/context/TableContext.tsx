import { createContext, useContext, useMemo, type ReactNode } from 'react';

// DUMMY: nanti outlet & meja dari QR meja, divalidasi backend. Contoh: /?outlet=tebet&meja=12
const OUTLET_NAMES: Record<string, string> = {
    tebet: 'Cabang Tebet Raya',
    surabaya: 'Cabang Surabaya Pusat',
    bandung: 'Cabang Dago',
};
const STORAGE_KEY = 'pesduls_table';


type TableInfo = { outlet: string; meja: string };

const TableContext = createContext<TableInfo>(null!);
export const useTable = () => useContext(TableContext);

export function TableProvider({ children }: { children: ReactNode }) {
    const tableInfo = useMemo<TableInfo>(() => {
        const urlParams = new URLSearchParams(window.location.search);
        const outletKey = urlParams.get('outlet');
        const tableNumber = urlParams.get('meja');

        if (outletKey && OUTLET_NAMES[outletKey] && tableNumber) {
            const scannedTable = { outlet: OUTLET_NAMES[outletKey], meja: tableNumber };
            try {
                sessionStorage.setItem(STORAGE_KEY, JSON.stringify(scannedTable));
            } catch {
                /* abaikan */
            }
            return scannedTable;
        }

        try {
            const savedTable = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');
            if (savedTable?.outlet && savedTable?.meja) return savedTable as TableInfo;
        } catch {
            /* abaikan */
        }
        return { outlet: OUTLET_NAMES.tebet, meja: '12' };
    }, []);

    return <TableContext.Provider value={tableInfo}>{children}</TableContext.Provider>;
}