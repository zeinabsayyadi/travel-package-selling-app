import type { Metadata } from 'next';
import { ProtectedPage } from '@/components/account/protected-page';
import { AdminOrderDetailScreen } from '@/components/admin/admin-order-detail-screen';

export const metadata: Metadata = {
  title: 'بررسی سفارش',
  robots: { index: false, follow: false },
};

export default async function AdminOrderDetailsPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;
  return (
    <>
      <main className="page-main container account-main">
        <ProtectedPage>
          <AdminOrderDetailScreen orderId={orderId} />
        </ProtectedPage>
      </main>
    </>
  );
}
