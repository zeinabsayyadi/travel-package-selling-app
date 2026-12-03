'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useCustomer } from '@/components/auth/customer-provider';
import { validateLogin, validateRegistration } from '@/lib/auth/validation';

export function AuthForm({ mode, nextPath }: { mode: 'login' | 'register'; nextPath: string }) {
  const isRegister = mode === 'register';
  const router = useRouter();
  const { login, register } = useCustomer();
  const [fullName, setFullName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    const validationError = isRegister
      ? validateRegistration({ fullName, email, phone, password, confirmation })
      : validateLogin({ identifier, password });
    if (validationError) return setError(validationError);

    setPending(true);
    try {
      if (isRegister) {
        await register({
          fullName: fullName.trim(),
          ...(email.trim() ? { email: email.trim() } : {}),
          ...(phone.trim() ? { phone: phone.trim() } : {}),
          password,
        });
      } else {
        await login({ identifier: identifier.trim(), password });
      }
      router.replace(nextPath);
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'ورود به حساب انجام نشد.');
    } finally {
      setPending(false);
    }
  };

  return (
    <form className="auth-form" onSubmit={submit} noValidate>
      {isRegister ? (
        <>
          <label className="field-label">
            نام کامل
            <input
              autoComplete="name"
              name="fullName"
              required
              minLength={2}
              maxLength={160}
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
            />
          </label>
          <label className="field-label">
            ایمیل <span className="optional-label">(اختیاری)</span>
            <input
              autoComplete="email"
              dir="ltr"
              name="email"
              type="email"
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </label>
          <label className="field-label">
            شمارهٔ همراه <span className="optional-label">(اختیاری)</span>
            <input
              autoComplete="tel"
              dir="ltr"
              name="phone"
              type="tel"
              maxLength={32}
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
            />
          </label>
        </>
      ) : (
        <label className="field-label">
          ایمیل یا شمارهٔ همراه
          <input
            autoComplete="username"
            dir="auto"
            name="identifier"
            required
            maxLength={254}
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
          />
        </label>
      )}
      <label className="field-label">
        گذرواژه
        <span className="password-field">
          <input
            autoComplete={isRegister ? 'new-password' : 'current-password'}
            dir="ltr"
            name="password"
            type={showPassword ? 'text' : 'password'}
            required
            minLength={isRegister ? 12 : 1}
            maxLength={128}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <button
            className="password-visibility"
            type="button"
            aria-label={showPassword ? 'پنهان‌کردن گذرواژه' : 'نمایش گذرواژه'}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((value) => !value)}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </span>
      </label>
      {isRegister && (
        <label className="field-label">
          تکرار گذرواژه
          <input
            autoComplete="new-password"
            dir="ltr"
            name="passwordConfirmation"
            type={showPassword ? 'text' : 'password'}
            required
            maxLength={128}
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
          />
        </label>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="button button-primary auth-submit" type="submit" disabled={pending}>
        {pending ? 'در حال بررسی…' : isRegister ? 'ساخت حساب کاربری' : 'ورود'}
      </button>
      <p className="auth-alternate">
        {isRegister ? 'حساب دارید؟ ' : 'حساب کاربری ندارید؟ '}
        <Link href={isRegister ? '/login' : '/register'}>
          {isRegister ? 'وارد شوید' : 'ثبت‌نام کنید'}
        </Link>
      </p>
    </form>
  );
}
