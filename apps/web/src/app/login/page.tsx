import type { Metadata } from 'next';
import { SiteHeader } from '@/components/layout/site-header';
import { SiteFooter } from '@/components/layout/site-footer';
import { AuthForm } from '@/components/auth/auth-form';
import { safeReturnPath } from '@/lib/auth/return-path';

export const metadata: Metadata = {
  title: 'ورود به حساب',
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  return (
    <>
      <SiteHeader />
      <main className="page-main auth-page container">
        <section className="auth-panel" aria-labelledby="login-title">
          <p className="eyebrow">به راه‌سفر خوش آمدید</p>
          <h1 id="login-title">ورود به حساب کاربری</h1>
          <p className="auth-intro">با ایمیل یا شمارهٔ همراهی که ثبت کرده‌اید وارد شوید.</p>
          <AuthForm mode="login" nextPath={safeReturnPath(next)} />
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
