'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ProtectedPage } from '@/components/account/protected-page';
import { useCustomer } from '@/components/auth/customer-provider';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import {
  addAdminBookingNote,
  adminBookingStatusLabel,
  assignAdminBookingSupplier,
  getAdminBookings,
  transitionAdminBooking,
  type AdminBookingStatus,
  type AdminBookingView,
} from '@/lib/api/booking-client';

const statuses: AdminBookingStatus[] = [
  'PENDING',
  'SUPPLIER_CONTACTED',
  'CONFIRMED',
  'REJECTED',
  'CANCELLED',
  'FAILED',
  'COMPLETED',
];

const dateFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

function actionsFor(
  status: AdminBookingStatus,
): Array<{ status: AdminBookingStatus; label: string }> {
  if (status === 'PENDING') {
    return [
      { status: 'SUPPLIER_CONTACTED', label: 'ثبت تماس با تأمین‌کننده' },
      { status: 'REJECTED', label: 'ثبت رد رزرو' },
      { status: 'CANCELLED', label: 'لغو رزرو' },
      { status: 'FAILED', label: 'ثبت ناموفق' },
    ];
  }
  if (status === 'SUPPLIER_CONTACTED') {
    return [
      { status: 'CONFIRMED', label: 'ثبت تأیید تأمین‌کننده' },
      { status: 'REJECTED', label: 'ثبت رد رزرو' },
      { status: 'CANCELLED', label: 'لغو رزرو' },
      { status: 'FAILED', label: 'ثبت ناموفق' },
    ];
  }
  if (status === 'CONFIRMED') return [{ status: 'CANCELLED', label: 'لغو رزرو' }];
  if (status === 'FAILED') return [{ status: 'PENDING', label: 'بازگردانی به صف بررسی' }];
  return [];
}

function auditEventLabel(event: AdminBookingView['events'][number]): string {
  if (event.type === 'STATUS_CHANGED' && event.previousStatus && event.newStatus) {
    return `${adminBookingStatusLabel(event.previousStatus)} ← ${adminBookingStatusLabel(event.newStatus)}`;
  }
  if (event.type === 'NOTE_ADDED') return 'یادداشت هماهنگی';
  if (event.type === 'SUPPLIER_REFERENCE_UPDATED') return 'به‌روزرسانی شمارهٔ پیگیری';
  if (event.type === 'SUPPLIER_ASSIGNED') return 'تخصیص تأمین‌کننده';
  return event.type;
}

