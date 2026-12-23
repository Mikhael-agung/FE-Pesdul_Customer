export function StatusBar() {
    return (
        <div className="mb-3 flex items-center justify-between gap-2 rounded-xl bg-surface-container-low px-4 py-2 shadow-sm">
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
