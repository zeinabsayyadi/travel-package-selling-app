'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Compass, Menu, ShoppingBag, UserRound, X } from 'lucide-react';
import { useCustomer } from '@/components/auth/customer-provider';
import { formatPersianNumber } from '@/lib/format/date';

const navigation = [
  { label: 'همهٔ سفرها', href: '/products' },
  { label: 'تورها', href: '/products?type=TRIP_PACKAGE' },
  { label: 'پرواز', href: '/products?type=FLIGHT' },
  { label: 'اقامت', href: '/products?type=ACCOMMODATION' },
  { label: 'تجربه‌ها', href: '/products?type=ACTIVITY' },
];

export function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, status, cartCount } = useCustomer();

  return (
    <header className="site-header">
      <div className="header-inner container">
        <Link className="brand" href="/" aria-label="راه‌سفر، صفحهٔ اصلی">
          <span className="brand-mark" aria-hidden="true">
            <Compass size={22} strokeWidth={1.8} />
          </span>
          <span className="brand-copy">
            <strong>راه‌سفر</strong>
            <small>راهی برای دیدن</small>
          </span>
        </Link>
        <nav className={`main-nav${menuOpen ? ' is-open' : ''}`} aria-label="ناوبری اصلی">
          {navigation.map((item) => (
            <Link key={item.href} href={item.href} onClick={() => setMenuOpen(false)}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          <Link className="header-search-link" href="/products" aria-label="جست‌وجوی سفرها">
            جست‌وجو
          </Link>
          <Link
            className="header-account-link"
            href={user ? '/account' : '/login'}
            aria-label={user ? 'حساب من' : 'ورود به حساب کاربری'}
          >
            <UserRound size={18} aria-hidden="true" />
            <span>{status === 'authenticated' ? 'حساب من' : 'ورود'}</span>
          </Link>
          <Link
            className="header-cart-link"
            href="/cart"
            aria-label={`سبد خرید، ${formatPersianNumber(cartCount)} مورد`}
          >
            <ShoppingBag size={19} aria-hidden="true" />
            <span className="header-cart-label">سبد خرید</span>
            <span className="header-cart-count" aria-hidden="true">
              {formatPersianNumber(cartCount)}
            </span>
          </Link>
          <button
            className="menu-toggle"
            type="button"
            aria-label={menuOpen ? 'بستن فهرست' : 'بازکردن فهرست'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>
    </header>
  );
}
