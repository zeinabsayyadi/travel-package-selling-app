'use client';

import { useCallback, useEffect, useState } from 'react';
import { AccountFrame } from '@/components/account/account-frame';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import {
  customerBookingStatusLabel,
  getCustomerBookings,
  type CustomerBookingView,
} from '@/lib/api/booking-client';
import type { CustomerBookingListView } from '@/lib/api/booking-client';

export default function CustomerBookingsPage() {
  const [result, setResult] = useState<CustomerBookingListView | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadBookings = useCallback(async () => {
    setError('');
    try {
      setResult(await getCustomerBookings(page));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'وضعیت رزروها دریافت نشد.');
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  return (
    <>
      <SiteHeader />
      <main className="page-main container account-main">
        <AccountFrame>
          <section className="account-panel" aria-labelledby="bookings-title">
            <p className="eyebrow">پیگیری سفر</p>
            <h1 id="bookings-title">وضعیت رزروها</h1>
            <p>وضعیت هماهنگی هر خدمت را جداگانه ببینید؛ تأیید سفارش به‌معنای تأیید رزرو نیست.</p>
            {error && (
              <div className="booking-load-error">
                <p className="form-error" role="alert">
                  {error}
                </p>
                <button
                  className="button button-secondary"
                  type="button"
                  onClick={() => void loadBookings()}
                >
                  تلاش دوباره
                </button>
              </div>
            )}
            {loading ? (
              <p className="account-loading" role="status">
                در حال دریافت وضعیت رزروها…
              </p>
            ) : result?.data.length ? (
              <div className="booking-customer-list">
                {result.data.map((booking: CustomerBookingView) => (
                  <article className="booking-customer-card" key={booking.id}>
                    <div>
                      <h2>{booking.productTitle}</h2>
                      {booking.serviceLabel && <p>خدمت: {booking.serviceLabel}</p>}
                      {booking.orderReference && (
                        <p>
                          شمارهٔ سفارش: <bdi dir="ltr">{booking.orderReference}</bdi>
                        </p>
                      )}
                      <p>{new Intl.NumberFormat('fa-IR').format(booking.participantCount)} مسافر</p>
                    </div>
                    <strong className={`booking-status booking-status-${booking.status}`}>
                      {customerBookingStatusLabel(booking.status)}
                    </strong>
                  </article>
                ))}
                {result.pagination.pageCount > 1 && (
                  <nav className="booking-pagination" aria-label="صفحه‌های رزروها">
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
              </div>
            ) : (
              <div className="feedback-card">
                <p>هنوز رزروی برای پیگیری ثبت نشده است.</p>
              </div>
            )}
          </section>
        </AccountFrame>
      </main>
      <SiteFooter />
    </>
  );
}
