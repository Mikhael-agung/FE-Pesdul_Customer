import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePromos } from '../hooks/usePromos';
import type { Menu, Promo } from '../lib/types';

const ADVANCE_MS = 5000;

const slidesOf = (track: HTMLElement) => [...track.children] as HTMLElement[];
/** Jarak geser slide dari slide pertama. */
const offsetOf = (track: HTMLElement, index: number) => {
  const slides = slidesOf(track);
  return (slides[index]?.offsetLeft ?? 0) - (slides[0]?.offsetLeft ?? 0);
};
const visibleIndex = (track: HTMLElement) => {
  const slideWidth = offsetOf(track, 1);
  return slideWidth > 0 ? Math.round(track.scrollLeft / slideWidth) : 0;
};

function PromoSlide({ promo, isLinked, isFirst }: { promo: Promo; isLinked: boolean; isFirst: boolean }) {
  const [isBroken, setIsBroken] = useState(false);
  const className = 'block aspect-5/2 overflow-hidden rounded-2xl bg-surface-container-low shadow-sm';
  const content = isBroken ? (
    <span className="flex h-full items-center bg-primary-fixed p-5 text-on-primary-fixed">
      <span className="line-clamp-3 font-headline text-lg font-bold leading-tight wrap-anywhere">{promo.title}</span>
    </span>
  ) : (
    <img
      src={promo.image_url}
      alt={promo.title}
      loading={isFirst ? 'eager' : 'lazy'}
      draggable={false}
      onError={() => setIsBroken(true)}
      className="h-full w-full object-cover"
    />
  );
  return isLinked ? <Link to={`/menu/${promo.menu_id}`} className={className}>{content}</Link> : <div className={className}>{content}</div>;
}

/** Tidak tampil sama sekali bila promonya kosong atau gagal dimuat: menu tetap yang utama. */
export function PromoCarousel({ menus }: { menus: Menu[] | undefined }) {
  const { data: promos = [] } = usePromos();
  const count = promos.length;
  const trackRef = useRef<HTMLUListElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isStopped, setIsStopped] = useState(false);

  const goTo = (index: number) => {
    const track = trackRef.current;
    track?.scrollTo({ left: offsetOf(track, index), behavior: 'smooth' });
  };

  useEffect(() => {
    if (isStopped || count < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      const track = trackRef.current;
      if (!track || document.hidden) return;
      const isAtEnd = track.scrollLeft + track.clientWidth >= track.scrollWidth - 4;
      goTo(isAtEnd ? 0 : visibleIndex(track) + 1);
    }, ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [isStopped, count]);

  if (count === 0) return null;
  const stop = () => setIsStopped(true);
  return (
    <section aria-label="Promo" onPointerEnter={stop} onFocus={stop} className="mb-3">
      <ul
        ref={trackRef}
        onScroll={(event) => setActiveIndex(visibleIndex(event.currentTarget))}
        className="relative -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 scrollbar-none sm:scrollbar-thin"
      >
        {promos.map((promo, index) => (
          <li key={promo.id} className="w-full shrink-0 snap-start sm:w-md">
            <PromoSlide
              promo={promo}
              isFirst={index === 0}
              isLinked={promo.menu_id !== null && (!menus || menus.some((menu) => menu.id === promo.menu_id))}
            />
          </li>
        ))}
      </ul>
      {count > 1 && (
        <div className="flex justify-center sm:hidden">
          {promos.map((promo, index) => (
            <button
              key={promo.id}
              onClick={() => goTo(index)}
              aria-label={`Promo ${index + 1}`}
              aria-current={index === activeIndex}
              className="flex h-6 min-w-6 items-center justify-center"
            >
              <span className={`h-1.5 rounded-full transition-all ${index === activeIndex ? 'w-4 bg-primary' : 'w-1.5 bg-outline-variant'}`} />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
