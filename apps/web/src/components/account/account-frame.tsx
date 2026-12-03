'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { ProtectedPage } from '@/components/account/protected-page';
import { useCustomer } from '@/components/auth/customer-provider';

const links = [
  { href: '/account', label: 'نمای کلی' },
  { href: '/account/profile', label: 'اطلاعات حساب' },
  { href: '/account/security', label: 'امنیت حساب' },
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
            {links.map((link) => (
              <Link
                className={pathname === link.href ? 'is-current' : ''}
                href={link.href}
                key={link.href}
                aria-current={pathname === link.href ? 'page' : undefined}
              >
                {link.label}
              </Link>
            ))}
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
