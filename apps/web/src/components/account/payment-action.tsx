'use client';

import { useState } from 'react';
import { initiateOrderPayment, safeZarinPalRedirectUrl } from '@/lib/api/payment-client';

export function PaymentAction({ orderId }: { orderId: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const start = async () => {
    setPending(true);
    setError('');
    try {
      const payment = await initiateOrderPayment(orderId);
      window.location.assign(safeZarinPalRedirectUrl(payment.redirectUrl));
    } catch (startError) {
      setError(
        startError instanceof Error
          ? startError.message
          : 'درخواست پرداخت آغاز نشد. دوباره تلاش کنید.',
      );
    } finally {
      setPending(false);
    }
  };

  return (
    <div className="payment-action">
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="button button-primary" type="button" disabled={pending} onClick={start}>
        {pending ? 'در حال آماده‌سازی پرداخت…' : 'پرداخت امن با زرین‌پال'}
      </button>
    </div>
  );
}
