'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { AccountFrame } from '@/components/account/account-frame';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { formatMoney } from '@/lib/format/money';
import {
  customerOrderBookingProgressLabel,
  customerOrderStatusLabels,
  customerPaymentStatusLabel,
  listCustomerOrders,
  type CustomerOrderStatus,
  type CustomerOrdersView,
} from '@/lib/api/order-client';

const orderStatuses: CustomerOrderStatus[] = ['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED'];

const dateFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export default function CustomerOrdersPage() {
  const [result, setResult] = useState<CustomerOrdersView | null>(null);
  const [statusFilter, setStatusFilter] = useState<CustomerOrderStatus | ''>('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setResult(
        await listCustomerOrders({
          page,
          ...(statusFilter ? { status: statusFilter } : {}),
        }),
      );
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'سفارش‌ها دریافت نشدند.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  return (
    <>
      <SiteHeader />
      <main className="page-main container account-main">
        <AccountFrame>
          <section className="account-panel order-history" aria-labelledby="orders-title">
            <p className="eyebrow">خریدهای شما</p>
            <h1 id="orders-title">سفارش‌های من</h1>
            <p>وضعیت سفارش، پرداخت و رزروها مستقل از یکدیگر نمایش داده می‌شوند.</p>
            <label className="order-status-filter">
              وضعیت سفارش
              <select
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value as CustomerOrderStatus | '');
                  setPage(1);
                }}
              >
                <option value="">همهٔ سفارش‌ها</option>
                {orderStatuses.map((status) => (
                  <option value={status} key={status}>
                    {customerOrderStatusLabels[status]}
                  </option>
                ))}
              </select>
            </label>
            {error && (
              <div className="booking-load-error">
                <p className="form-error" role="alert">
                  {error}
                </p>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={() => void loadOrders()}
                >
                  تلاش دوباره
                </button>
              </div>
            )}
            {loading ? (
              <p className="account-loading" role="status">
                در حال دریافت سفارش‌ها…
              </p>
            ) : result?.data.length ? (
              <>
                <div className="order-history-list">
                  {result.data.map((order) => (
                    <article className="order-history-card" key={order.orderId}>
                      <header>
                        <div>
                          <p className="eyebrow">شمارهٔ سفارش</p>
                          <h2>
                            <bdi dir="ltr">{order.orderReference}</bdi>
                          </h2>
                          <time dateTime={order.createdAt}>
                            {dateFormatter.format(new Date(order.createdAt))}
                          </time>
                        </div>
                        <strong className="order-state">
                          {customerOrderStatusLabels[order.status]}
                        </strong>
                      </header>
                      <dl>
                        <div>
                          <dt>مبلغ کل</dt>
                          <dd>{formatMoney(order.totalAmount, order.currencyCode)}</dd>
                        </div>
                        <div>
                          <dt>وضعیت پرداخت</dt>
                          <dd>{customerPaymentStatusLabel(order.paymentStatus)}</dd>
                        </div>
                        <div>
                          <dt>وضعیت رزرو</dt>
                          <dd>{customerOrderBookingProgressLabel(order.bookingProgress)}</dd>
                        </div>
                      </dl>
                      <Link
                        className="button button-secondary"
                        href={`/account/orders/${encodeURIComponent(order.orderReference)}`}
                      >
                        مشاهدهٔ جزئیات سفارش
                      </Link>
                    </article>
                  ))}
                </div>
                {result.pagination.pageCount > 1 && (
                  <nav className="booking-pagination" aria-label="صفحه‌های سفارش‌ها">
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
                <p>هنوز سفارشی با این وضعیت پیدا نشد.</p>
                <Link className="button button-secondary" href="/products">
                  دیدن سفرها
                </Link>
              </div>
            )}
          </section>
        </AccountFrame>
      </main>
      <SiteFooter />
    </>
  );
}
