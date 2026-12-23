import type { ReactNode } from 'react';
import { BrandHeading } from './BrandHeading';

/** Layar sebelum cabang diketahui: pilih cabang, QR tidak berlaku, atau gagal terhubung. */
export function StoreScreen({ title, text, action, children }: { title: string; text: string; action?: { label: string; run: () => void }; children?: ReactNode }) {
  return (
    <main className="animate-fade-in mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-8">
      <BrandHeading />
      <h2 className="font-headline text-xl font-extrabold">{title}</h2>
      <p className="mb-4 mt-1 text-sm text-on-surface-variant">{text}</p>
      {children}
      {action && (
        <button onClick={action.run} className="h-12 w-full rounded-xl bg-primary font-headline font-bold text-on-primary shadow-md">
          {action.label}
        </button>
      )}
    </main>
  );
}
