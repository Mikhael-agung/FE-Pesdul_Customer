import { useState } from 'react';
import { addonsPrice, isSelectionComplete, pickAddons } from '../lib/addons';
import { rupiah } from '../lib/format';
import type { CartAddon, Menu } from '../lib/types';
import { AddonPicker } from './AddonPicker';

export function OptionSheet({
    menu,
    onClose,
    onConfirm,
}: {
    menu: Menu;
    onClose: () => void;
    onConfirm: (spice: number | null, addons: CartAddon[]) => void;
}) {
    const [level, setLevel] = useState<number | null>(null);
    const [selected, setSelected] = useState<number[]>([]);
    const hasSpice = menu.has_spice_level && menu.spice_levels.length > 0;
    const groups = menu.addon_groups ?? [];
    const addons = pickAddons(groups, selected);
    const isReady = (!hasSpice || level !== null) && isSelectionComplete(groups, selected);

    return (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 md:items-center" onClick={onClose}>
            <div
                role="dialog"
                aria-label={`Pilihan ${menu.name}`}
                className="flex max-h-[85dvh] w-full max-w-md flex-col rounded-t-3xl bg-surface-container-lowest p-5 md:rounded-3xl"
                onClick={(event) => event.stopPropagation()}
            >
                <h2 className="mb-3 font-headline text-lg font-extrabold">{menu.name}</h2>
                <div className="-mx-5 mb-4 flex min-h-0 flex-col gap-3 overflow-y-auto px-5 pb-1">
                    {hasSpice && (
                        <div>
                            <p className="mb-3 text-xs text-on-surface-variant">Pilih level pedas</p>
                            <div className="flex flex-wrap gap-2">
                                {menu.spice_levels.map((spiceLevel) => (
                                    <button
                                        key={spiceLevel}
                                        aria-pressed={level === spiceLevel}
                                        onClick={() => setLevel(spiceLevel)}
                                        className={`h-11 min-w-16 rounded-xl px-4 text-sm font-bold ${level === spiceLevel ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-on-surface'
                                            }`}
                                    >
                                        Level {spiceLevel}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                    <AddonPicker groups={groups} selected={selected} onChange={setSelected} />
                </div>
                <div className="flex gap-2">
                    <button onClick={onClose} className="h-12 flex-1 rounded-xl bg-surface-container-high font-semibold">
                        Batal
                    </button>
                    <button
                        disabled={!isReady}
                        onClick={() => onConfirm(level, addons)}
                        className="h-12 flex-1 rounded-xl bg-primary font-headline font-bold text-on-primary disabled:opacity-50"
                    >
                        Tambah {rupiah(menu.price + addonsPrice(addons))}
                    </button>
                </div>
            </div>
        </div>
    );
}
