'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { ProtectedPage } from '@/components/account/protected-page';
import { useCustomer } from '@/components/auth/customer-provider';
import {
  decideAdminCancellationRequest,
  getAdminCancellationRequests,
  type AdminCancellationRequestListView,
} from '@/lib/api/admin-order-client';
import {
  customerCancellationRequestLabel,
  customerOrderStatusLabels,
  type CustomerCancellationRequestStatus,
} from '@/lib/api/order-client';
import { formatMoney } from '@/lib/format/money';

const requestStatuses: CustomerCancellationRequestStatus[] = ['PENDING', 'APPROVED', 'REJECTED'];
const dateFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

export default function AdminCancellationRequestsPage() {
  const { user } = useCustomer();
  const [result, setResult] = useState<AdminCancellationRequestListView | null>(null);
  const [status, setStatus] = useState<CustomerCancellationRequestStatus>('PENDING');
  const [search, setSearch] = useState('');
  const [draftSearch, setDraftSearch] = useState('');
  const [decisionReasons, setDecisionReasons] = useState<Record<string, string>>({});
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState('');

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setResult(await getAdminCancellationRequests({ page, search, status }));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'درخواست‌های لغو دریافت نشدند.');
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const decide = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    const decisionReason = decisionReasons[id]?.trim();
    if (!decisionReason) return;
    setPendingId(id);
    setError('');
    try {
      await decideAdminCancellationRequest(id, decision, decisionReason);
      setDecisionReasons((current) => ({ ...current, [id]: '' }));
      await loadRequests();
    } catch (decisionError) {
      setError(decisionError instanceof Error ? decisionError.message : 'تصمیم درخواست ثبت نشد.');
    } finally {
      setPendingId(null);
    }
  };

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
            <section className="account-panel admin-cancellations">
              <nav className="admin-order-breadcrumbs" aria-label="مسیر مدیریت سفارش">
                {user?.permissions.includes('orders.read') && (
                  <Link href="/admin/orders">فهرست سفارش‌ها</Link>
                )}
                {user?.permissions.includes('bookings.read') && (
                  <Link href="/admin/bookings">مدیریت رزروها</Link>
                )}
              </nav>
              <p className="eyebrow">درخواست‌های مشتریان</p>
              <h1>بررسی درخواست‌های لغو</h1>
              <p>
                تصمیم دربارهٔ درخواست، سفارش یا رزرو تأمین‌کننده را تغییر نمی‌دهد و هیچ بازپرداختی
                انجام نمی‌دهد.
              </p>

              <form
                className="admin-cancellation-filters"
                onSubmit={(event) => {
                  event.preventDefault();
                  setSearch(draftSearch.trim());
                  setPage(1);
                }}
              >
                <label>
                  وضعیت درخواست
                  <select
                    value={status}
                    onChange={(event) => {
                      setStatus(event.target.value as CustomerCancellationRequestStatus);
                      setPage(1);
                    }}
                  >
                    {requestStatuses.map((value) => (
                      <option key={value} value={value}>
                        {customerCancellationRequestLabel(value)}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  جست‌وجو با سفارش یا مشخصات مشتری
                  <input
                    value={draftSearch}
                    maxLength={120}
                    onChange={(event) => setDraftSearch(event.target.value)}
                  />
                </label>
                <button className="button button-primary" type="submit">
                  جست‌وجو
                </button>
              </form>

              {error && (
                <div className="booking-load-error">
                  <p className="form-error" role="alert">
                    {error}
                  </p>
                  <button
                    className="button button-secondary"
                    type="button"
                    onClick={() => void loadRequests()}
                  >
                    تلاش دوباره
                  </button>
                </div>
              )}

              {loading ? (
                <p className="account-loading" role="status">
                  در حال دریافت درخواست‌ها…
                </p>
              ) : result?.data.length ? (
                <>
                  <div className="admin-cancellation-list">
                    {result.data.map((request) => (
                      <article className="admin-cancellation-card" key={request.id}>
                        <header>
                          <div>
                            <h2>{request.requester.fullName}</h2>
                            <p>
                              سفارش <bdi dir="ltr">{request.order.orderReference}</bdi>
                            </p>
                          </div>
                          <strong className="order-state">
                            {customerCancellationRequestLabel(request.status)}
                          </strong>
                        </header>
                        <dl>
                          <div>
                            <dt>تماس مشتری</dt>
                            <dd>
                              {request.requester.email || '—'}
                              {request.requester.phone ? (
                                <>
                                  {' · '}
                                  <bdi dir="ltr">{request.requester.phone}</bdi>
                                </>
                              ) : null}
                            </dd>
                          </div>
                          <div>
                            <dt>وضعیت سفارش</dt>
                            <dd>{customerOrderStatusLabels[request.order.status]}</dd>
                          </div>
                          <div>
                            <dt>مبلغ کل</dt>
                            <dd>
                              {formatMoney(request.order.totalAmount, request.order.currencyCode)}
                            </dd>
                          </div>
                          <div>
                            <dt>زمان درخواست</dt>
                            <dd>{dateFormatter.format(new Date(request.requestedAt))}</dd>
                          </div>
                        </dl>
                        <div className="admin-cancellation-reason">
                          <h3>دلیل مشتری</h3>
                          <p>{request.reason}</p>
                        </div>
                        {request.decisionReason && (
                          <div className="admin-cancellation-reason">
                            <h3>دلیل تصمیم</h3>
                            <p>{request.decisionReason}</p>
                            {request.decidedBy && (
                              <small>
                                {request.decidedBy.fullName}
                                {request.decidedAt
                                  ? ` · ${dateFormatter.format(new Date(request.decidedAt))}`
                                  : ''}
                              </small>
                            )}
                          </div>
                        )}
                        {request.status === 'PENDING' ? (
                          <div className="admin-cancellation-decision">
                            <label>
                              دلیل تصمیم (الزامی)
                              <textarea
                                maxLength={2000}
                                value={decisionReasons[request.id] ?? ''}
                                onChange={(event) =>
                                  setDecisionReasons((current) => ({
                                    ...current,
                                    [request.id]: event.target.value,
                                  }))
                                }
                              />
                            </label>
                            <button
                              className="button button-primary"
                              type="button"
                              disabled={
                                pendingId === request.id || !decisionReasons[request.id]?.trim()
                              }
                              onClick={() => void decide(request.id, 'APPROVED')}
                            >
                              تأیید درخواست
                            </button>
                            <button
                              className="button button-secondary"
                              type="button"
                              disabled={
                                pendingId === request.id || !decisionReasons[request.id]?.trim()
                              }
                              onClick={() => void decide(request.id, 'REJECTED')}
                            >
                              رد درخواست
                            </button>
                          </div>
                        ) : (
                          <p className="admin-cancellation-final-state">
                            بررسی‌شده توسط {request.decidedBy?.fullName ?? 'حساب حذف‌شده'}
                          </p>
                        )}
                        <Link
                          className="text-link"
                          href={`/admin/orders/${encodeURIComponent(request.order.id)}`}
                        >
                          مشاهدهٔ جزئیات سفارش
                        </Link>
                      </article>
                    ))}
                  </div>
                  {result.pagination.pageCount > 1 && (
                    <nav className="booking-pagination" aria-label="صفحه‌های درخواست‌های لغو">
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
                  <p>درخواستی با این وضعیت پیدا نشد.</p>
                </div>
              )}
            </section>
          )}
        </ProtectedPage>
      </main>
    </>
  );
}
