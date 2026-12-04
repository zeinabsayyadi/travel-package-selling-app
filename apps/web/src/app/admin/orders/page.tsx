'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ProtectedPage } from '@/components/account/protected-page';
import { useCustomer } from '@/components/auth/customer-provider';
import {
  getAdminOrders,
  type AdminOrderListView,
  type AdminOrderSortField,
} from '@/lib/api/admin-order-client';
import {
  customerOrderStatusLabels,
  customerPaymentStatusLabel,
  type CustomerOrderStatus,
  type CustomerPaymentStatus,
} from '@/lib/api/order-client';
import type { AdminBookingStatus } from '@/lib/api/booking-client';
import { formatMoney } from '@/lib/format/money';

const orderStatuses: CustomerOrderStatus[] = ['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED'];
const paymentStatuses: CustomerPaymentStatus[] = ['PENDING', 'SUCCEEDED', 'FAILED', 'REFUNDED'];
const dateFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

function dateToIso(value: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function adminBookingProgressLabel(status: AdminBookingStatus | 'MIXED' | 'NONE'): string {
  if (status === 'MIXED') return 'رزروها در وضعیت‌های متفاوت';
  if (status === 'NONE') return 'رزروی ثبت نشده';
  const labels: Record<AdminBookingStatus, string> = {
    PENDING: 'در انتظار بررسی',
    SUPPLIER_CONTACTED: 'تأمین‌کننده مطلع شده',
    CONFIRMED: 'تأیید شده',
    REJECTED: 'رد شده',
    CANCELLED: 'لغو شده',
    FAILED: 'ناموفق',
    COMPLETED: 'تکمیل شده',
  };
  return labels[status];
}

export default function AdminOrdersPage() {
  const { user } = useCustomer();
  const [result, setResult] = useState<AdminOrderListView | null>(null);
  const [draftSearch, setDraftSearch] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<CustomerOrderStatus | ''>('');
  const [paymentStatus, setPaymentStatus] = useState<CustomerPaymentStatus | ''>('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [sortBy, setSortBy] = useState<AdminOrderSortField>('createdAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setResult(
        await getAdminOrders({
          page,
          search,
          ...(status ? { status } : {}),
          ...(paymentStatus ? { paymentStatus } : {}),
          ...(dateToIso(createdFrom) ? { createdFrom: dateToIso(createdFrom) } : {}),
          ...(dateToIso(createdTo) ? { createdTo: dateToIso(createdTo) } : {}),
          sortBy,
          sortOrder,
        }),
      );
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'سفارش‌ها دریافت نشدند.');
    } finally {
      setLoading(false);
    }
  }, [createdFrom, createdTo, page, paymentStatus, search, sortBy, sortOrder, status]);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const isAdministrator = user?.roles.includes('ADMIN') ?? false;

  return (
    <>
      <main className="page-main container account-main">
        <ProtectedPage>
          {!isAdministrator ? (
            <section className="account-panel">
              <h1>دسترسی مجاز نیست</h1>
              <p>این بخش فقط برای حساب‌های مدیریتی در دسترس است.</p>
              <Link href="/account" className="button button-secondary">
                بازگشت به حساب کاربری
              </Link>
            </section>
          ) : (
            <section className="account-panel admin-orders" aria-labelledby="admin-orders-title">
              <header className="admin-orders-heading">
                <div>
                  <p className="eyebrow">عملیات فروش</p>
                  <h1 id="admin-orders-title">مدیریت سفارش‌ها</h1>
                  <p>وضعیت سفارش، پرداخت و تکمیل رزروها مستقل از یکدیگر نمایش داده می‌شوند.</p>
                </div>
                <nav aria-label="بخش‌های مدیریت">
                  {user?.permissions.includes('orders.cancellations.read') && (
                    <Link className="button button-secondary" href="/admin/orders/cancellations">
                      درخواست‌های لغو
                    </Link>
                  )}
                  {user?.permissions.includes('bookings.read') && (
                    <Link className="button button-secondary" href="/admin/bookings">
                      مدیریت رزروها
                    </Link>
                  )}
                </nav>
              </header>

              <form
                className="admin-order-filters"
                onSubmit={(event) => {
                  event.preventDefault();
                  setSearch(draftSearch.trim());
                  setPage(1);
                }}
              >
                <label className="admin-order-search">
                  جست‌وجو با شمارهٔ سفارش یا نام، ایمیل و تلفن مشتری
                  <input
                    value={draftSearch}
                    maxLength={120}
                    onChange={(event) => setDraftSearch(event.target.value)}
                    placeholder="شناسهٔ سفارش یا مشخصات مشتری"
                  />
                </label>
                <label>
                  وضعیت سفارش
                  <select
                    value={status}
                    onChange={(event) => {
                      setStatus(event.target.value as CustomerOrderStatus | '');
                      setPage(1);
                    }}
                  >
                    <option value="">همه</option>
                    {orderStatuses.map((value) => (
                      <option key={value} value={value}>
                        {customerOrderStatusLabels[value]}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  وضعیت پرداخت
                  <select
                    value={paymentStatus}
                    onChange={(event) => {
                      setPaymentStatus(event.target.value as CustomerPaymentStatus | '');
                      setPage(1);
                    }}
                  >
                    <option value="">همه</option>
                    {paymentStatuses.map((value) => (
                      <option key={value} value={value}>
                        {customerPaymentStatusLabel(value)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  از تاریخ
                  <input
                    type="datetime-local"
                    value={createdFrom}
                    onChange={(event) => {
                      setCreatedFrom(event.target.value);
                      setPage(1);
                    }}
                  />
                </label>
                <label>
                  تا تاریخ
                  <input
                    type="datetime-local"
                    value={createdTo}
                    onChange={(event) => {
                      setCreatedTo(event.target.value);
                      setPage(1);
                    }}
                  />
                </label>
                <label>
                  مرتب‌سازی بر اساس
                  <select
                    value={sortBy}
                    onChange={(event) => setSortBy(event.target.value as AdminOrderSortField)}
                  >
                    <option value="createdAt">تاریخ ثبت</option>
                    <option value="totalAmount">مبلغ خام ثبت‌شده</option>
                  </select>
                </label>
                <label>
                  جهت مرتب‌سازی
                  <select
                    value={sortOrder}
                    onChange={(event) => setSortOrder(event.target.value as 'asc' | 'desc')}
                  >
                    <option value="desc">نزولی</option>
                    <option value="asc">صعودی</option>
                  </select>
                </label>
                <button className="button button-primary" type="submit">
                  جست‌وجو
                </button>
              </form>
              {sortBy === 'totalAmount' && (
                <p className="admin-order-sort-note">
                  مرتب‌سازی مبلغ، مقدار صحیح ذخیره‌شده را مقایسه می‌کند؛ مقایسهٔ ارزهای متفاوت معادل
                  مقایسهٔ ارزش اقتصادی آن‌ها نیست.
                </p>
              )}

              {error && (
                <div className="booking-load-error">
                  <p className="form-error" role="alert">
                    {error}
                  </p>
                  <button
                    className="button button-secondary"
                    type="button"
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
                  <div className="admin-order-list">
                    {result.data.map((order) => (
                      <article className="admin-order-card" key={order.orderId}>
                        <header>
                          <div>
                            <span className="eyebrow">شمارهٔ سفارش</span>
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
                            <dt>مشتری</dt>
                            <dd>{order.customer.fullName}</dd>
                          </div>
                          <div>
                            <dt>مبلغ کل</dt>
                            <dd>{formatMoney(order.totalAmount, order.currencyCode)}</dd>
                          </div>
                          <div>
                            <dt>پرداخت</dt>
                            <dd>{customerPaymentStatusLabel(order.paymentStatus)}</dd>
                          </div>
                          <div>
                            <dt>پیشرفت رزرو</dt>
                            <dd>{adminBookingProgressLabel(order.bookingProgress)}</dd>
                          </div>
                        </dl>
                        <Link
                          className="button button-secondary"
                          href={`/admin/orders/${encodeURIComponent(order.orderId)}`}
                        >
                          بررسی سفارش
                        </Link>
                      </article>
                    ))}
                  </div>
                  {result.pagination.pageCount > 1 && (
                    <nav className="booking-pagination" aria-label="صفحه‌های سفارش‌ها">
                      <button
                        className="button button-secondary"
                        type="button"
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
                        className="button button-secondary"
                        type="button"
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
                  <p>سفارشی با این فیلترها پیدا نشد.</p>
                </div>
              )}
            </section>
          )}
        </ProtectedPage>
      </main>
    </>
  );
}
