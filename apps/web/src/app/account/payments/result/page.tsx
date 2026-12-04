import { PaymentResultScreen } from '@/components/account/payment-result-screen';

export default async function PaymentResultPage({
  searchParams,
}: {
  searchParams: Promise<{ paymentId?: string; status?: string }>;
}) {
  const query = await searchParams;
  return <PaymentResultScreen paymentId={query.paymentId ?? null} />;
}
