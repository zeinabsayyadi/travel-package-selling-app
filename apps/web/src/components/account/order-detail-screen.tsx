'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AccountFrame } from '@/components/account/account-frame';
import { PaymentAction } from '@/components/account/payment-action';
import { RemoteImage } from '@/components/ui/remote-image';
import { customerBookingStatusLabel, type CustomerBookingStatus } from '@/lib/api/booking-client';
import { formatMoney } from '@/lib/format/money';
import {
  customerCancellationRequestLabel,
  customerOrderBookingProgressLabel,
  customerOrderStatusLabels,
  customerPaymentStatusLabel,
  getCustomerOrder,
  requestCustomerOrderCancellation,
  type CustomerOrderView,
} from '@/lib/api/order-client';

const productTypeLabels = {
  TRIP_PACKAGE: 'بستهٔ سفر',
  FLIGHT: 'پرواز',
  ACCOMMODATION: 'اقامت',
  ACTIVITY: 'تجربه',
} as const;

const paymentDates = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

function BookingStatus({ status }: { status: CustomerBookingStatus }) {
  return (
    <span className={`booking-status booking-status-${status}`}>
      {customerBookingStatusLabel(status)}
    </span>
  );
}

export function OrderDetailScreen({ orderReference }: { orderReference: string }) {
  const [order, setOrder] = useState<CustomerOrderView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancellationReason, setCancellationReason] = useState('');
  const [submittingCancellation, setSubmittingCancellation] = useState(false);

  const loadOrder = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setOrder(await getCustomerOrder(orderReference));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'جزئیات سفارش دریافت نشد.');
    } finally {
      setLoading(false);
    }
  }, [orderReference]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  const submitCancellation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const reason = cancellationReason.trim();
    if (!reason) return;

    setSubmittingCancellation(true);
    setError('');
    try {
      await requestCustomerOrderCancellation(orderReference, reason);
      setCancellationReason('');
      await loadOrder();
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'درخواست لغو ثبت نشد.');
    } finally {
      setSubmittingCancellation(false);
    }
  };

  return (
    <AccountFrame>
      <section className="account-panel order-detail" aria-labelledby="order-detail-title">
        <Link className="text-link" href="/account/orders">
          بازگشت به سفارش‌های من
        </Link>
        {error && (
          <div className="booking-load-error">
            <p className="form-error" role="alert">
              {error}
            </p>
            <button
              className="button button-secondary"
              type="button"
              onClick={() => void loadOrder()}
            >
              تلاش دوباره
            </button>
          </div>
        )}
        {loading ? (
          <p className="account-loading" role="status">
            در حال دریافت جزئیات سفارش…
          </p>
        ) : order ? (
          <>
            <header className="order-detail-heading">
              <div>
                <p className="eyebrow">جزئیات خرید</p>
                <h1 id="order-detail-title">
                  سفارش <bdi dir="ltr">{order.orderReference}</bdi>
                </h1>
                <time dateTime={order.createdAt}>
                  {paymentDates.format(new Date(order.createdAt))}
                </time>
              </div>
              <strong className="order-state">{customerOrderStatusLabels[order.status]}</strong>
            </header>

            <section className="order-progress-panel" aria-label="وضعیت‌های مستقل سفارش">
              <div>
                <span>وضعیت سفارش</span>
                <strong>{customerOrderStatusLabels[order.status]}</strong>
              </div>
              <div>
                <span>وضعیت پرداخت</span>
                <strong>{customerPaymentStatusLabel(order.paymentStatus)}</strong>
              </div>
              <div>
                <span>وضعیت کلی رزروها</span>
                <strong>{customerOrderBookingProgressLabel(order.bookingProgress)}</strong>
              </div>
            </section>
            {order.status === 'PENDING' && order.paymentStatus !== 'SUCCEEDED' && (
              <PaymentAction orderId={order.orderId} />
            )}

            <section className="order-cancellation-panel" aria-labelledby="cancellation-title">
              <h2 id="cancellation-title">درخواست لغو سفارش</h2>
              <p>
                ثبت یا تأیید درخواست، رزرو تأمین‌کننده را لغو نمی‌کند و بازپرداختی انجام نمی‌دهد.
              </p>
              {order.cancellationRequests.map((request) => (
                <article className="order-cancellation-request" key={request.id}>
                  <strong>{customerCancellationRequestLabel(request.status)}</strong>
                  <time dateTime={request.requestedAt}>
                    {paymentDates.format(new Date(request.requestedAt))}
                  </time>
                  <p>{request.reason}</p>
                </article>
              ))}
              {(order.status === 'PENDING' || order.status === 'CONFIRMED') &&
                !order.cancellationRequests.some(
                  ({ status }) => status === 'PENDING' || status === 'APPROVED',
                ) && (
                  <form className="order-cancellation-form" onSubmit={submitCancellation}>
                    <label htmlFor="cancellation-reason">دلیل درخواست</label>
                    <textarea
                      id="cancellation-reason"
                      value={cancellationReason}
                      maxLength={1000}
                      required
                      onChange={(event) => setCancellationReason(event.target.value)}
                    />
                    <button
                      className="button button-secondary"
                      type="submit"
                      disabled={submittingCancellation || !cancellationReason.trim()}
                    >
                      {submittingCancellation ? 'در حال ثبت…' : 'ثبت درخواست برای بررسی'}
                    </button>
                  </form>
                )}
            </section>

            <section className="order-detail-items" aria-labelledby="order-items-title">
              <h2 id="order-items-title">موارد سفارش</h2>
              {order.items.map((item) => {
                const snapshot = item.productSnapshot;
                const image = snapshot?.images[0];
                return (
                  <article className="order-detail-item" key={item.id}>
                    <div className="order-item-heading">
                      {image && (
                        <div className="order-item-image">
                          <RemoteImage src={image.imageUrl} alt={image.altText || item.title} />
                        </div>
                      )}
                      <div>
                        <span className="product-type-label">{productTypeLabels[item.type]}</span>
                        <h3>{item.title}</h3>
                        {snapshot?.destinations.length ? (
                          <p>{snapshot.destinations.map(({ name }) => name).join('، ')}</p>
                        ) : null}
                        {snapshot?.description && <p>{snapshot.description}</p>}
                      </div>
                    </div>
                    <dl className="order-item-prices">
                      <div>
                        <dt>تعداد مسافران</dt>
                        <dd>{new Intl.NumberFormat('fa-IR').format(item.quantity)}</dd>
                      </div>
                      <div>
                        <dt>قیمت هر نفر</dt>
                        <dd>{formatMoney(item.unitPriceAmount, item.currencyCode)}</dd>
                      </div>
                      <div>
                        <dt>جمع این مورد</dt>
                        <dd>{formatMoney(item.lineTotalAmount, item.currencyCode)}</dd>
                      </div>
                    </dl>

                    {snapshot?.tripPackage && (
                      <div className="order-snapshot-details">
                        <p>
                          مدت سفر:{' '}
                          {new Intl.NumberFormat('fa-IR').format(snapshot.tripPackage.durationDays)}{' '}
                          روز
                        </p>
                        {snapshot.tripPackage.includedServices.length > 0 && (
                          <p>شامل: {snapshot.tripPackage.includedServices.join('، ')}</p>
                        )}
                        {snapshot.tripPackage.itinerary.map((day) => (
                          <p key={day.dayNumber}>
                            روز {new Intl.NumberFormat('fa-IR').format(day.dayNumber)}: {day.title}
                            {day.description ? ` — ${day.description}` : ''}
                          </p>
                        ))}
                        {snapshot.tripPackage.components.map((component) => (
                          <p key={`${component.position}-${component.title}`}>
                            {component.title}
                            {component.isIncluded ? ' (در بسته)' : ''}
                          </p>
                        ))}
                      </div>
                    )}
                    {snapshot?.flight && (
                      <div className="order-snapshot-details">
                        <p>
                          پرواز {snapshot.flight.originCode} به {snapshot.flight.destinationCode}
                        </p>
                        {snapshot.flight.airline && <p>{snapshot.flight.airline}</p>}
                        {snapshot.flight.departureAt && (
                          <p>
                            زمان حرکت: {paymentDates.format(new Date(snapshot.flight.departureAt))}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="order-item-bookings">
                      <h4>پیشرفت رزرو این مورد</h4>
                      {item.bookings.length ? (
                        item.bookings.map((booking) => (
                          <div className="order-item-booking" key={booking.id}>
                            <p>
                              بخش رزرو {new Intl.NumberFormat('fa-IR').format(booking.groupNumber)}
                              {' · '}
                              {new Intl.NumberFormat('fa-IR').format(booking.participantCount)} نفر
                            </p>
                            {booking.serviceLabels.length > 0 && (
                              <p>خدمات: {booking.serviceLabels.join('، ')}</p>
                            )}
                            <BookingStatus status={booking.status} />
                          </div>
                        ))
                      ) : (
                        <p>برای این مورد رزروی ثبت نشده است.</p>
                      )}
                    </div>
                  </article>
                );
              })}
            </section>

            <section className="order-payment-history" aria-labelledby="order-payments-title">
              <h2 id="order-payments-title">وضعیت پرداخت</h2>
              {order.payments.length ? (
                <ul>
                  {order.payments.map((payment) => (
                    <li key={payment.id}>
                      <span>
                        {customerPaymentStatusLabel(payment.status)}
                        {' · '}
                        {paymentDates.format(new Date(payment.createdAt))}
                      </span>
                      <bdi dir="auto">{formatMoney(payment.amount, payment.currencyCode)}</bdi>
                    </li>
                  ))}
                </ul>
              ) : (
                <p>برای این سفارش پرداختی ثبت نشده است.</p>
              )}
            </section>

            <p className="order-grand-total">
              مبلغ کل سفارش
              <strong>{formatMoney(order.totalAmount, order.currencyCode)}</strong>
            </p>
          </>
        ) : (
          <div className="feedback-card">
            <h1 id="order-detail-title">سفارش پیدا نشد</h1>
            <p>این سفارش وجود ندارد یا به حساب شما تعلق ندارد.</p>
          </div>
        )}
      </section>
    </AccountFrame>
  );
}
