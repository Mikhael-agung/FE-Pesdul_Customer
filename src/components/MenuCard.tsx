import type { Menu } from '../lib/types';
import { rupiah } from '../lib/format';
import { useNavigate } from 'react-router-dom';

const FALLBACK_IMAGE = '/default-menu.svg';
type MenuCardProps = { menu: Menu; index: number; inCart: number; onAdd: () => void };

export function MenuCard({ menu, index, inCart, onAdd }: MenuCardProps) {
  const isOutOfStock = !menu.is_available;
  const navigate = useNavigate();
  return (
    <article
      data-testid="menu-card"
      style={{ animationDelay: `${Math.min(index, 8) * 40}ms` }}
      onClick={() => navigate(`/menu/${menu.id}`)}
      className=" animate-fade-up relative flex gap-3 overflow-hidden rounded-2xl bg-surface-container-lowest p-3 shadow-[0_4px_16px_-2px_rgba(232,89,12,0.06)] transition active:scale-[0.99] sm:flex-col cursor-pointer"
    >
      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 sm:order-2">
        <div>
          {menu.category && (
            <span className="mb-1 inline-flex rounded-full bg-primary-fixed px-2 py-0.5 text-[11px] font-bold text-on-primary-fixed">
              {menu.category.name}
            </span>
          )}
          <h3 className="font-headline text-base font-bold leading-tight">{menu.name}</h3>
          {menu.description && <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-outline">{menu.description}</p>}
          {!isOutOfStock && menu.stock_remaining <= 5 && (
            <p className="mt-0.5 text-xs font-semibold text-error">Sisa {menu.stock_remaining}</p>
          )}
        </div>
        <span className="font-headline text-[15px] font-bold">{rupiah(menu.price)}</span>
      </div>

      <div className="relative h-24 w-24 shrink-0 self-center overflow-hidden rounded-xl bg-surface-container-low sm:order-1 sm:h-40 sm:w-full">
        <img
          src={menu.image_url || FALLBACK_IMAGE}
          alt={menu.name}
          loading="lazy"
          onError={(errorEvent) => {
            if (!errorEvent.currentTarget.src.endsWith(FALLBACK_IMAGE)) {
              errorEvent.currentTarget.src = FALLBACK_IMAGE;
            }
          }}
          className={`h-full w-full object-cover ${isOutOfStock ? 'grayscale' : ''}`}
        />
        {isOutOfStock && (
          <span className="absolute inset-0 flex items-center justify-center bg-inverse-surface/60 text-xs font-bold uppercase tracking-wide text-white">
            Habis
          </span>
        )}
        {!isOutOfStock && (
          <button
            onClick={(clickEvent) => {
              clickEvent.stopPropagation();
              onAdd();
            }}
            aria-label={`Tambah ${menu.name}`}
            className="absolute bottom-1 right-1 flex items-center gap-0.5 rounded-full bg-primary px-2.5 py-1 text-xs font-bold text-on-primary shadow-md hover:bg-primary-container active:scale-90"
          >
            <span className="icon" style={{ fontSize: 14 }}>add</span>
            <span key={inCart} className="inline-block animate-bump">
              {inCart > 0 ? inCart : 'Tambah'}
            </span>
          </button>
        )}
      </div>
    </article>
  );
}