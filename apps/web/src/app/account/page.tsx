import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteHeader } from '@/components/layout/site-header';
import { SiteFooter } from '@/components/layout/site-footer';
import { AccountFrame } from '@/components/account/account-frame';

export const metadata: Metadata = { title: 'حساب کاربری', robots: { index: false, follow: false } };

export default function AccountPage() {
  return (
    <>
      <SiteHeader />
      <main className="page-main container account-main">
        <div className="breadcrumb">
          <Link href="/">خانه</Link>
          <span aria-hidden="true">/</span>
          <span>حساب کاربری</span>
        </div>
        <AccountFrame>
          <section className="account-panel">
            <p className="eyebrow">خوش آمدید</p>
            <h1>حساب کاربری شما</h1>
            <p>اطلاعات تماس و تنظیمات امنیتی حساب خود را مدیریت کنید.</p>
            <div className="account-shortcuts">
              <Link className="button button-secondary" href="/account/orders">
                سفارش‌های من
              </Link>
              <Link className="button button-secondary" href="/account/profile">
                ویرایش اطلاعات
              </Link>
              <Link className="button button-secondary" href="/account/security">
                تنظیمات امنیتی
              </Link>
            </div>
          </section>
          <section className="account-panel account-orders-note">
            <h2>سفارش‌های من</h2>
            <p>مبلغ، وضعیت پرداخت و روند رزرو هر سفارش را جداگانه پیگیری کنید.</p>
            <Link className="button button-secondary" href="/account/orders">
              مشاهدهٔ سفارش‌ها
            </Link>
          </section>
          <section className="account-panel account-orders-note">
            <h2>پیگیری رزروها</h2>
            <p>وضعیت هماهنگی خدمات ثبت‌شده را جداگانه ببینید.</p>
            <Link className="button button-secondary" href="/account/bookings">
              مشاهدهٔ وضعیت رزروها
            </Link>
          </section>
        </AccountFrame>
      </main>
      <SiteFooter />
    </>
  );
}
