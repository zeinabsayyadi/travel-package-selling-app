'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useCustomer } from '@/components/auth/customer-provider';
import { AccountFrame } from '@/components/account/account-frame';
import { SiteHeader } from '@/components/layout/site-header';
import { SiteFooter } from '@/components/layout/site-footer';

export default function AccountSecurityPage() {
  const { changePassword, logoutAll } = useCustomer();
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const change = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setMessage('');
    if (newPassword.length < 12) return setError('گذرواژهٔ تازه باید دست‌کم ۱۲ نویسه باشد.');
    if (newPassword !== confirmation) return setError('تکرار گذرواژه با گذرواژهٔ تازه یکسان نیست.');
    setPending(true);
    try {
      await changePassword({ currentPassword, newPassword });
      router.replace('/login?notice=password-changed');
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'تغییر گذرواژه انجام نشد.');
    } finally {
      setPending(false);
    }
  };

  const signOutEverywhere = async () => {
    if (!window.confirm('از همهٔ نشست‌های حساب خارج شوید؟')) return;
    setError('');
    setPending(true);
    try {
      await logoutAll();
      router.replace('/login?notice=logged-out-all');
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'خروج از نشست‌ها انجام نشد.');
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <SiteHeader />
      <main className="page-main container account-main">
        <div className="breadcrumb"><Link href="/">خانه</Link><span aria-hidden="true">/</span><Link href="/account">حساب من</Link><span aria-hidden="true">/</span><span>امنیت حساب</span></div>
        <AccountFrame>
          <section className="account-panel">
            <p className="eyebrow">امنیت حساب</p>
            <h1>گذرواژه</h1>
            <form className="account-form" onSubmit={change}>
              <label className="field-label">گذرواژهٔ فعلی<input type="password" autoComplete="current-password" dir="ltr" maxLength={128} required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label>
              <label className="field-label">گذرواژهٔ تازه<input type="password" autoComplete="new-password" dir="ltr" minLength={12} maxLength={128} required value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label>
              <label className="field-label">تکرار گذرواژهٔ تازه<input type="password" autoComplete="new-password" dir="ltr" maxLength={128} required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} /></label>
              {error && <p className="form-error" role="alert">{error}</p>}
              {message && <p className="form-success" role="status">{message}</p>}
              <button className="button button-primary" type="submit" disabled={pending}>{pending ? 'در حال بررسی…' : 'تغییر گذرواژه'}</button>
            </form>
          </section>
          <section className="account-panel account-security-actions">
            <h2>نشست‌های ورود</h2>
            <p>خروج از همهٔ نشست‌ها لغو توکن‌های تازه‌سازی را انجام می‌دهد. توکن‌های دسترسی جاری حداکثر تا پایان اعتبار کوتاه خود باقی می‌مانند.</p>
            <button className="button button-secondary" type="button" disabled={pending} onClick={signOutEverywhere}>خروج از همهٔ نشست‌ها</button>
          </section>
        </AccountFrame>
      </main>
      <SiteFooter />
    </>
  );
}
