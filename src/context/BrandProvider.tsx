import axios from 'axios';
import { useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { BrandContext } from '../hooks/useBrand';
import { brandVars, fetchCompany, forgetCompany, readCachedCompany } from '../lib/branding';
import { DEFAULT_SLUG, readCompanySlug } from '../lib/visit';

/** Nama, logo, dan warna usaha dari alamat QR. Tanpa QR memakai usaha bawaan, supaya header sama dengan struknya. */
export function BrandProvider({ children }: { children: ReactNode }) {
    const [slug] = useState(readCompanySlug);
    const [brandSlug, setBrandSlug] = useState(slug ?? DEFAULT_SLUG);
    const [company, setCompany] = useState(() => readCachedCompany(brandSlug));
    const [isLoading, setIsLoading] = useState(!company);

    useEffect(() => {
        const controller = new AbortController();
        fetchCompany(brandSlug, controller.signal)
            .then((latest) => {
                setCompany(latest);
                setIsLoading(false);
            })
            .catch((error) => {
                if (controller.signal.aborted) return;
                if (axios.isAxiosError(error) && error.response?.status === 404) {
                    forgetCompany(brandSlug);
                    const fallback = brandSlug === DEFAULT_SLUG ? null : readCachedCompany(DEFAULT_SLUG);
                    setCompany(fallback);
                    // Menu dan pesanan juga pindah ke usaha bawaan (StoreProvider).
                    if (brandSlug !== DEFAULT_SLUG) {
                        setBrandSlug(DEFAULT_SLUG);
                        setIsLoading(!fallback);
                        return;
                    }
                }
                setIsLoading(false);
            });
        return () => controller.abort();
    }, [brandSlug]);

    // Sebelum layar digambar, supaya warna bawaan tidak sempat terlihat.
    useLayoutEffect(() => {
        if (!company) return;
        const root = document.documentElement;
        const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
        const [title, defaultThemeColor] = [document.title, themeColor?.content ?? ''];
        const vars = Object.entries(brandVars(company.primary_color));

        document.title = company.name;
        if (themeColor && company.primary_color) themeColor.content = company.primary_color;
        for (const [name, value] of vars) root.style.setProperty(name, value);
        return () => {
            document.title = title;
            if (themeColor) themeColor.content = defaultThemeColor;
            for (const [name] of vars) root.style.removeProperty(name);
        };
    }, [company]);

    const brand = useMemo(() => ({ slug, company, isLoading }), [slug, company, isLoading]);
    return <BrandContext value={brand}>{children}</BrandContext>;
}