export default function AdminBookingsPage() {
  const { user } = useCustomer();
  const [bookings, setBookings] = useState<AdminBookingView[]>([]);
  const [suppliers, setSuppliers] = useState<Array<{ id: string; displayName: string }>>([]);
  const [filter, setFilter] = useState<AdminBookingStatus | ''>('');
  const [page, setPage] = useState(1);
  const [pageCount, setPageCount] = useState(1);
  const [supplierChoices, setSupplierChoices] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [supplierReferences, setSupplierReferences] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const loadBookings = useCallback(async () => {
    setError('');
    try {
      const result = await getAdminBookings({ ...(filter ? { status: filter } : {}), page });
      setBookings(result.data);
      setSuppliers(result.availableSuppliers);
      setPageCount(result.pagination.pageCount);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'رزروها دریافت نشدند.');
    } finally {
      setLoading(false);
    }
  }, [filter, page]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const applyAction = async (id: string, operation: () => Promise<unknown>) => {
    setPendingId(id);
    setError('');
    try {
      await operation();
      await loadBookings();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'عملیات انجام نشد.');
    } finally {
      setPendingId(null);
    }
  };

  const isAdministrator = user?.roles.includes('ADMIN') ?? false;

  return (
    <>
      <SiteHeader />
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
            <section
              className="account-panel admin-bookings"
              aria-labelledby="admin-bookings-title"
            >
              <p className="eyebrow">هماهنگی دستی</p>
              <h1 id="admin-bookings-title">مدیریت رزروها</h1>
              <p>
                ثبت تماس یا تأیید فقط وضعیت رزرو را تغییر می‌دهد؛ وضعیت سفارش و پرداخت جداگانه باقی
                می‌ماند.
              </p>
              <label className="booking-filter">
                فیلتر وضعیت
                <select
                  value={filter}
                  onChange={(event) => {
                    setFilter(event.target.value as AdminBookingStatus | '');
                    setPage(1);
                  }}
                >
                  <option value="">همهٔ رزروها</option>
                  {statuses.map((status) => (
                    <option key={status} value={status}>
                      {adminBookingStatusLabel(status)}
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
                  در حال دریافت رزروها…
                </p>
              ) : bookings.length ? (
                <div className="booking-admin-list">
                  {bookings.map((booking) => (
                    <article className="booking-admin-card" key={booking.id}>
                      <header>
                        <div>
                          <h2>{booking.product?.title ?? 'رزرو قدیمی'}</h2>
                          <p>
                            سفارش: <bdi dir="ltr">{booking.order?.id.toUpperCase() ?? '—'}</bdi>
                          </p>
                        </div>
                        <strong className={`booking-status booking-status-${booking.status}`}>
                          {adminBookingStatusLabel(booking.status)}
                        </strong>
                      </header>
                      <div className="booking-admin-facts">
                        <p>مشتری: {booking.customer?.fullName ?? '—'}</p>
                        <p>
                          تعداد مسافران:{' '}
                          {new Intl.NumberFormat('fa-IR').format(booking.participantCount)}
                        </p>
                        <p>وضعیت سفارش: {booking.order?.status ?? '—'}</p>
                        <p>
                          پرداخت:{' '}
                          {booking.order?.payments.length
                            ? booking.order.payments.map(({ status }) => status).join('، ')
                            : 'پرداختی ثبت نشده'}
                        </p>
                        <p>تأمین‌کننده: {booking.supplier?.displayName ?? 'تعیین نشده'}</p>
                        {booking.supplier?.contactName && (
                          <p>مسئول تماس: {booking.supplier.contactName}</p>
                        )}
                        {booking.supplier?.contactPhone && (
                          <p>
                            تلفن: <bdi dir="ltr">{booking.supplier.contactPhone}</bdi>
                          </p>
                        )}
                        {booking.supplier?.contactEmail && (
                          <p>
                            ایمیل: <bdi dir="ltr">{booking.supplier.contactEmail}</bdi>
                          </p>
                        )}
                        {booking.supplierReference && (
                          <p>
                            شمارهٔ پیگیری تأمین‌کننده:{' '}
                            <bdi dir="ltr">{booking.supplierReference}</bdi>
                          </p>
                        )}
                      </div>

                      {!booking.supplier &&
                        booking.status === 'PENDING' &&
                        suppliers.length > 0 && (
                          <div className="booking-assignment">
                            <label>
                              تخصیص تأمین‌کننده
                              <select
                                value={supplierChoices[booking.id] ?? ''}
                                onChange={(event) =>
                                  setSupplierChoices((current) => ({
                                    ...current,
                                    [booking.id]: event.target.value,
                                  }))
                                }
                              >
                                <option value="">انتخاب تأمین‌کننده</option>
                                {suppliers.map((supplier) => (
                                  <option key={supplier.id} value={supplier.id}>
                                    {supplier.displayName}
                                  </option>
                                ))}
                              </select>
                            </label>
                            <button
                              className="button button-secondary"
                              type="button"
                              disabled={!supplierChoices[booking.id] || pendingId === booking.id}
                              onClick={() =>
                                void applyAction(booking.id, () =>
                                  assignAdminBookingSupplier(
                                    booking.id,
                                    supplierChoices[booking.id]!,
                                  ),
                                )
                              }
                            >
                              تخصیص
                            </button>
                          </div>
                        )}

                      <div className="booking-actions">
                        {actionsFor(booking.status).map((action) => (
                          <button
                            className="button button-secondary"
                            key={action.status}
                            type="button"
                            disabled={
                              pendingId === booking.id ||
                              (action.status === 'SUPPLIER_CONTACTED' && !booking.supplier)
                            }
                            onClick={() =>
                              void applyAction(booking.id, () =>
                                transitionAdminBooking(booking.id, action.status),
                              )
                            }
                          >
                            {action.label}
                          </button>
                        ))}
                      </div>

                      <form
                        className="booking-note-form"
                        onSubmit={(event) => {
                          event.preventDefault();
                          const note = notes[booking.id]?.trim();
                          if (!note) return;
                          void applyAction(booking.id, async () => {
                            await addAdminBookingNote(
                              booking.id,
                              note,
                              supplierReferences[booking.id]?.trim() || undefined,
                            );
                            setNotes((current) => ({ ...current, [booking.id]: '' }));
                            setSupplierReferences((current) => ({
                              ...current,
                              [booking.id]: '',
                            }));
                          });
                        }}
                      >
                        <label>
                          یادداشت داخلی
                          <textarea
                            value={notes[booking.id] ?? ''}
                            maxLength={2000}
                            onChange={(event) =>
                              setNotes((current) => ({
                                ...current,
                                [booking.id]: event.target.value,
                              }))
                            }
                          />
                        </label>
                        <label>
                          شمارهٔ پیگیری تأمین‌کننده (در صورت وجود)
                          <input
                            value={supplierReferences[booking.id] ?? ''}
                            maxLength={200}
                            onChange={(event) =>
                              setSupplierReferences((current) => ({
                                ...current,
                                [booking.id]: event.target.value,
                              }))
                            }
                          />
                        </label>
                        <button
                          className="button button-secondary"
                          type="submit"
                          disabled={pendingId === booking.id || !notes[booking.id]?.trim()}
                        >
                          ثبت یادداشت
                        </button>
                      </form>

                      <details className="booking-audit">
                        <summary>یادداشت‌ها و سوابق تغییر وضعیت</summary>
                        {booking.events.length ? (
                          <ol>
                            {booking.events.map((event) => (
                              <li key={event.id}>
                                <p>
                                  {auditEventLabel(event)}
                                  {' · '}
                                  {event.actor?.fullName ?? 'سامانه'}
                                  {' · '}
                                  {dateFormatter.format(new Date(event.createdAt))}
                                </p>
                                {event.note && <p>{event.note}</p>}
                                {event.supplierReference && (
                                  <p>شمارهٔ تأمین‌کننده: {event.supplierReference}</p>
                                )}
                              </li>
                            ))}
                          </ol>
                        ) : (
                          <p>هنوز سابقه‌ای ثبت نشده است.</p>
                        )}
                      </details>
                    </article>
                  ))}
                  {pageCount > 1 && (
                    <nav className="booking-pagination" aria-label="صفحه‌های فهرست رزروها">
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
                        {new Intl.NumberFormat('fa-IR').format(pageCount)}
                      </span>
                      <button
                        type="button"
                        className="button button-secondary"
                        disabled={page >= pageCount}
                        onClick={() => setPage((current) => current + 1)}
                      >
                        بعدی
                      </button>
                    </nav>
                  )}
                </div>
              ) : (
                <div className="feedback-card">
                  <p>رزروی با این وضعیت پیدا نشد.</p>
                </div>
              )}
            </section>
          )}
        </ProtectedPage>
      </main>
      <SiteFooter />
    </>
  );
}
