import { createContext, useContext } from 'react';
import type { Company } from '../lib/branding';

type Brand = {
    /** Usaha dari alamat QR. null berarti aplikasi dibuka tanpa QR. */
    slug: string | null;
    /** null berarti datanya gagal dimuat dan tampilan bawaan PESDUL'S dipakai, kecuali masih `isLoading`. */
    company: Company | null;
    isLoading: boolean;
};

export const BrandContext = createContext<Brand>({ slug: null, company: null, isLoading: false });
export const useBrand = () => useContext(BrandContext);
