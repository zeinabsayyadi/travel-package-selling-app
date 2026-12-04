'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { AccountFrame } from '@/components/account/account-frame';
import { formatMoney } from '@/lib/format/money';
import {
  customerPaymentFailureLabel,
  customerPaymentStatusLabels,
  getCustomerPayment,
  retryCustomerPaymentVerification,
  type CustomerPaymentView,
} from '@/lib/api/payment-client';

export function PaymentResultScreen({ paymentId }: { paymentId: string | null }) {
  const [payment, setPayment] = useState<CustomerPaymentView | null>(null);
  const [loading, setLoading] = useState(true);
  const [retrying, setRetrying] = useState(false);
  const [error, setError] = useState('');

  const loadPayment = useCallback(async () => {
    if (!paymentId) {
      setLoading(false);
      return;
    }
    setError('');
    setLoading(true);
    try {
      setPayment(await getCustomerPayment(paymentId));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'وضعیت پرداخت دریافت نشد.');
    } finally {
      setLoading(false);
    }
  }, [paymentId]);

  useEffect(() => {
    void loadPayment();
  }, [loadPayment]);

  const retryVerification = async () => {
    if (!paymentId) return;
    setRetrying(true);
    setError('');
    try {
      await retryCustomerPaymentVerification(paymentId);
      await loadPayment();
    } catch (retryError) {
      setError(retryError instanceof Error ? retryError.message : 'بررسی پرداخت انجام نشد.');
    } finally {
      setRetrying(false);
    }
  };

  const verified = payment?.status === 'SUCCEEDED';
  const heading = verified
    ? 'پرداخت با موفقیت تأیید شد'
    : payment?.failureCode === 'CUSTOMER_CANCELLED'
      ? 'پرداخت لغو شد'
      : payment?.status === 'FAILED'
        ? 'پرداخت تأیید نشد'
        : payment?.status === 'REFUNDED'
          ? 'مبلغ پرداخت مسترد شده است'
          : 'وضعیت پرداخت در حال بررسی است';

  return (
    <AccountFrame>
      <section className="account-panel payment-result" aria-labelledby="payment-result-title">
        <p className="eyebrow">نتیجهٔ پرداخت</p>
        <h1 id="payment-result-title">{heading}</h1>
        {loading ? (
          <p className="account-loading" role="status">
            در حال دریافت نتیجهٔ تأییدشده از سامانه…
          </p>
        ) : error ? (
          <div className="booking-load-error">
            <p className="form-error" role="alert">
              {error}
            </p>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => void loadPayment()}
            >
              بررسی دوباره
            </button>
          </div>
        ) : !payment ? (
          <div className="feedback-card">
            <p>
              شمارهٔ پرداخت معتبر یا دسترسی به آن پیدا نشد؛ نتیجهٔ بازگشتی به‌تنهایی اثبات پرداخت
              نیست.
            </p>
          </div>
        ) : (
          <>
            <p>{customerPaymentStatusLabels[payment.status]}</p>
            <p>
              شمارهٔ سفارش: <bdi dir="ltr">{payment.orderReference}</bdi>
            </p>
            <p>مبلغ سفارش: {formatMoney(payment.amount, payment.currencyCode)}</p>
            {verified && payment.providerReference && (
              <p>
                کد پیگیری درگاه: <bdi dir="ltr">{payment.providerReference}</bdi>
              </p>
            )}
            {!verified && customerPaymentFailureLabel(payment.failureCode) && (
              <p>{customerPaymentFailureLabel(payment.failureCode)}</p>
            )}
            {payment.status === 'PENDING' && (
              <div>
                <p>تا زمان تأیید مستقیم درگاه، سفارش پرداخت‌شده محسوب نمی‌شود.</p>
                <button
                  className="button button-primary"
                  type="button"
                  disabled={retrying}
                  onClick={() => void retryVerification()}
                >
                  {retrying ? 'در حال بررسی…' : 'بررسی دوبارهٔ پرداخت'}
                </button>
              </div>
            )}
            <div className="payment-result-links">
              <Link className="button button-secondary" href="/account">
                بازگشت به حساب کاربری
              </Link>
              <Link
                className="text-link"
                href={`/account/orders/${encodeURIComponent(payment.orderReference)}`}
              >
                مشاهدهٔ سفارش
              </Link>
              <Link className="text-link" href="/account/payments">
                سوابق پرداخت
              </Link>
            </div>
          </>
        )}
      </section>
    </AccountFrame>
  );
}
