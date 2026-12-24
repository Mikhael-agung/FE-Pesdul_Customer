import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { parseError } from '../lib/api';
import { AuthLayout } from '../components/AuthLayout';
import { Field } from '../components/Field';
import { GoogleButton } from '../components/GoogleButton';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setErrorMessage('');
    setBusy(true);
    try {
      await login(identifier.trim(), password);
      navigate('/', { replace: true });
    } catch (caughtError) {
      const parsedError = parseError(caughtError);
      setErrorMessage(parsedError.code === 'UNAUTHENTICATED' ? 'Email/nomor HP atau kata sandi salah.' : parsedError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title="Selamat Datang Kembali!"
      subtitle="Masuk untuk melanjutkan pesanan atau melihat riwayat tiket QR Anda."
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field
          id="identifier"
          label="Nomor HP atau Email"
          icon="alternate_email"
          autoComplete="username"
          placeholder="08123456789 atau email@domain.com"
          value={identifier}
          onChange={(event) => setIdentifier(event.target.value)}
          required
        />
        <Field
          id="password"
          label="Kata Sandi"
          icon="lock"
          type="password"
          autoComplete="current-password"
          placeholder="Masukkan kata sandi"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
        {errorMessage && (
          <p className="rounded-lg bg-error-container p-3 text-xs text-on-error-container">{errorMessage}</p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary font-headline font-bold
            text-on-primary shadow-md transition-all active:scale-[0.99] disabled:opacity-60"
        >
          {busy ? 'Memproses...' : 'Masuk Sekarang'}
        </button>
        <GoogleButton onError={setErrorMessage} />
      </form>
    </AuthLayout>
  );
}
