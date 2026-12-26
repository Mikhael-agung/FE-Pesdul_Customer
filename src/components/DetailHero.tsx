import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

const FALLBACK_IMAGE = '/default-menu.svg';
/** Tinggi header dalam piksel (h-16). */
const HEADER = 64;
const roundButton = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-full shadow-md transition-transform active:scale-95';
const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Tombol kembali dan keranjang yang melayang. `solid` memunculkan latar dan judulnya. */
export function DetailTopBar({ title, count, onBack, solid }: { title: string; count: number; onBack: () => void; solid?: boolean }) {
    const fade = `transition-opacity duration-200 ${solid ? 'opacity-100' : 'opacity-0'}`;
    return (
        <header className="fixed inset-x-0 top-0 z-40 pt-[env(safe-area-inset-top)]">
            <div aria-hidden data-testid="detail-bar" className={`absolute inset-0 bg-surface/95 shadow-[0_1px_8px_rgba(0,0,0,0.06)] ${fade}`} />
            <div className="relative mx-auto flex h-16 max-w-xl items-center gap-3 px-4">
                <button aria-label="Kembali" onClick={onBack} className={`${roundButton} bg-surface-container-lowest/95 text-on-surface`}>
                    <span className="icon">arrow_back</span>
                </button>
                <p aria-hidden className={`min-w-0 flex-1 truncate text-center font-headline text-base font-bold ${fade}`}>
                    {title}
                </p>
                <Link to="/cart" aria-label="Keranjang" className={`${roundButton} relative bg-surface-container-lowest/95 text-on-surface`}>
                    <span className="icon">shopping_cart</span>
                    {count > 0 && (
                        <span key={count} className="animate-bump absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-error px-1 text-[11px] font-bold text-on-error">
                            {count}
                        </span>
                    )}
                </Link>
            </div>
        </header>
    );
}

/** Foto selebar layar dengan paralaks, lalu lembar isi yang naik menimpanya saat digulir. */
export function DetailHero({ name, imageUrl, available, count, onBack, children }: { name: string; imageUrl: string; available: boolean; count: number; onBack: () => void; children: ReactNode }) {
    const hero = useRef<HTMLDivElement>(null);
    const photo = useRef<HTMLDivElement>(null);
    const shade = useRef<HTMLDivElement>(null);
    const blurred = useRef<HTMLDivElement>(null);
    const heading = useRef<HTMLHeadingElement>(null);
    const [covered, setCovered] = useState(false);
    const [failedUrl, setFailedUrl] = useState<string | null>(null);
    const src = !imageUrl || imageUrl === failedUrl ? FALLBACK_IMAGE : imageUrl;

    // Halaman sebelumnya bisa sedang tergulir; detail selalu mulai dari fotonya.
    // Kurung kurawal wajib: scrollTo di Chrome baru mengembalikan Promise, dan React mengira itu fungsi pembersih.
    useEffect(() => {
        window.scrollTo(0, 0);
    }, []);

    // Header muncul setelah nama menu lewat di bawahnya.
    useEffect(() => {
        const observer = new IntersectionObserver(
            ([entry]) => setCovered(!entry.isIntersecting && entry.boundingClientRect.top < HEADER),
            { rootMargin: `-${HEADER}px 0px 0px 0px` },
        );
        observer.observe(heading.current!);
        return () => observer.disconnect();
    }, []);

    // Paralaksnya diurus CSS (lihat index.css). Ini hanya cadangan untuk browser yang belum bisa.
    useEffect(() => {
        if (CSS.supports('animation-timeline', 'view()')) return;
        const still = window.matchMedia('(prefers-reduced-motion: reduce)');
        let frame = 0;
        const paint = () => {
            frame = 0;
            const height = hero.current!.offsetHeight;
            const progress = clamp(window.scrollY / height);
            photo.current!.style.transform = still.matches ? '' : `translate3d(0, ${progress * height * 0.45}px, 0) scale(${1 + progress * 0.12})`;
            shade.current!.style.opacity = String(progress * 0.45);
            blurred.current!.style.opacity = String(clamp(progress * 1.8));
        };
        const schedule = () => {
            frame ||= requestAnimationFrame(paint);
        };
        paint();
        window.addEventListener('scroll', schedule, { passive: true });
        return () => {
            window.removeEventListener('scroll', schedule);
            cancelAnimationFrame(frame);
        };
    }, []);

    return (
        <>
            <DetailTopBar title={name} count={count} onBack={onBack} solid={covered} />

            <div ref={hero} className="detail-hero relative h-[min(56svh,28rem)] w-full overflow-hidden bg-surface-container">
                <div ref={photo} data-testid="detail-photo" className={`detail-photo absolute inset-0 will-change-transform ${available ? '' : 'grayscale'}`}>
                    <img src={src} alt={name} onError={() => setFailedUrl(imageUrl)} className="h-full w-full select-none object-cover" />
                    {/* Salinan yang sudah buram, hanya dimunculkan: mem-blur ulang tiap gulir berat di HP. */}
                    <div ref={blurred} data-testid="detail-blur" className="detail-blur absolute inset-0 opacity-0 will-change-[opacity]">
                        {/* Blur dipasang di dalam, jadi cukup digambar sekali; yang berubah hanya keburaman lapisannya. */}
                        <img src={src} alt="" aria-hidden className="h-full w-full scale-110 object-cover blur-xl" />
                    </div>
                </div>
                <div ref={shade} aria-hidden className="detail-shade absolute inset-0 bg-black opacity-0" />
                {/* Supaya tombol di atas tetap terbaca di foto yang terang. */}
                <div aria-hidden className="absolute inset-x-0 top-0 h-28 bg-linear-to-b from-black/40 to-transparent" />
                {!available && (
                    <span className="absolute inset-0 flex items-center justify-center bg-inverse-surface/60 text-lg font-extrabold text-white">Habis</span>
                )}
            </div>

            <div className="animate-slide-up relative z-10 -mt-8 rounded-t-[28px] bg-surface px-4 pb-36 pt-6 shadow-[0_-12px_32px_rgba(0,0,0,0.12)]">
                <h1 ref={heading} className="font-headline text-[28px] font-extrabold leading-tight tracking-tight wrap-anywhere">{name}</h1>
                {children}
            </div>
        </>
    );
}
