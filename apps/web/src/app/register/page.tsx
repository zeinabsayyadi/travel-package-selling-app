import type { Metadata } from 'next';
import { SiteHeader } from '@/components/layout/site-header';
import { SiteFooter } from '@/components/layout/site-footer';
import { AuthForm } from '@/components/auth/auth-form';
import { safeReturnPath } from '@/lib/auth/return-path';

export const metadata: Metadata = {
  title: 'ساخت حساب کاربری',
  robots: { index: false, follow: false },
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <>
      <SiteHeader />
      <main className="page-main auth-page container">
        <section className="auth-panel" aria-labelledby="register-title">
          <p className="eyebrow">یک مسیر تازه</p>
          <h1 id="register-title">ساخت حساب کاربری</h1>
          <p className="auth-intro">نام و دست‌کم یکی از راه‌های تماس را وارد کنید.</p>
          <AuthForm mode="register" nextPath={safeReturnPath(next)} />
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
