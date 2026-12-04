import type { Metadata } from 'next';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { OrderDetailScreen } from '@/components/account/order-detail-screen';

export const metadata: Metadata = {
  title: 'جزئیات سفارش',
  robots: { index: false, follow: false },
};

export default async function CustomerOrderDetailsPage({
  params,
}: {
  params: Promise<{ orderReference: string }>;
}) {
  const { orderReference } = await params;
  return (
    <>
      <SiteHeader />
      <main className="page-main container account-main">
        <OrderDetailScreen orderReference={orderReference} />
      </main>
      <SiteFooter />
    </>
  );
}
