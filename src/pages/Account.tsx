import { useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { GoogleSignIn } from '../components/GoogleButton';
import { parseError } from '../lib/api';
import { GOOGLE_CLIENT_ID } from '../lib/google';

export default function Account() {
  const { user, linkGoogle, logout } = useAuth();
  const [errorMessage, setErrorMessage] = useState('');
  if (!user) return null;

  const link = async (credential: string) => {
    setErrorMessage('');
    try {
      await linkGoogle(credential);
    } catch (caughtError) {
      setErrorMessage(parseError(caughtError).message);
    }
  };

  return (
    <div className="mx-auto max-w-xl pb-6">
      <h1 className="font-headline text-xl font-extrabold wrap-anywhere">{user.name}</h1>
      <p className="mb-4 text-sm text-on-surface-variant wrap-anywhere">{user.identifier}</p>

      {(GOOGLE_CLIENT_ID || user.google_linked) && (
        <section className="mb-3 rounded-2xl bg-surface-container-lowest p-4 shadow-sm">
          <h2 className="font-headline font-bold">Akun Google</h2>
          {user.google_linked ? (
            <p className="mt-1 text-sm text-on-surface-variant" role="status">Sudah terhubung. Kamu bisa masuk dengan Google.</p>
          ) : (
            <>
              <p className="mb-4 mt-1 text-sm text-on-surface-variant">Hubungkan supaya bisa masuk tanpa kata sandi. Riwayat pesananmu tetap di akun ini.</p>
              <GoogleSignIn onCredential={link} />
            </>
          )}
          {errorMessage && <p role="alert" className="mt-3 rounded-lg bg-error-container p-3 text-xs text-on-error-container">{errorMessage}</p>}
        </section>
      )}
      <button onClick={logout} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-surface-container-high text-sm font-bold">
        <span className="icon">logout</span>
        Keluar
      </button>
    </div>
  );
}
