import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { parseError } from '../lib/api';
import { AuthLayout } from '../components/AuthLayout';
import { Field } from '../components/Field';
import { GoogleButton } from '../components/GoogleButton';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', identifier: '', password: '', password_confirmation: '' });
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (field: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [field]: event.target.value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setFieldErrors({});
    setMessage('');
    setBusy(true);
    try {
      await register({...form, name: form.name.trim(), identifier: form.identifier.trim() });
      navigate('/', { replace: true });
    } catch (caughtError) {
      const parsedError = parseError(caughtError);
      setFieldErrors(parsedError.errors ?? {});
      if (!parsedError.errors) setMessage(parsedError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Buat Akun Baru" subtitle="Daftar sekali, pesan tanpa antre kapan saja.">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field id="name" label="Nama" icon="person" maxLength={100} autoComplete="name" placeholder="Nama lengkap"
          value={form.name} onChange={set('name')} error={fieldErrors.name?.[0]} required />
        <Field id="identifier" label="Nomor HP atau Email" maxLength={100} icon="alternate_email" autoComplete="username"
          placeholder="08123456789 atau email@domain.com" value={form.identifier}
          onChange={set('identifier')} error={fieldErrors.identifier?.[0]} required />
        <Field id="password" label="Kata Sandi" icon="lock" maxLength={72} type="password" autoComplete="new-password"
          placeholder="Minimal 8 karakter" value={form.password} onChange={set('password')}
          error={fieldErrors.password?.[0]} required minLength={8} />
        <Field id="password_confirmation" label="Ulangi Kata Sandi" icon="lock" type="password"
          autoComplete="new-password" placeholder="Ketik ulang kata sandi"
          value={form.password_confirmation} onChange={set('password_confirmation')}
          error={fieldErrors.password_confirmation?.[0]} required />
        {message && (
          <p className="rounded-lg bg-error-container p-3 text-xs text-on-error-container">{message}</p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="flex h-12 items-center justify-center rounded-xl bg-primary font-headline font-bold
            text-on-primary shadow-md transition-all active:scale-[0.99] disabled:opacity-60"
        >
          {busy ? 'Memproses...' : 'Daftar Sekarang'}
        </button>
        <GoogleButton onError={setMessage} />
      </form>
    </AuthLayout>
  );
}
