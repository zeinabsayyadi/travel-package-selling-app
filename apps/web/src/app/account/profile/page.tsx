'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { useCustomer } from '@/components/auth/customer-provider';
import { AccountFrame } from '@/components/account/account-frame';
import { SiteHeader } from '@/components/layout/site-header';
import { SiteFooter } from '@/components/layout/site-footer';

export default function AccountProfilePage() {
  const { user, updateProfile } = useCustomer();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    setFullName(user?.fullName ?? '');
    setEmail(user?.email ?? '');
    setPhone(user?.phone ?? '');
  }, [user]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setMessage('');
    if (!email.trim() && !phone.trim()) return setError('ایمیل یا شمارهٔ همراه را نگه دارید.');
    setPending(true);
    try {
      await updateProfile({
        fullName: fullName.trim(),
        email: email.trim() || null,
        phone: phone.trim() || null,
      });
      setMessage('اطلاعات حساب ذخیره شد.');
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'ذخیرهٔ اطلاعات انجام نشد.');
    } finally {
      setPending(false);
    }
  };

  return (
    <>
      <SiteHeader />
      <main className="page-main container account-main">
        <div className="breadcrumb"><Link href="/">خانه</Link><span aria-hidden="true">/</span><Link href="/account">حساب من</Link><span aria-hidden="true">/</span><span>اطلاعات حساب</span></div>
        <AccountFrame>
          <section className="account-panel">
            <p className="eyebrow">اطلاعات حساب</p>
            <h1>مشخصات تماس</h1>
            <form className="account-form" onSubmit={submit}>
              <label className="field-label">
                نام کامل
                <input name="fullName" autoComplete="name" minLength={2} maxLength={160} required value={fullName} onChange={(event) => setFullName(event.target.value)} />
              </label>
              <label className="field-label">
                ایمیل
                <input name="email" type="email" autoComplete="email" dir="ltr" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} />
              </label>
              <label className="field-label">
                شمارهٔ همراه
                <input name="phone" type="tel" autoComplete="tel" dir="ltr" maxLength={32} value={phone} onChange={(event) => setPhone(event.target.value)} />
              </label>
              {error && <p className="form-error" role="alert">{error}</p>}
              {message && <p className="form-success" role="status">{message}</p>}
              <button className="button button-primary" type="submit" disabled={pending}>{pending ? 'در حال ذخیره…' : 'ذخیرهٔ تغییرات'}</button>
            </form>
          </section>
        </AccountFrame>
      </main>
      <SiteFooter />
    </>
  );
}
