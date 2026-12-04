'use client';

import Link from 'next/link';
import { Home, Menu, UserRound, X } from 'lucide-react';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { useCustomer } from '@/components/auth/customer-provider';

const navigation = [
  { href: '/admin', label: 'نمای کلی', permission: 'dashboard.read' },
  { href: '/admin/orders', label: 'سفارش‌ها', permission: 'orders.read' },
  {
    href: '/admin/orders/cancellations',
    label: 'درخواست‌های لغو',
    permission: 'orders.cancellations.read',
  },
  { href: '/admin/bookings', label: 'رزروها', permission: 'bookings.read' },
] as const;

function requiredPermission(pathname: string): string | null {
  if (pathname === '/admin') return 'dashboard.read';
  if (pathname.startsWith('/admin/orders/cancellations')) return 'orders.cancellations.read';
  if (pathname.startsWith('/admin/orders')) return 'orders.read';
  if (pathname.startsWith('/admin/bookings')) return 'bookings.read';
  return null;
}

function currentSection(pathname: string): string {
  if (/^\/admin\/orders\/[^/]+$/.test(pathname)) return 'جزئیات سفارش';
  return (
    navigation.find(
      ({ href }) => pathname === href || (href !== '/admin' && pathname.startsWith(`${href}/`)),
    )?.label ?? 'مدیریت سامانه'
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const { user, status } = useCustomer();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileNavigationOpen, setMobileNavigationOpen] = useState(false);

  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [pathname, router, status]);

  useEffect(() => {
    setMobileNavigationOpen(false);
  }, [pathname]);

  if (status !== 'authenticated' || !user) {
    return (
      <div className="admin-session-loading" role="status" aria-live="polite">
        در حال بررسی دسترسی مدیریت…
      </div>
    );
  }

  if (!user.roles.includes('ADMIN') && !user.roles.includes('SUPER_ADMIN')) {
    return (
      <section className="admin-access-denied" role="alert">
        <h1>دسترسی مجاز نیست</h1>
        <p>این بخش فقط برای حساب‌های مدیریتی در دسترس است.</p>
        <Link className="button button-secondary" href="/account">
          بازگشت به حساب کاربری
        </Link>
      </section>
    );
  }

  const permission = requiredPermission(pathname);
  if (!permission || !user.permissions.includes(permission)) {
    return (
      <section className="admin-access-denied" role="alert">
        <h1>دسترسی مجاز نیست</h1>
        <p>حساب شما مجوز مشاهدهٔ این بخش را ندارد.</p>
        <Link className="button button-secondary" href="/admin">
          بازگشت به نمای کلی
        </Link>
      </section>
    );
  }

  const section = currentSection(pathname);
  const canReadDashboard = user.permissions.includes('dashboard.read');

  return (
    <div className="admin-shell">
      {mobileNavigationOpen && (
        <button
          aria-label="بستن فهرست مدیریت"
          className="admin-sidebar-backdrop"
          onClick={() => setMobileNavigationOpen(false)}
          type="button"
        />
      )}
      <aside
        className={`admin-sidebar${mobileNavigationOpen ? ' is-open' : ''}`}
        aria-label="فهرست مدیریت"
      >
        {canReadDashboard ? (
          <Link className="admin-sidebar-brand" href="/admin">
            <span aria-hidden="true">ر</span>
            <span>
              <strong>راه‌سفر</strong>
              <small>پنل مدیریت</small>
            </span>
          </Link>
        ) : (
          <div className="admin-sidebar-brand">
            <span aria-hidden="true">ر</span>
            <span>
              <strong>راه‌سفر</strong>
              <small>پنل مدیریت</small>
            </span>
          </div>
        )}
        <nav aria-label="بخش‌های مدیریت">
          {navigation
            .filter(({ permission: itemPermission }) => user.permissions.includes(itemPermission))
            .map(({ href, label }) => {
              const active =
                pathname === href || (href !== '/admin' && pathname.startsWith(`${href}/`));
              return (
                <Link
                  aria-current={active ? 'page' : undefined}
                  className={active ? 'is-active' : undefined}
                  href={href}
                  key={href}
                >
                  {label}
                </Link>
              );
            })}
        </nav>
        <p className="admin-sidebar-note">وضعیت سفارش، پرداخت و رزروها مستقل ثبت می‌شود.</p>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <button
            aria-expanded={mobileNavigationOpen}
            aria-label={mobileNavigationOpen ? 'بستن فهرست مدیریت' : 'بازکردن فهرست مدیریت'}
            className="admin-mobile-menu"
            onClick={() => setMobileNavigationOpen((open) => !open)}
            type="button"
          >
            {mobileNavigationOpen ? (
              <X aria-hidden="true" size={20} />
            ) : (
              <Menu aria-hidden="true" size={20} />
            )}
          </button>
          <div className="admin-breadcrumbs" aria-label="مسیر صفحه">
            {canReadDashboard ? <Link href="/admin">مدیریت</Link> : <span>مدیریت</span>}
            {pathname !== '/admin' && (
              <>
                <span aria-hidden="true">/</span>
                <span aria-current="page">{section}</span>
              </>
            )}
          </div>
          <nav className="admin-return-links" aria-label="پیوندهای بازگشت">
            <Link href="/account" aria-label="بازگشت به حساب کاربری">
              <UserRound aria-hidden="true" size={16} />
              <span>بازگشت به حساب کاربری</span>
            </Link>
            <Link href="/" aria-label="صفحهٔ اصلی سایت">
              <Home aria-hidden="true" size={16} />
              <span>صفحهٔ اصلی سایت</span>
            </Link>
          </nav>
          <div className="admin-user">
            <span className="admin-user-mark" aria-hidden="true">
              {user.fullName.trim().slice(0, 1)}
            </span>
            <span>
              <strong>{user.fullName}</strong>
              <small>مدیر سامانه</small>
            </span>
          </div>
        </header>
        <div className="admin-page-content">{children}</div>
      </div>
    </div>
  );
}
