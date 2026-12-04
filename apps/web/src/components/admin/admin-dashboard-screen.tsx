'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useCustomer } from '@/components/auth/customer-provider';
import {
  getAdminDashboardOverview,
  type AdminDashboardOverview,
} from '@/lib/api/admin-dashboard-client';
import { customerOrderStatusLabels, customerPaymentStatusLabel } from '@/lib/api/order-client';
import { formatMoney } from '@/lib/format/money';

const numberFormatter = new Intl.NumberFormat('fa-IR');
const dateFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

function StatCard({ label, value, detail }: { label: string; value: string; detail?: string }) {
  return (
    <article className="admin-stat-card">
      <p>{label}</p>
      <strong>{value}</strong>
      {detail && <small>{detail}</small>}
    </article>
  );
}

export function AdminDashboardScreen() {
  const { user } = useCustomer();
  const [overview, setOverview] = useState<AdminDashboardOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setOverview(await getAdminDashboardOverview());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'نمای کلی دریافت نشد.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  if (loading) {
    return (
      <section className="admin-dashboard" aria-labelledby="admin-dashboard-title">
        <h1 id="admin-dashboard-title">نمای کلی</h1>
        <p className="admin-dashboard-loading" role="status">
          در حال دریافت آمار سامانه…
        </p>
      </section>
    );
  }

  if (error || !overview) {
    return (
      <section className="admin-dashboard" aria-labelledby="admin-dashboard-title">
        <h1 id="admin-dashboard-title">نمای کلی</h1>
        <div className="admin-dashboard-error">
          <p role="alert">{error || 'اطلاعات داشبورد در دسترس نیست.'}</p>
          <button
            className="button button-secondary"
            onClick={() => void loadOverview()}
            type="button"
          >
            تلاش دوباره
          </button>
        </div>
      </section>
    );
  }

  const { stats } = overview;
  const canReadOrders = user?.permissions.includes('orders.read') ?? false;

  return (
    <section className="admin-dashboard" aria-labelledby="admin-dashboard-title">
      <header className="admin-dashboard-heading">
        <div>
          <p className="eyebrow">عملیات روزانه</p>
          <h1 id="admin-dashboard-title">نمای کلی</h1>
          <p>خلاصه‌ای از مشتریان، کالاها، پرداخت‌ها و هماهنگی رزروها.</p>
        </div>
        <span className="admin-dashboard-updated">اطلاعات از پایگاه داده</span>
      </header>

      <div className="admin-stat-grid">
        <StatCard label="مشتریان ثبت‌نام‌شده" value={numberFormatter.format(stats.customerCount)} />
        <StatCard
          label="همهٔ محصولات"
          value={numberFormatter.format(stats.totalProducts)}
          detail={`منتشرشده ${numberFormatter.format(stats.publishedProducts)} · پیش‌نویس ${numberFormatter.format(stats.draftProducts)} · بایگانی ${numberFormatter.format(stats.archivedProducts)}`}
        />
        <StatCard label="همهٔ سفارش‌ها" value={numberFormatter.format(stats.totalOrders)} />
        <StatCard
          label="در انتظار پرداخت"
          value={numberFormatter.format(stats.pendingPaymentOrders)}
        />
        <StatCard label="پرداخت موفق" value={numberFormatter.format(stats.paidOrders)} />
        <StatCard
          label="رزروهای منتظر تأیید"
          value={numberFormatter.format(stats.pendingBookingConfirmations)}
        />
      </div>

      <section className="admin-dashboard-panel" aria-labelledby="admin-revenue-title">
        <div className="admin-dashboard-panel-heading">
          <div>
            <p className="eyebrow">پرداخت‌های موفق</p>
            <h2 id="admin-revenue-title">مجموع مبالغ به تفکیک ارز</h2>
          </div>
          <small>ارزهای متفاوت با هم جمع نشده‌اند.</small>
        </div>
        {overview.revenueByCurrency.length ? (
          <ul className="admin-revenue-list">
            {overview.revenueByCurrency.map(({ currencyCode, amount }) => (
              <li key={currencyCode}>
                <span>{currencyCode}</span>
                <strong>{formatMoney(amount, currencyCode)}</strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="admin-dashboard-empty">هنوز پرداخت موفقی ثبت نشده است.</p>
        )}
      </section>

      <div className="admin-dashboard-lower">
        <section className="admin-dashboard-panel" aria-labelledby="admin-recent-orders-title">
          <div className="admin-dashboard-panel-heading">
            <h2 id="admin-recent-orders-title">سفارش‌های اخیر</h2>
            {canReadOrders && (
              <Link href="/admin/orders" className="text-link">
                همهٔ سفارش‌ها
              </Link>
            )}
          </div>
          {overview.recentOrders.length ? (
            <ul className="admin-recent-list">
              {overview.recentOrders.map((order) => (
                <li key={order.orderId}>
                  <div>
                    <strong>
                      <bdi dir="ltr">{order.orderReference}</bdi>
                    </strong>
                    <small>{order.customerName}</small>
                    <small>{dateFormatter.format(new Date(order.createdAt))}</small>
                  </div>
                  <div className="admin-recent-order-state">
                    <strong>{formatMoney(order.totalAmount, order.currencyCode)}</strong>
                    <small>{customerOrderStatusLabels[order.status]}</small>
                    <small>{customerPaymentStatusLabel(order.paymentStatus)}</small>
                  </div>
                  {canReadOrders && (
                    <Link
                      aria-label={`بررسی سفارش ${order.orderReference}`}
                      className="admin-recent-order-link"
                      href={`/admin/orders/${encodeURIComponent(order.orderId)}`}
                    >
                      بررسی
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="admin-dashboard-empty">هنوز سفارشی ثبت نشده است.</p>
          )}
        </section>

        <section className="admin-dashboard-panel" aria-labelledby="admin-recent-customers-title">
          <div className="admin-dashboard-panel-heading">
            <h2 id="admin-recent-customers-title">ثبت‌نام‌های اخیر</h2>
          </div>
          {overview.recentCustomers.length ? (
            <ul className="admin-recent-list admin-recent-customers">
              {overview.recentCustomers.map((customer) => (
                <li key={customer.id}>
                  <strong>{customer.fullName}</strong>
                  <time dateTime={customer.createdAt}>
                    {dateFormatter.format(new Date(customer.createdAt))}
                  </time>
                </li>
              ))}
            </ul>
          ) : (
            <p className="admin-dashboard-empty">هنوز مشتری‌ای ثبت‌نام نکرده است.</p>
          )}
        </section>
      </div>
    </section>
  );
}
