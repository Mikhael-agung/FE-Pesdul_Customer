import { api } from './api';
import { forgetCompanySlug } from './visit';

/** `tagline` tidak ada di data yang tersimpan sebelum fitur ini. */
export type Company = { name: string; tagline?: string | null; slug: string; logo_url: string | null; primary_color: string | null };

/** Slogan selama usaha belum menulis sendiri. */
export const DEFAULT_TAGLINE = 'Pesan Dulu Bebas Antre';

const cacheKey = (slug: string) => `pesduls_brand:${slug}`;

export function forgetCompany(slug: string) {
    forgetCompanySlug();
    try {
        localStorage.removeItem(cacheKey(slug));
    } catch {
        /* abaikan */
    }
}

/** Data kunjungan sebelumnya, supaya splash tidak menunggu jaringan. */
export function readCachedCompany(slug: string): Company | null {
    try {
        const saved = JSON.parse(localStorage.getItem(cacheKey(slug)) ?? 'null') as Company | null;
        return typeof saved?.name === 'string' ? saved : null;
    } catch {
        return null;
    }
}

export async function fetchCompany(slug: string, signal: AbortSignal): Promise<Company> {
    const company = (await api.get<{ data: Company }>(`/companies/${slug}`, { signal, timeout: 10_000 })).data.data;
    try {
        localStorage.setItem(cacheKey(slug), JSON.stringify(company));
    } catch {
        /* abaikan */
    }
    return company;
}

type Rgb = [number, number, number];

const WHITE = '#ffffff';
const BLACK = '#000000';
const INK = '#121c2a';
/** Batas kontras teks WCAG AA. */
const READABLE = 4.5;

const toRgb = (hex: string) => [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16)) as Rgb;
const mix = (from: string, to: string, amount: number) => {
    const target = toRgb(to);
    return `#${toRgb(from).map((channel, index) => Math.round(channel + (target[index] - channel) * amount).toString(16).padStart(2, '0')).join('')}`;
};
const luminance = (hex: string) => {
    const [red, green, blue] = toRgb(hex).map((channel) => (channel / 255 <= 0.03928 ? channel / 255 / 12.92 : ((channel / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};
const contrast = (firstColor: string, secondColor: string) => {
    const [light, dark] = [luminance(firstColor), luminance(secondColor)].sort((first, second) => second - first);
    return (light + 0.05) / (dark + 0.05);
};
/** Gelapkan warna sampai terbaca sebagai teks di atas `background`. */
const readableOn = (background: string, color: string) => {
    for (let amount = 0; amount < 1; amount += 0.06) {
        const candidate = mix(color, BLACK, amount);
        if (contrast(candidate, background) >= READABLE) return candidate;
    }
    return BLACK;
};

/** Variabel tema dari satu warna usaha. Warna apa pun yang dipilih pemilik, teksnya tetap terbaca. */
export function brandVars(color: string | null | undefined): Record<string, string> {
    if (!color || !/^#[0-9a-f]{6}$/i.test(color)) return {};
    const onColor = contrast(color, WHITE) >= READABLE || contrast(color, WHITE) > contrast(color, INK) ? WHITE : INK;
    const tint = mix(color, WHITE, 0.86);
    const text = readableOn(tint, color);
    return {
        '--color-primary': text,
        '--background-color-primary': color,
        '--color-on-primary': onColor,
        '--color-primary-container': mix(color, onColor === WHITE ? BLACK : WHITE, 0.14),
        '--color-on-primary-container': onColor,
        '--color-primary-fixed': tint,
        '--color-on-primary-fixed': text,
        '--color-secondary-fixed': tint,
        '--color-on-secondary-fixed': text,
        '--color-secondary-container': color,
        '--color-outline-variant': mix(color, WHITE, 0.7),
    };
}
