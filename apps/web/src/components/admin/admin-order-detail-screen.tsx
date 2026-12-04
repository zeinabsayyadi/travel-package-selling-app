'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useCustomer } from '@/components/auth/customer-provider';
import { adminBookingStatusLabel } from '@/lib/api/booking-client';
import {
  addAdminOrderNote,
  changeAdminOrderStatus,
  getAdminOrder,
  getAdminOrderNotes,
  type AdminOrderNoteView,
  type AdminOrderView,
} from '@/lib/api/admin-order-client';
import {
  customerCancellationRequestLabel,
  customerOrderStatusLabels,
  customerPaymentStatusLabel,
  type CustomerOrderStatus,
} from '@/lib/api/order-client';
import { formatMoney } from '@/lib/format/money';

const dateFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

const nextOrderStatuses: Record<
  CustomerOrderStatus,
  Array<{ status: CustomerOrderStatus; label: string }>
> = {
  PENDING: [{ status: 'CONFIRMED', label: 'تأیید سفارش' }],
  CONFIRMED: [{ status: 'COMPLETED', label: 'ثبت تکمیل سفارش' }],
  CANCELLED: [],
  COMPLETED: [],
};

function eventLabel(type: AdminOrderView['events'][number]['type']): string {
  if (type === 'STATUS_CHANGED') return 'تغییر وضعیت سفارش';
  if (type === 'CANCELLATION_REQUESTED') return 'ثبت درخواست لغو مشتری';
  return 'تصمیم دربارهٔ درخواست لغو';
}

