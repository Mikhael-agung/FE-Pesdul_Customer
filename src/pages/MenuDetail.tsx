import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useCart } from '../cart/CartContext';
import { AddonPicker } from '../components/AddonPicker';
import { useMenus } from '../hooks/useMenus';
import { addonsPrice, isSelectionComplete, pickAddons } from '../lib/addons';
import { rupiah } from '../lib/format';

const FALLBACK_IMAGE = '/default-menu.svg';
const NOTE_MAX_LENGTH = 200;
const MAX_QTY = 99;
const TOAST_DURATION_MS = 2400;
const SPICE_LABELS: Record<number, string> = { 1: 'Sedang', 2: 'Mantap', 3: 'Nampol' };

export default function MenuDetail() {
    const { id } = useParams();
    const menuId = Number(id);
    const navigate = useNavigate();
    const location = useLocation();
    const { lines, add, count } = useCart();
    const menus = useMenus();
    const menu = menus.data?.find((menuItem) => menuItem.id === menuId);

    const [spiceChoice, setSpiceChoice] = useState<number | null>(null);
    const [selectedAddons, setSelectedAddons] = useState<number[]>([]);
    const [qty, setQty] = useState(1);
    const [note, setNote] = useState('');
    const [showToast, setShowToast] = useState(false);

    const goBack = () => (location.key === 'default' ? navigate('/') : navigate(-1));

    const header = (
        <header className="fixed inset-x-0 top-0 z-40 bg-surface/90 pt-[env(safe-area-inset-top)] shadow-[0_1px_8px_rgba(0,0,0,0.04)] backdrop-blur-xl">
            <div className="mx-auto flex h-16 max-w-xl items-center justify-between gap-2 px-4">
                <div className="flex min-w-0 items-center gap-2">
                    <button
                        aria-label="Kembali"
                        onClick={goBack}
                        className="-ml-2 flex h-11 w-11 items-center justify-center rounded-full text-on-surface transition-colors hover:text-primary"
                    >
                        <span className="icon">arrow_back</span>
                    </button>
                    <h1 className="truncate font-headline text-base font-bold">Detail</h1>
                </div>
                <Link
                    to="/cart"
                    aria-label="Keranjang"
                    className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-on-primary"
                >
                    <span className="icon" style={{ fontSize: 18 }}>shopping_cart</span>
                    {count > 0 && (
                        <span className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-error px-1 text-[10px] font-bold text-on-error">
                            {count}
                        </span>
                    )}
                </Link>
            </div>
        </header>
    );

    const body = (content: React.ReactNode) => (
        <div className="min-h-dvh bg-surface">
            {header}
            <main className="mx-auto max-w-xl px-4 pb-36 pt-[calc(4rem+env(safe-area-inset-top))]">{content}</main>
        </div>
    );

    if (menus.isLoading) {
        return body(<div className="h-72 animate-pulse rounded-xl bg-surface-container-low" />);
    }
    if (menus.isError) {
        return body(
            <div className="py-10 text-center text-sm">
                <p className="mb-2 text-error">Gagal memuat menu.</p>
                <button onClick={() => menus.refetch()} className="rounded-lg bg-surface-container-high px-4 py-2 font-semibold">
                    Coba lagi
                </button>
            </div>,
        );
    }
    if (!menu) {
        return body(
            <div className="flex flex-col items-center gap-3 py-16 text-center">
                <p className="text-sm text-on-surface-variant">Menu tidak ditemukan.</p>
                <Link to="/" className="rounded-xl bg-primary px-5 py-3 text-sm font-bold text-on-primary">Lihat menu</Link>
            </div>,
        );
    }

    const hasSpice = menu.has_spice_level && menu.spice_levels.length > 0;
    const defaultSpice = hasSpice ? menu.spice_levels[Math.floor(menu.spice_levels.length / 2)] : null;
    const selectedSpice = hasSpice ? (spiceChoice ?? defaultSpice) : null;

    // Stok dihitung lintas baris keranjang, sama seperti BE.
    const inCartTotal = lines.filter((line) => line.menu_id === menu.id).reduce((sum, line) => sum + line.qty, 0);
    const maxQty = Math.min(MAX_QTY, Math.max(0, menu.stock_remaining - inCartTotal));
    const canAdd = menu.is_available && maxQty > 0;
    const addonGroups = menu.addon_groups ?? [];
    const addons = pickAddons(addonGroups, selectedAddons);
    const isComplete = isSelectionComplete(addonGroups, selectedAddons);
    const quantity = Math.min(qty, Math.max(maxQty, 1));

    const handleAdd = () => {
        if (!canAdd || !isComplete) return;
        add(menu, selectedSpice, note, quantity, addons);
        setQty(1);
        setShowToast(true);
        window.setTimeout(() => setShowToast(false), TOAST_DURATION_MS);
    };

    return body(
        <div className="relative flex flex-col">
            <div className="pointer-events-none absolute -top-10 left-1/2 h-36 w-72 -translate-x-1/2 rounded-full bg-primary/10 blur-3xl" />

            <div className="relative h-72 w-full overflow-hidden rounded-xl bg-surface-container shadow-md">
                <img
                    src={menu.image_url || FALLBACK_IMAGE}
                    alt={menu.name}
                    onError={(errorEvent) => {
                        if (!errorEvent.currentTarget.src.endsWith(FALLBACK_IMAGE)) {
                            errorEvent.currentTarget.src = FALLBACK_IMAGE;
                        }
                    }}
                    className={`h-full w-full select-none object-cover ${menu.is_available ? '' : 'grayscale'}`}
                />
                <div className="absolute inset-0 bg-gradient-to-t from-on-surface/80 via-transparent to-black/30" />
                {menu.category && (
                    <div className="absolute bottom-3 left-4 flex items-center gap-1.5 rounded-full bg-primary-container/90 px-2.5 py-1 text-xs font-semibold text-on-primary-container shadow-sm">
                        <span className="icon" style={{ fontSize: 14 }}>restaurant</span>
                        {menu.category.name}
                    </div>
                )}
                {!menu.is_available && (
                    <span className="absolute inset-0 flex items-center justify-center bg-inverse-surface/60 text-sm font-bold uppercase tracking-wide text-white">
                        Habis
                    </span>
                )}
            </div>

            <div className="mt-4 flex flex-col gap-1 wrap-anywhere">
                <h2 className="font-headline text-[22px] font-bold leading-7">{menu.name}</h2>
                {menu.description && <p className="text-sm leading-relaxed text-outline">{menu.description}</p>}
                <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-headline text-[28px] font-extrabold leading-8 tracking-tight text-primary">
                        {rupiah(menu.price)}
                    </span>
                    {menu.is_available && menu.stock_remaining <= 5 && (
                        <span className="rounded-full bg-error-container px-2 py-0.5 text-[11px] font-bold text-on-error-container">
                            Sisa {menu.stock_remaining}
                        </span>
                    )}
                </div>
            </div>

            <div className="mt-6 flex flex-col gap-6">
                {hasSpice && (
                    <section className="flex flex-col gap-2 rounded-xl bg-surface-container-lowest p-4 shadow-sm">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1">
                                <h3 className="font-headline text-base font-bold">Level Pedas</h3>
                                <span className="rounded-full bg-primary-fixed px-2 py-0.5 text-[11px] font-bold text-on-primary-fixed-variant">
                                    Wajib
                                </span>
                            </div>
                            <span className="text-xs text-outline">Pilih 1</span>
                        </div>
                        <div
                            role="radiogroup"
                            aria-label="Level pedas"
                            className="grid gap-2 pt-1"
                            style={{ gridTemplateColumns: `repeat(${menu.spice_levels.length}, minmax(0, 1fr))` }}
                        >
                            {menu.spice_levels.map((level) => {
                                const isSelected = selectedSpice === level;
                                return (
                                    <button
                                        key={level}
                                        role="radio"
                                        aria-checked={isSelected}
                                        onClick={() => setSpiceChoice(level)}
                                        className={`flex flex-col items-center justify-center rounded-lg px-2 py-2.5 text-center transition-all active:scale-95 ${isSelected ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface'
                                            }`}
                                    >
                                        <span className="mb-1 flex items-center justify-center">
                                            {Array.from({ length: level }, (_unused, flameIndex) => (
                                                <span
                                                    key={flameIndex}
                                                    className={`icon ${flameIndex > 0 ? '-ml-2' : ''}`}
                                                    style={{ fontSize: 20 - level * 2, fontVariationSettings: "'FILL' 1" }}
                                                >
                                                    local_fire_department
                                                </span>
                                            ))}
                                        </span>
                                        <span className="text-sm font-semibold">Level {level}</span>
                                        {SPICE_LABELS[level] && <span className="text-xs opacity-80">{SPICE_LABELS[level]}</span>}
                                    </button>
                                );
                            })}
                        </div>
                    </section>
                )}

                <AddonPicker groups={addonGroups} selected={selectedAddons} onChange={setSelectedAddons} />

                <section className="flex flex-col gap-1 rounded-xl bg-surface-container-lowest p-4 shadow-sm">
                    <div className="flex items-center justify-between">
                        <label htmlFor="cooking-notes" className="font-headline text-base font-bold">Catatan Khusus</label>
                        <span className="text-xs text-outline">Opsional</span>
                    </div>
                    <div className="relative mt-1">
                        <textarea
                            id="cooking-notes"
                            value={note}
                            maxLength={NOTE_MAX_LENGTH}
                            rows={2}
                            onChange={(changeEvent) => setNote(changeEvent.target.value)}
                            placeholder="Misal: tanpa bawang, sambal dipisah..."
                            className="w-full resize-none rounded-lg bg-surface-container-low p-3 pb-6 text-sm placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary"
                        />
                        <span className="pointer-events-none absolute bottom-2 right-2.5 text-[11px] font-bold text-outline">
                            {note.length}/{NOTE_MAX_LENGTH}
                        </span>
                    </div>
                </section>
            </div>

            <div className="fixed inset-x-0 bottom-0 z-40 bg-surface-container-lowest/95 shadow-2xl backdrop-blur-xl">
                <div className="mx-auto flex max-w-xl items-center gap-4 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
                    <div className="flex shrink-0 items-center rounded-full bg-surface-container-high p-1 shadow-inner">
                        <button
                            aria-label="Kurangi jumlah"
                            disabled={quantity <= 1}
                            onClick={() => setQty(quantity - 1)}
                            className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-container-lowest transition-transform active:scale-95 disabled:opacity-40"
                        >
                            <span className="icon" style={{ fontSize: 18 }}>remove</span>
                        </button>
                        <span data-testid="qty-count" className="w-8 select-none text-center font-headline text-base font-bold">
                            {quantity}
                        </span>
                        <button
                            aria-label="Tambah jumlah"
                            disabled={quantity >= maxQty}
                            onClick={() => setQty(quantity + 1)}
                            className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-container-lowest text-primary transition-transform active:scale-95 disabled:opacity-40"
                        >
                            <span className="icon" style={{ fontSize: 18 }}>add</span>
                        </button>
                    </div>
                    <button
                        disabled={!canAdd || !isComplete}
                        onClick={handleAdd}
                        className="flex min-h-[52px] flex-1 items-center justify-between rounded-xl bg-primary px-4 font-headline text-base font-bold text-on-primary shadow-md transition-all active:scale-[0.98] disabled:opacity-50"
                    >
                        <span>{!menu.is_available ? 'Habis' : maxQty === 0 ? 'Stok sudah di keranjang' : 'Tambah ke Pesanan'}</span>
                        {canAdd && <span data-testid="detail-total">{rupiah((menu.price + addonsPrice(addons)) * quantity)}</span>}
                    </button>
                </div>
            </div>

            <div
                role="status"
                className={`fixed left-1/2 top-20 z-50 flex w-full max-w-[340px] -translate-x-1/2 items-center gap-3 rounded-xl bg-inverse-surface px-4 py-3 text-inverse-on-surface shadow-xl transition-all duration-300 ${showToast ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-4 opacity-0'
                    }`}
            >
                <span className="icon text-secondary-container">check_circle</span>
                <span className="text-sm font-semibold">Pesanan berhasil ditambahkan!</span>
            </div>
        </div>,
    );
}