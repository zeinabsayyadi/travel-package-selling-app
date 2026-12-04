'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ProtectedPage } from '@/components/account/protected-page';
import { useCustomer } from '@/components/auth/customer-provider';

const accountLinks = [
  { href: '/account', label: 'نمای کلی' },
  { href: '/account/orders', label: 'سفارش‌های من' },
  { href: '/account/bookings', label: 'وضعیت رزروها' },
  { href: '/account/payments', label: 'پرداخت‌های من' },
  { href: '/account/profile', label: 'اطلاعات حساب' },
  { href: '/account/security', label: 'امنیت حساب' },
];

const managementLinks = [
  { href: '/admin', label: 'نمای کلی مدیریت', permission: 'dashboard.read' },
  { href: '/admin/orders', label: 'مدیریت سفارش‌ها', permission: 'orders.read' },
  {
    href: '/admin/orders/cancellations',
    label: 'درخواست‌های لغو',
    permission: 'orders.cancellations.read',
  },
  { href: '/admin/bookings', label: 'مدیریت رزروها', permission: 'bookings.read' },
];

export function AccountFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useCustomer();

  const onLogout = async () => {
    try {
      await logout();
      router.replace('/');
    } catch {
      router.replace('/login');
    }
  };

  return (
    <ProtectedPage>
      <div className="account-layout">
        <aside className="account-sidebar" aria-label="ناوبری حساب کاربری">
          <div className="account-identity">
            <span className="eyebrow">حساب من</span>
            <strong>{user?.fullName}</strong>
            <small>{user?.email || user?.phone}</small>
          </div>
          <nav>
            {[...accountLinks, ...(user ? managementLinks.filter(({ permission }) => user.permissions.includes(permission)) : [])].map((link) => {
              const isCurrent =
                pathname === link.href ||
                (link.href !== '/account' && pathname.startsWith(`${link.href}/`));
              return (
                <Link
                  className={isCurrent ? 'is-current' : ''}
                  href={link.href}
                  key={link.href}
                  aria-current={isCurrent ? 'page' : undefined}
                >
                  {link.label}
                </Link>
              );
            })}
            <button type="button" className="account-logout" onClick={onLogout}>
              خروج از حساب
            </button>
          </nav>
        </aside>
        <div className="account-content">{children}</div>
      </div>
    </ProtectedPage>
  );
}
