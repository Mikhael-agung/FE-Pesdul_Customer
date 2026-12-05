import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../cart/CartContext';
import { useCategories, useMenus } from '../hooks/useMenus';
import { MenuCard } from '../components/MenuCard';
import { SpiceSheet } from '../components/SpiceSheet';
import { rupiah } from '../lib/format';
import { PromoCard, StatusBar } from '../components/HomeBanners';
import type { Menu } from '../lib/types';

function useDebounced<T>(v: T, ms = 350) {
  const [d, setD] = useState(v);
  useEffect(() => {
    const t = setTimeout(() => setD(v), ms);
    return () => clearTimeout(t);
  }, [v, ms]);
  return d;
}

const CATEGORY_ICONS: Record<string, string> = {
  Makanan: 'rice_bowl',
  Minuman: 'local_cafe',
  Camilan: 'bakery_dining',
}

export default function Home() {
  const { lines, add, count, total } = useCart();
  const [cat, setCat] = useState<number | undefined>();
  const [q, setQ] = useState('');
  const dq = useDebounced(q.trim());
  const [spice, setSpice] = useState<Menu | null>(null);

  const cats = useCategories();
  const menus = useMenus(cat, dq);

  const inCart = (id: number) => lines.filter((l) => l.menu_id === id).reduce((s, l) => s + l.qty, 0);
  const onAdd = (m: Menu) => (m.has_spice_level && m.spice_levels.length ? setSpice(m) : add(m));

  const chip = (isActive: boolean) =>
    `flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold shadow-sm transition-all duration-200 active:scale-95 ${isActive ? 'bg-primary text-on-primary' : 'bg-surface-container-lowest text-on-surface-variant'
    }`;

  return (
    <div className="pb-20">
      <StatusBar />
      <PromoCard />
      <div className="relative mb-3">
        <span className="icon pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-primary">search</span>
        <input
          value={q}
          maxLength={50}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari menu..."
          aria-label="Cari menu"
          className="h-12 w-full rounded-xl bg-surface-container-lowest pl-10 pr-3 text-sm shadow-sm placeholder:text-outline focus:outline-none focus:ring-2 focus:ring-primary"
        />
      </div>

      <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <button className={chip(cat === undefined)} onClick={() => setCat(undefined)}>Semua</button>
        {cats.data?.map((category) => (
          <button key={category.id} className={chip(cat === category.id)} onClick={() => setCat(category.id)}>
            {CATEGORY_ICONS[category.name] && (
              <span className={`icon ${cat === category.id ? '' : 'text-tertiary'}`} style={{ fontSize: 16 }}>
                {CATEGORY_ICONS[category.name]}
              </span>
            )}
            {category.name}
          </button>
        ))}
      </div>
      <div className="mb-2 flex items-center gap-2">
        <h2 className="font-headline text-lg font-bold">Menu Rekomendasi</h2>
        {menus.data && (
          <span className="rounded-full bg-surface-container-high px-2 py-0.5 text-[11px] font-bold text-on-surface-variant">
            {menus.data.length} Menu
          </span>
        )}
      </div>
      {menus.isLoading && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 4 }, (_, skeletonIndex) => (
            <div key={skeletonIndex} className="h-30 animate-pulse rounded-2xl bg-surface-container-low" />
          ))}
        </div>
      )}
      {menus.isError && (
        <div className="py-10 text-center text-sm">
          <p className="mb-2 text-error">Gagal memuat menu.</p>
          <button onClick={() => menus.refetch()} className="rounded-lg bg-surface-container-high px-4 py-2 font-semibold">Coba lagi</button>
        </div>
      )}
      {menus.data?.length === 0 && (
        <p className="py-10 text-center text-sm text-on-surface-variant">Menu tidak ditemukan.</p>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {menus.data?.map((menuItem, menuIndex) => (
          <MenuCard
            key={menuItem.id}
            menu={menuItem}
            index={menuIndex}
            inCart={inCart(menuItem.id)}
            onAdd={() => onAdd(menuItem)}
          />
        ))}
      </div>

      {count > 0 && (
        <Link
          to="/cart"
          className="animate-slide-up fixed inset-x-4 bottom-20 z-20 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl bg-primary p-3 pl-4 text-on-primary shadow-[0_8px_24px_rgba(162,58,0,0.35)] transition-transform active:scale-[0.98] md:bottom-24 lg:bottom-6"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20">
              <span className="icon" style={{ fontSize: 22 }}>shopping_bag</span>
            </span>
            <span className="min-w-0">
              <span className="flex items-center gap-1.5 leading-tight">
                <span key={count} className="animate-bump text-xs font-bold">{count} Menu</span>
                <span className="text-[10px] text-on-primary/60">•</span>
                <span key={total} className="animate-bump font-headline text-lg font-extrabold">{rupiah(total)}</span>
              </span>
              <span className="block truncate text-[11px] leading-tight text-on-primary/80">
                Siap di-pickup saat tiba di resto
              </span>
            </span>
          </span>
          <span className="flex shrink-0 items-center gap-1 rounded-xl bg-white px-3.5 py-2 text-sm font-bold text-primary">
            Lihat Keranjang
            <span className="icon" style={{ fontSize: 18 }}>arrow_forward</span>
          </span>
        </Link>
      )}

      {spice && (
        <SpiceSheet
          menu={spice}
          onClose={() => setSpice(null)}
          onConfirm={(lvl) => {
            add(spice, lvl);
            setSpice(null);
          }}
        />
      )}
    </div>
  );
}