export function AdminOrderDetailScreen({ orderId }: { orderId: string }) {
  const { user } = useCustomer();
  const [order, setOrder] = useState<AdminOrderView | null>(null);
  const [notes, setNotes] = useState<AdminOrderNoteView[]>([]);
  const [note, setNote] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notesError, setNotesError] = useState('');

  const loadOrder = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const currentOrder = await getAdminOrder(orderId);
      setOrder(currentOrder);
      setNotesError('');
      try {
        setNotes(await getAdminOrderNotes(orderId));
      } catch (loadNotesError) {
        setNotes([]);
        setNotesError(
          loadNotesError instanceof Error
            ? loadNotesError.message
            : 'دسترسی خواندن یادداشت‌های داخلی وجود ندارد.',
        );
      }
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'جزئیات سفارش دریافت نشد.');
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    void loadOrder();
  }, [loadOrder]);

  const mutate = async (operation: () => Promise<unknown>) => {
    setSaving(true);
    setError('');
    try {
      await operation();
      await loadOrder();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'عملیات انجام نشد.');
    } finally {
      setSaving(false);
    }
  };

  const submitNote = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = note.trim();
    if (!trimmed) return;
    await mutate(async () => {
      await addAdminOrderNote(orderId, trimmed);
      setNote('');
    });
  };

  const allBookingsConfirmed = Boolean(
    order?.items.length &&
    order.items.every((item) => {
      const itemBookings = order.bookings.filter((booking) => booking.item?.id === item.id);
      return (
        itemBookings.length > 0 &&
        itemBookings.every(({ status }) => status === 'CONFIRMED' || status === 'COMPLETED')
      );
    }),
  );
  const hasApprovedCancellation = Boolean(
    order?.cancellationRequests.some(({ status }) => status === 'APPROVED'),
  );
  const statusActions = order
    ? [
        ...nextOrderStatuses[order.status].filter(
          ({ status }) => status !== 'COMPLETED' || allBookingsConfirmed,
        ),
        ...(hasApprovedCancellation && (order.status === 'PENDING' || order.status === 'CONFIRMED')
          ? [{ status: 'CANCELLED' as const, label: 'ثبت لغو سفارش' }]
          : []),
      ]
    : [];

  return (
    <section className="account-panel admin-order-detail" aria-labelledby="admin-order-title">
      <nav className="admin-order-breadcrumbs" aria-label="مسیر مدیریت سفارش">
        <Link href="/admin/orders">فهرست سفارش‌ها</Link>
        {user?.permissions.includes('orders.cancellations.read') && (
          <Link href="/admin/orders/cancellations">درخواست‌های لغو</Link>
        )}
        {user?.permissions.includes('bookings.read') && (
          <Link href="/admin/bookings">مدیریت رزروها</Link>
        )}
      </nav>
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
          <header className="admin-order-detail-heading">
            <div>
              <p className="eyebrow">بررسی مدیریتی</p>
              <h1 id="admin-order-title">
                سفارش <bdi dir="ltr">{order.orderReference}</bdi>
              </h1>
              <time dateTime={order.createdAt}>
                {dateFormatter.format(new Date(order.createdAt))}
              </time>
            </div>
            <strong className="order-state">{customerOrderStatusLabels[order.status]}</strong>
          </header>

          <section className="order-progress-panel" aria-label="وضعیت‌های مستقل">
            <div>
              <span>وضعیت سفارش</span>
              <strong>{customerOrderStatusLabels[order.status]}</strong>
            </div>
            <div>
              <span>وضعیت پرداخت</span>
              <strong>{customerPaymentStatusLabel(order.paymentStatus)}</strong>
            </div>
            <div>
              <span>جمع سفارش</span>
              <strong>{formatMoney(order.totalAmount, order.currencyCode)}</strong>
            </div>
          </section>

          <section className="admin-order-customer">
            <h2>اطلاعات مشتری</h2>
            <dl>
              <div>
                <dt>نام</dt>
                <dd>{order.customer.fullName}</dd>
              </div>
              <div>
                <dt>شناسهٔ حساب</dt>
                <dd>
                  <bdi dir="ltr">{order.customer.id}</bdi>
                </dd>
              </div>
              <div>
                <dt>ایمیل</dt>
                <dd>{order.customer.email || 'ثبت نشده'}</dd>
              </div>
              <div>
                <dt>تلفن</dt>
                <dd>
                  {order.customer.phone ? <bdi dir="ltr">{order.customer.phone}</bdi> : 'ثبت نشده'}
                </dd>
              </div>
              <div>
                <dt>عضویت از</dt>
                <dd>{dateFormatter.format(new Date(order.customer.createdAt))}</dd>
              </div>
            </dl>
          </section>

          <section className="admin-order-items">
            <h2>موارد خریداری‌شده</h2>
            {order.items.map((item) => {
              const snapshot = item.productSnapshot;
              return (
                <article className="admin-order-item" key={item.id}>
                  <header>
                    <div>
                      <span className="product-type-label">{item.type}</span>
                      <h3>{item.title}</h3>
                    </div>
                    <strong>{new Intl.NumberFormat('fa-IR').format(item.quantity)} نفر</strong>
                  </header>
                  <dl>
                    <div>
                      <dt>قیمت واحد</dt>
                      <dd>{formatMoney(item.unitPriceAmount, item.currencyCode)}</dd>
                    </div>
                    <div>
                      <dt>جمع ردیف</dt>
                      <dd>{formatMoney(item.lineTotalAmount, item.currencyCode)}</dd>
                    </div>
                  </dl>
                  {snapshot?.description && <p>{snapshot.description}</p>}
                  {snapshot?.tripPackage && (
                    <div className="admin-order-snapshot">
                      <p>
                        مدت سفر:{' '}
                        {new Intl.NumberFormat('fa-IR').format(snapshot.tripPackage.durationDays)}{' '}
                        روز
                      </p>
                      {snapshot.tripPackage.includedServices.map((service) => (
                        <p key={service}>خدمات شامل: {service}</p>
                      ))}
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
                    <p className="admin-order-snapshot">
                      پرواز {snapshot.flight.originCode} به {snapshot.flight.destinationCode}
                      {snapshot.flight.departureAt
                        ? ` · ${dateFormatter.format(new Date(snapshot.flight.departureAt))}`
                        : ''}
                    </p>
                  )}
                </article>
              );
            })}
          </section>

          <section className="admin-order-payments">
            <h2>پرداخت‌ها</h2>
            {order.payments.length ? (
              <ul>
                {order.payments.map((payment) => (
                  <li key={payment.id}>
                    <span>
                      {customerPaymentStatusLabel(payment.status)}
                      {' · '}
                      {dateFormatter.format(new Date(payment.createdAt))}
                    </span>
                    <bdi dir="auto">{formatMoney(payment.amount, payment.currencyCode)}</bdi>
                  </li>
                ))}
              </ul>
            ) : (
              <p>برای این سفارش پرداختی ثبت نشده است.</p>
            )}
            <p>وضعیت پرداخت فقط با رکورد پرداخت معتبر تغییر می‌کند.</p>
          </section>

          <section className="admin-order-bookings">
            <header>
              <h2>رزروها و هماهنگی تأمین‌کننده</h2>
              {user?.permissions.includes('bookings.read') && (
                <Link className="text-link" href="/admin/bookings">
                  رفتن به مدیریت رزروها
                </Link>
              )}
            </header>
            {order.bookings.length ? (
              order.bookings.map((booking) => (
                <article className="admin-order-booking" key={booking.id}>
                  <header>
                    <div>
                      <h3>{booking.item?.title ?? 'رزرو قدیمی'}</h3>
                      <p>
                        تأمین‌کننده: {booking.supplier?.displayName ?? 'تعیین نشده'}
                        {' · '}
                        {new Intl.NumberFormat('fa-IR').format(booking.participantCount)} نفر
                      </p>
                    </div>
                    <strong className={`booking-status booking-status-${booking.status}`}>
                      {adminBookingStatusLabel(booking.status)}
                    </strong>
                  </header>
                  {booking.events.length > 0 && (
                    <ol className="admin-order-booking-events">
                      {booking.events.map((event) => (
                        <li key={event.id}>
                          {event.previousStatus
                            ? adminBookingStatusLabel(event.previousStatus)
                            : '—'}
                          {' ← '}
                          {event.newStatus ? adminBookingStatusLabel(event.newStatus) : '—'}
                          {' · '}
                          {event.actor?.fullName ?? 'سامانه'}
                          {' · '}
                          {dateFormatter.format(new Date(event.createdAt))}
                        </li>
                      ))}
                    </ol>
                  )}
                </article>
              ))
            ) : (
              <p>برای این سفارش رزروی ثبت نشده است.</p>
            )}
          </section>

          <section className="admin-order-cancellations">
            <header>
              <h2>درخواست‌های لغو</h2>
              {user?.permissions.includes('orders.cancellations.read') && (
                <Link className="text-link" href="/admin/orders/cancellations">
                  بررسی درخواست‌ها
                </Link>
              )}
            </header>
            {order.cancellationRequests.length ? (
              order.cancellationRequests.map((request) => (
                <p key={request.id}>
                  {customerCancellationRequestLabel(request.status)}
                  {' · '}
                  {dateFormatter.format(new Date(request.requestedAt))}
                </p>
              ))
            ) : (
              <p>درخواستی ثبت نشده است.</p>
            )}
            <small>
              تصمیم لغو، رزرو تأمین‌کننده یا وضعیت پرداخت را به‌طور خودکار تغییر نمی‌دهد.
            </small>
          </section>

          <section className="admin-order-actions">
            <h2>اقدامات مجاز سفارش</h2>
            {statusActions.map((action) => (
              <button
                className="button button-secondary"
                key={action.status}
                type="button"
                disabled={saving}
                onClick={() =>
                  void mutate(() =>
                    changeAdminOrderStatus(order.orderId, action.status, statusNote),
                  )
                }
              >
                {action.label}
              </button>
            ))}
            {order.status === 'CONFIRMED' && !allBookingsConfirmed && (
              <p>تکمیل سفارش تا تأیید رزروهای همهٔ موارد مجاز نیست.</p>
            )}
            {(order.status === 'PENDING' || order.status === 'CONFIRMED') &&
              !hasApprovedCancellation && (
                <p>برای ثبت وضعیت لغوشده، ابتدا یک درخواست لغو باید تأیید شود.</p>
              )}
            {statusActions.length > 0 && (
              <label>
                توضیح تغییر وضعیت (اختیاری)
                <textarea
                  maxLength={2000}
                  value={statusNote}
                  onChange={(event) => setStatusNote(event.target.value)}
                />
              </label>
            )}
          </section>

          <section className="admin-order-notes">
            <h2>یادداشت‌های داخلی</h2>
            {notesError && (
              <p className="form-error" role="alert">
                {notesError}
              </p>
            )}
            {notes.map((entry) => (
              <article key={entry.id}>
                <p>{entry.note}</p>
                <small>
                  {entry.actor?.fullName ?? 'حساب حذف‌شده'}
                  {' · '}
                  {dateFormatter.format(new Date(entry.createdAt))}
                </small>
              </article>
            ))}
            {!notesError && notes.length === 0 && <p>یادداشت داخلی ثبت نشده است.</p>}
            <form onSubmit={submitNote}>
              <label htmlFor="admin-order-note">افزودن یادداشت خصوصی</label>
              <textarea
                id="admin-order-note"
                value={note}
                maxLength={2000}
                onChange={(event) => setNote(event.target.value)}
              />
              <button
                className="button button-secondary"
                type="submit"
                disabled={saving || !note.trim()}
              >
                ثبت یادداشت
              </button>
            </form>
          </section>

          <section className="admin-order-history">
            <h2>سوابق عملیاتی سفارش</h2>
            {order.events.length ? (
              <ol>
                {order.events.map((event) => (
                  <li key={event.id}>
                    {eventLabel(event.type)}
                    {event.previousStatus && event.newStatus
                      ? ` · ${customerOrderStatusLabels[event.previousStatus]} ← ${customerOrderStatusLabels[event.newStatus]}`
                      : ''}
                    {' · '}
                    {event.actor?.fullName ?? 'سامانه'}
                    {' · '}
                    {dateFormatter.format(new Date(event.createdAt))}
                  </li>
                ))}
              </ol>
            ) : (
              <p>هنوز رویدادی ثبت نشده است.</p>
            )}
          </section>
        </>
      ) : (
        <div className="feedback-card">
          <h1 id="admin-order-title">سفارش پیدا نشد</h1>
          <Link className="button button-secondary" href="/admin/orders">
            بازگشت به فهرست
          </Link>
        </div>
      )}
    </section>
  );
}
