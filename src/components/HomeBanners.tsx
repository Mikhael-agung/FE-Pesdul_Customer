export function StatusBar() {
    return (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-xl bg-surface-container-low px-4 py-2 shadow-sm">
            <div className="flex min-w-0 items-center gap-2">
                <span className="relative flex h-2.5 w-2.5 shrink-0">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-secondary-container opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
                </span>
                <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">
                        Buka Pre-Order Hari Ini
                    </p>
                    <p className="flex items-center gap-1 text-xs text-on-surface-variant">
                        <span className="icon text-tertiary" style={{ fontSize: 13 }}>
                            schedule
                        </span>
                        Estimasi siap 15-20 menit
                    </p>
                </div>
            </div>
            <span className="shrink-0 rounded-full bg-primary-fixed px-2 py-1 text-[11px] font-bold uppercase tracking-wider text-on-primary-fixed">
                Dine-in / Takeaway
            </span>
        </div>
    );
}

export function PromoCard() {
    return (
        <div className="relative mb-4 overflow-hidden rounded-2xl bg-gradient-to-r from-primary-fixed to-secondary-fixed p-4 shadow-sm">
            <div className="max-w-[70%]">
                <span className="mb-1.5 inline-flex items-center gap-1 rounded-full bg-surface-container-lowest/90 px-2.5 py-0.5 text-[11px] font-bold uppercase text-primary shadow-sm">
                    <span
                        className="icon"
                        style={{ fontSize: 14, fontVariationSettings: "'FILL' 1" }}
                    >
                        local_fire_department
                    </span>
                    Promo Terbatas
                </span>
                <h2 className="font-headline text-lg font-bold leading-tight text-on-primary-fixed">
                    Diskon 15% Makan Siang!
                </h2>
                <p className="mb-1 text-xs text-on-surface-variant">
                    Pesan santai sebelum jam 11:30 WIB tanpa antre di resto.
                </p>
            </div>
            <span
                className="icon absolute -bottom-3 -right-2 text-primary/20"
                style={{ fontSize: 110 }}
            >
                restaurant
            </span>
        </div>
    );
}
