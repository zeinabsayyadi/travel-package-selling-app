import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { CustomerProvider } from '@/components/auth/customer-provider';
import './globals.css';

export const metadata: Metadata = {
  title: {
    default: 'راه‌سفر | پیدا کردن مسیر بعدی',
    template: '%s | راه‌سفر',
  },
  description: 'مقصدها و سفرهای منتشرشده را ببینید، جست‌وجو کنید و با هم مقایسه کنید.',
  openGraph: {
    type: 'website',
    locale: 'fa_IR',
    siteName: 'راه‌سفر',
    title: 'راه‌سفر | پیدا کردن مسیر بعدی',
    description: 'مقصدها و سفرهای منتشرشده را ببینید و مسیر بعدی‌تان را پیدا کنید.',
  },
  icons: {
    icon: '/icon.svg',
    apple: '/apple-touch-icon.png',
  },
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="fa" dir="rtl">
      <body>
        <CustomerProvider>{children}</CustomerProvider>
      </body>
    </html>
  );
}
