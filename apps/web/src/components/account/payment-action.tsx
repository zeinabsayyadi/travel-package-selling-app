'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  getZarinPalReadiness,
  initiateOrderPayment,
  safeZarinPalRedirectUrl,
  type ZarinPalReadinessView,
} from '@/lib/api/payment-client';

export function PaymentAction({ orderId }: { orderId: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [readiness, setReadiness] = useState<ZarinPalReadinessView | null>(null);
  const [checkingReadiness, setCheckingReadiness] = useState(true);
  const [readinessError, setReadinessError] = useState('');

  const refreshReadiness = useCallback(async () => {
    setCheckingReadiness(true);
    setReadinessError('');
    try {
      setReadiness(await getZarinPalReadiness());
    } catch (readinessError) {
      setReadinessError(
        readinessError instanceof Error ? readinessError.message : 'وضعیت آمادگی درگاه دریافت نشد.',
      );
    } finally {
      setCheckingReadiness(false);
    }
  }, []);

  useEffect(() => {
    void refreshReadiness();
  }, [refreshReadiness]);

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
      {checkingReadiness ? (
        <p className="account-loading" role="status">
          در حال بررسی آمادگی درگاه پرداخت…
        </p>
      ) : readinessError ? (
        <>
          <p className="form-error" role="alert">
            {readinessError}
          </p>
          <button
            className="button button-secondary"
            type="button"
            onClick={() => void refreshReadiness()}
          >
            بررسی دوبارهٔ وضعیت درگاه
          </button>
        </>
      ) : readiness && !readiness.ready ? (
        <p className="account-loading" role="status">
          درگاه زرین‌پال در حال حاضر برای پرداخت آماده نیست. لطفاً بعداً دوباره بررسی کنید.
        </p>
      ) : null}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {readiness?.ready && !checkingReadiness && (
        <button className="button button-primary" type="button" disabled={pending} onClick={start}>
          {pending ? 'در حال آماده‌سازی پرداخت…' : 'پرداخت امن با زرین‌پال'}
        </button>
      )}
    </div>
  );
}
