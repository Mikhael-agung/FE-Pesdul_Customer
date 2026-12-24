import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { addonsPrice } from '../lib/addons';
import { useStore } from '../hooks/useStore';
import { DEFAULT_SLUG } from '../lib/visit';
import type { CartAddon, CartItemInput, Menu, OrderType } from '../lib/types';

export type CartLine = {
    key: string;
    menu_id: number;
    name: string;
    price: number;
    image_url: string;
    qty: number;
    spice_level: number | null;
    note: string;
    addons: CartAddon[];
};

/** Perkiraan sebelum divalidasi BE. */
export const lineTotal = (line: CartLine) => line.qty * (line.price + addonsPrice(line.addons));

type Ctx = {
    lines: CartLine[];
    orderType: OrderType | null;
    setOrderType: (t: OrderType | null) => void;
    /** Nomor meja yang diketik. undefined: belum ditanya, null: belum dapat meja. */
    typedTable: string | null | undefined;
    setTypedTable: (tableNumber: string | null) => void;
    add: (m: Menu, spice?: number | null, note?: string, qty?: number, addons?: CartAddon[]) => void;
    setQty: (key: string, qty: number) => void;
    setNote: (key: string, note: string) => void;
    remove: (key: string) => void;
    clear: () => void;
    count: number;
    total: number;
    toInput: () => CartItemInput[];
};

/** Menu tiap usaha berbeda, jadi keranjangnya juga dipisah. */
const cartKey = (slug: string) => (slug === DEFAULT_SLUG ? 'pesduls_cart' : `pesduls_cart:${slug}`);
const MAX_QTY = 99;
const CartContext = createContext<Ctx>(null!);
export const useCart = () => useContext(CartContext);

function isValidAddon(value: unknown): value is CartAddon {
    if (typeof value !== 'object' || value === null) return false;
    const addon = value as Record<string, unknown>;
    return typeof addon.id === 'number' && typeof addon.name === 'string' && typeof addon.price === 'number';
}

// Keranjang yang disimpan sebelum ada add-on tidak punya `addons`.
type StoredLine = Omit<CartLine, 'addons'> & { addons?: CartAddon[] };

function isValidLine(value: unknown): value is StoredLine {
    if (typeof value !== 'object' || value === null) return false;
    const line = value as Record<string, unknown>;
    return (
        typeof line.key === 'string' &&
        typeof line.menu_id === 'number' &&
        typeof line.name === 'string' &&
        typeof line.price === 'number' &&
        typeof line.image_url === 'string' &&
        typeof line.qty === 'number' &&
        line.qty >= 1 && line.qty <= MAX_QTY && (line.spice_level === null || typeof line.spice_level === 'number') && typeof line.note === 'string' &&
        (line.addons === undefined || (Array.isArray(line.addons) && line.addons.every(isValidAddon)))
    );
}

function load(key: string): CartLine[] {
    try {
        const parsed = JSON.parse(localStorage.getItem(key) ?? '[]');
        return Array.isArray(parsed) ? parsed.filter(isValidLine).map((line) => ({ ...line, addons: line.addons ?? [] })) : [];
    } catch {
        return [];
    }
}

export function CartProvider({ children }: { children: ReactNode }) {
    const { visit } = useStore();
    const storageKey = cartKey(visit.slug);
    // QR sudah menentukan tipe pesanan, jadi pelanggan tidak perlu memilih lagi.
    const scannedType = visit.table?.order_type ?? null;
    const [lines, setLines] = useState<CartLine[]>(() => load(storageKey));
    const [orderType, setOrderType] = useState<OrderType | null>(scannedType);
    const [typedTable, setTypedTable] = useState<string | null>();

    useEffect(() => {
        try {
            localStorage.setItem(storageKey, JSON.stringify(lines));
        } catch {
            /* abaikan */
        }
    }, [lines, storageKey]);

    const add: Ctx['add'] = useCallback((m, spice = null, note = '', qty = 1, addons = []) => {
        const addonKey = addons.map((addon) => addon.id).sort((a, b) => a - b).join(',');
        const key = `${m.id}:${spice ?? 0}${addonKey && `:${addonKey}`}`;
        const cleanNote = note.trim().slice(0, 200);
        setLines((ls) => {
            const i = ls.findIndex((l) => l.key === key);
            if (i >= 0) {
                const c = [...ls];
                c[i] = {
                    ...c[i],
                    qty: Math.min(MAX_QTY, c[i].qty + qty),
                    price: m.price,
                    addons,
                    note: cleanNote || c[i].note,
                };
                return c;
            }
            return [
                ...ls,
                { key, menu_id: m.id, name: m.name, price: m.price, image_url: m.image_url, qty: Math.min(MAX_QTY, qty), spice_level: spice, note: cleanNote, addons },
            ];
        });
    }, []);

    const setQty: Ctx['setQty'] = useCallback(
        (key, qty) =>
            setLines((ls) =>
                qty <= 0
                    ? ls.filter((l) => l.key !== key)
                    : ls.map((l) => (l.key === key ? { ...l, qty: Math.min(MAX_QTY, qty) } : l)),
            ),
        [],
    );
    const setNote: Ctx['setNote'] = useCallback(
        (key, note) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, note: note.slice(0, 200) } : l))),
        [],
    );
    const remove = useCallback((key: string) => setLines((ls) => ls.filter((l) => l.key !== key)), []);
    const clear = useCallback(() => {
        setLines([]);
        setOrderType(scannedType);
        setTypedTable(undefined);
    }, [scannedType]);

    const value = useMemo<Ctx>(
        () => ({
            lines,
            orderType,
            setOrderType,
            typedTable,
            setTypedTable,
            add,
            setQty,
            setNote,
            remove,
            clear,
            count: lines.reduce((s, l) => s + l.qty, 0),
            total: lines.reduce((s, l) => s + lineTotal(l), 0),
            toInput: () =>
                lines.map((l) => ({
                    menu_id: l.menu_id,
                    qty: l.qty,
                    spice_level: l.spice_level,
                    note: l.note.trim() || null,
                    addon_ids: l.addons.map((addon) => addon.id),
                })),
        }),
        [lines, orderType, typedTable, add, setQty, setNote, remove, clear],
    );

    return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
