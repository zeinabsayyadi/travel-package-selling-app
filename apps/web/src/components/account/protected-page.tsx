'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useCustomer } from '@/components/auth/customer-provider';

export function ProtectedPage({ children }: { children: ReactNode }) {
  const { status } = useCustomer();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status !== 'unauthenticated') return;
    const intendedPath = `${window.location.pathname}${window.location.search}`;
    router.replace(`/login?next=${encodeURIComponent(intendedPath || pathname)}`);
  }, [status, pathname, router]);

  if (status !== 'authenticated') {
    return (
      <div className="account-loading" role="status" aria-live="polite">
        در حال بررسی حساب کاربری…
      </div>
    );
  }
  return children;
}
