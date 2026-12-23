import { useState, type ReactNode } from 'react';
import { useBrand } from '../hooks/useBrand';
import { BrandInitial, BrandLogo } from './BrandLogo';

/** Logo dan nama usaha di tengah, untuk halaman sebelum masuk aplikasi. */
export function BrandHeading({ children }: { children?: ReactNode }) {
  const { company, isLoading } = useBrand();
  const [isWordmark, setIsWordmark] = useState(false);
  return (
    <div className="mb-5 flex flex-col items-center text-center">
      {company ? (
        <BrandLogo company={company} onSettled={setIsWordmark} squareClassName="mb-3 h-20 w-20 rounded-2xl" wideClassName="mb-3 h-16 max-w-56" fallback={<BrandInitial name={company.name} className="mb-3 h-20 w-20 rounded-2xl text-4xl" />} />
      ) : (
        <img src="/logo-icon.svg" alt="" className={`mb-3 h-16 w-16 drop-shadow-lg ${isLoading ? 'invisible' : ''}`} />
      )}
      <h1 className={`font-headline text-2xl font-extrabold tracking-tight wrap-anywhere ${isLoading ? 'invisible' : ''} ${isWordmark ? 'sr-only' : ''}`}>{company?.name ?? "PESDUL'S"}</h1>
      {children}
    </div>
  );
}
