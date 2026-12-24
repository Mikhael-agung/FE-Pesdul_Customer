import { useState, type ReactNode } from 'react';
import type { Company } from '../lib/branding';

/** Lebar dibanding tinggi. Di atas ini logo dianggap memanjang: dipotong jadi kotak, tulisannya hilang. */
const MAX_SQUARE_RATIO = 1.25;

/**
 * Logo usaha, dipotong jadi kotak bersudut bulat seperti ikon aplikasi (`squareClassName`).
 * Logo memanjang tampil utuh (`wideClassName`). `fallback` dipakai bila usaha belum punya logo atau gambarnya gagal dimuat.
 * `isWordmark`: logo memanjang biasanya sudah berisi nama usaha, jadi namanya tidak perlu ditulis lagi.
 */
export function BrandLogo({ company, fallback, squareClassName, wideClassName, onSettled }: { company: Company; fallback: ReactNode; squareClassName: string; wideClassName: string; onSettled?: (isWordmark: boolean) => void }) {
    const [failedUrl, setFailedUrl] = useState<string | null>(null);
    const [ratio, setRatio] = useState<number | null>(null);
    if (!company.logo_url || company.logo_url === failedUrl) return fallback;
    return (
        <img
            src={company.logo_url}
            alt=""
            // Bentuknya baru diketahui setelah dimuat. Sampai saat itu tempatnya saja yang disediakan.
            className={ratio !== null && ratio > MAX_SQUARE_RATIO ? `object-contain ${wideClassName}` : `object-cover ${squareClassName} ${ratio === null ? 'invisible' : ''}`}
            onLoad={(event) => {
                const loaded = event.currentTarget.naturalWidth / event.currentTarget.naturalHeight || 1;
                setRatio(loaded);
                onSettled?.(loaded > 2);
            }}
            onError={() => {
                setFailedUrl(company.logo_url);
                onSettled?.(false);
            }}
        />
    );
}

/** Huruf awal nama usaha dengan warna usahanya. */
export function BrandInitial({ name, className }: { name: string; className: string }) {
    return (
        <span aria-hidden className={`flex shrink-0 items-center justify-center bg-primary font-headline font-extrabold text-on-primary ${className}`}>
            {name.trim().charAt(0).toUpperCase()}
        </span>
    );
}
