'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { AccountFrame } from '@/components/account/account-frame';
import { formatMoney } from '@/lib/format/money';
import {
  customerPaymentFailureLabel,
  customerPaymentStatusLabels,
  listCustomerPayments,
  type CustomerPaymentsView,
} from '@/lib/api/payment-client';

const paymentDateFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export default function CustomerPaymentsPage() {
  const [result, setResult] = useState<CustomerPaymentsView | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadPayments = useCallback(async () => {
    setError('');
    setLoading(true);
    try {
      setResult(await listCustomerPayments(page));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'سوابق پرداخت دریافت نشد.');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  return (
    <AccountFrame>
      <section className="account-panel" aria-labelledby="payments-title">
        <p className="eyebrow">حساب مالی</p>
        <h1 id="payments-title">سوابق پرداخت</h1>
        <p>مبلغ‌ها به تومان نمایش داده می‌شوند؛ پرداخت فقط پس از تأیید سمت سرور نهایی است.</p>
        {error && (
          <div className="booking-load-error">
            <p className="form-error" role="alert">
              {error}
            </p>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => void loadPayments()}
            >
              تلاش دوباره
            </button>
          </div>
        )}
        {loading ? (
          <p className="account-loading" role="status">
            در حال دریافت سوابق پرداخت…
          </p>
        ) : result?.data.length ? (
          <>
            <div className="payment-history-list">
              {result.data.map((payment) => (
                <article className="payment-history-card" key={payment.id}>
                  <header>
                    <div>
                      <h2>
                        <Link
                          href={`/account/orders/${encodeURIComponent(payment.orderReference)}`}
                        >
                          سفارش <bdi dir="ltr">{payment.orderReference}</bdi>
                        </Link>
                      </h2>
                      <time dateTime={payment.createdAt}>
                        {paymentDateFormatter.format(new Date(payment.createdAt))}
                      </time>
                    </div>
                    <strong>{customerPaymentStatusLabels[payment.status]}</strong>
                  </header>
                  <p>{formatMoney(payment.amount, payment.currencyCode)}</p>
                  {customerPaymentFailureLabel(payment.failureCode) && (
                    <p>{customerPaymentFailureLabel(payment.failureCode)}</p>
                  )}
                  {payment.providerReference && (
                    <p>
                      کد پیگیری درگاه: <bdi dir="ltr">{payment.providerReference}</bdi>
                    </p>
                  )}
                </article>
              ))}
            </div>
            {result.pagination.pageCount > 1 && (
              <nav className="booking-pagination" aria-label="صفحه‌های پرداخت">
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((current) => current - 1)}
                >
                  قبلی
                </button>
                <span>
                  صفحهٔ {new Intl.NumberFormat('fa-IR').format(page)} از{' '}
                  {new Intl.NumberFormat('fa-IR').format(result.pagination.pageCount)}
                </span>
                <button
                  type="button"
                  className="button button-secondary"
                  disabled={page >= result.pagination.pageCount}
                  onClick={() => setPage((current) => current + 1)}
                >
                  بعدی
                </button>
              </nav>
            )}
          </>
        ) : (
          <div className="feedback-card">
            <p>هنوز پرداختی ثبت نشده است.</p>
          </div>
        )}
      </section>
    </AccountFrame>
  );
}
