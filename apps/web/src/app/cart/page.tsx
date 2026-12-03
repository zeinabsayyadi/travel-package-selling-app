import type { Metadata } from 'next';
import Link from 'next/link';
import { SiteHeader } from '@/components/layout/site-header';
import { SiteFooter } from '@/components/layout/site-footer';
import { CartScreen } from '@/components/cart/cart-screen';

export const metadata: Metadata = { title: 'سبد خرید', robots: { index: false, follow: false } };

export default function CartPage() {
  return (
    <>
      <SiteHeader />
      <main className="page-main container cart-main">
        <div className="breadcrumb"><Link href="/">خانه</Link><span aria-hidden="true">/</span><span>سبد خرید</span></div>
        <CartScreen />
      </main>
      <SiteFooter />
    </>
  );
}
