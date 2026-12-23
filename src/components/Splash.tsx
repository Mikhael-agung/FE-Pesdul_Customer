import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useBrand } from '../hooks/useBrand';
import { BrandLogo } from './BrandLogo';

const KEY = 'pesduls_splash';
const DURATION = 1500;
/** Logo yang datang belakangan tetap sempat terlihat. */
const MIN_LOGO_TIME = 700;
/** Jaringan lambat tidak boleh menahan pelanggan lebih lama dari ini. */
const MAX_WAIT = 3000;
const FADE = 300;

const seen = (visit: string) => {
    try {
        return sessionStorage.getItem(KEY) === visit;
    } catch {
        return false;
    }
};

export function Splash({ children }: { children: ReactNode }) {
    const { slug, company, isLoading } = useBrand();
    // Scan QR usaha lain di tab yang sama menampilkan splash lagi.
    const visit = slug ?? '1';
    const [phase, setPhase] = useState<'show' | 'fade' | 'done'>(seen(visit) ? 'done' : 'show');
    const [isLogoSettled, setIsLogoSettled] = useState(false);
    const startedAt = useRef<number | null>(null);
    const isReady = !isLoading && (!company?.logo_url || isLogoSettled);

    useEffect(() => {
        if (phase === 'done') return;
        if (phase === 'fade') {
            const timer = setTimeout(() => {
                try {
                    sessionStorage.setItem(KEY, visit);
                } catch {
                    /* abaikan */
                }
                setPhase('done');
            }, FADE);
            return () => clearTimeout(timer);
        }
        startedAt.current ??= performance.now();
        const elapsed = performance.now() - startedAt.current;
        const timer = setTimeout(() => setPhase('fade'), isReady ? Math.max(DURATION - elapsed, MIN_LOGO_TIME) : MAX_WAIT - elapsed);
        return () => clearTimeout(timer);
    }, [phase, isReady, visit]);

    return (
        <>
            {children}
            {phase !== 'done' && (
                <div
                    data-testid="splash"
                    className={`fixed inset-0 z-100 flex items-center justify-center px-6 transition-opacity duration-300 ${company || isLoading ? 'bg-surface-container-lowest' : 'bg-[#FFF4E6]'} ${phase === 'fade' ? 'opacity-0' : 'opacity-100'}`}
                >
                    {company ? (
                        <BrandLogo
                            company={company}
                            onSettled={() => setIsLogoSettled(true)}
                            squareClassName="animate-fade-in h-36 w-36 rounded-4xl"
                            wideClassName="animate-fade-in max-h-48 w-64 max-w-[70vw]"
                            fallback={<p className="animate-fade-in text-center font-headline text-4xl font-extrabold tracking-tight text-primary wrap-anywhere">{company.name}</p>}
                        />
                    ) : (
                        !isLoading && <img src="/logo-full.svg" alt="PESDUL'S" className="w-64 max-w-[70vw] animate-pulse" />
                    )}
                </div>
            )}
        </>
    );
}
