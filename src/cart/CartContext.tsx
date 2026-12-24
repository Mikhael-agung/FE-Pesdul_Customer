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

type CartContextValue = {
    lines: CartLine[];
    orderType: OrderType | null;
    setOrderType: (type: OrderType | null) => void;
    /** Nomor meja yang diketik. undefined: belum ditanya, null: belum dapat meja. */
    typedTable: string | null | undefined;
    setTypedTable: (tableNumber: string | null) => void;
    add: (menu: Menu, spice?: number | null, note?: string, qty?: number, addons?: CartAddon[]) => void;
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
const CartContext = createContext<CartContextValue>(null!);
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

    const add: CartContextValue['add'] = useCallback((menu, spice = null, note = '', qty = 1, addons = []) => {
        const addonKey = addons.map((addon) => addon.id).sort((first, second) => first - second).join(',');
        const key = `${menu.id}:${spice ?? 0}${addonKey && `:${addonKey}`}`;
        const cleanNote = note.trim().slice(0, 200);
        setLines((currentLines) => {
            const lineIndex = currentLines.findIndex((line) => line.key === key);
            if (lineIndex >= 0) {
                const updatedLines = [...currentLines];
                updatedLines[lineIndex] = {
                    ...updatedLines[lineIndex],
                    qty: Math.min(MAX_QTY, updatedLines[lineIndex].qty + qty),
                    price: menu.price,
                    addons,
                    note: cleanNote || updatedLines[lineIndex].note,
                };
                return updatedLines;
            }
            return [
                ...currentLines,
                { key, menu_id: menu.id, name: menu.name, price: menu.price, image_url: menu.image_url, qty: Math.min(MAX_QTY, qty), spice_level: spice, note: cleanNote, addons },
            ];
        });
    }, []);

    const setQty: CartContextValue['setQty'] = useCallback(
        (key, qty) =>
            setLines((currentLines) =>
                qty <= 0
                    ? currentLines.filter((line) => line.key !== key)
                    : currentLines.map((line) => (line.key === key ? { ...line, qty: Math.min(MAX_QTY, qty) } : line)),
            ),
        [],
    );
    const setNote: CartContextValue['setNote'] = useCallback(
        (key, note) => setLines((currentLines) => currentLines.map((line) => (line.key === key ? { ...line, note: note.slice(0, 200) } : line))),
        [],
    );
    const remove = useCallback((key: string) => setLines((currentLines) => currentLines.filter((line) => line.key !== key)), []);
    const clear = useCallback(() => {
        setLines([]);
        setOrderType(scannedType);
        setTypedTable(undefined);
    }, [scannedType]);

    const value = useMemo<CartContextValue>(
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
            count: lines.reduce((sum, line) => sum + line.qty, 0),
            total: lines.reduce((sum, line) => sum + lineTotal(line), 0),
            toInput: () =>
                lines.map((line) => ({
                    menu_id: line.menu_id,
                    qty: line.qty,
                    spice_level: line.spice_level,
                    note: line.note.trim() || null,
                    addon_ids: line.addons.map((addon) => addon.id),
                })),
        }),
        [lines, orderType, typedTable, add, setQty, setNote, remove, clear],
    );

    return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
