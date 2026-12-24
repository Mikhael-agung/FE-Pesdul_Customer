import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { parseError } from '../lib/api';
import { GOOGLE_CLIENT_ID } from '../lib/google';

type GsiId = {
    initialize: (config: { client_id: string; callback: (response: { credential: string }) => void }) => void;
    renderButton: (element: HTMLElement, options: Record<string, unknown>) => void;
};
declare global {
    interface Window {
        google?: { accounts: { id: GsiId } };
    }
}

/** Tanpa client id, semua bagian Google disembunyikan. */
export function GoogleSignIn({ onCredential }: { onCredential: (credential: string) => Promise<void> }) {
    const box = useRef<HTMLDivElement>(null);
    const callback = useRef(onCredential);
    useEffect(() => {
        callback.current = onCredential;
    });

    useEffect(() => {
        const clientId = GOOGLE_CLIENT_ID;
        if (!clientId) return;
        let tries = 0;
        // Script GIS dimuat async di index.html: tunggu sampai siap (maks ~5 dtk).
        const timer = setInterval(() => {
            const googleAccounts = window.google?.accounts.id;
            if (!googleAccounts && ++tries < 50) return;
            clearInterval(timer);
            if (!googleAccounts || !box.current) return;
            googleAccounts.initialize({
                client_id: clientId,
                callback: ({ credential }) => void callback.current(credential),
            });
            googleAccounts.renderButton(box.current, {
                theme: 'outline',
                size: 'large',
                text: 'continue_with',
                shape: 'rectangular',
                locale: 'id',
                width: Math.min(400, box.current.offsetWidth || 320),
            });
        }, 100);
        return () => clearInterval(timer);
    }, []);

    if (!GOOGLE_CLIENT_ID) return null;
    return <div ref={box} data-testid="google-btn" className="flex min-h-11 justify-center" />;
}

export function GoogleButton({ onError }: { onError: (message: string) => void }) {
    const { loginGoogle } = useAuth();
    const navigate = useNavigate();

    const signIn = async (credential: string) => {
        try {
            await loginGoogle(credential);
            navigate('/', { replace: true });
        } catch (caughtError) {
            const parsedError = parseError(caughtError);
            onError(
                parsedError.code === 'GOOGLE_ACCOUNT_CONFLICT'
                    ? 'Email ini sudah terdaftar dengan kata sandi. Masuk dengan sandi dulu, lalu hubungkan Google di halaman Akun.'
                    : parsedError.message,
            );
        }
    };

    if (!GOOGLE_CLIENT_ID) return null;
    return (
        <div className="mt-4">
            <div className="relative mb-4 flex items-center justify-center">
                <div className="h-px w-full bg-surface-container-high" />
                <span className="absolute bg-surface-container-lowest px-3 text-xs text-on-surface-variant">
                    atau masuk lebih cepat dengan
                </span>
            </div>
            <GoogleSignIn onCredential={signIn} />
        </div>
    );
}
