'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { useCustomer } from '@/components/auth/customer-provider';
import { ProtectedPage } from '@/components/account/protected-page';
import type { CartView } from '@/lib/api/cart-client';
import type { CheckoutOrderView } from '@/lib/api/cart-client';
import {
  customerOrderBookingProgressLabel,
  customerOrderStatusLabels,
  customerPaymentStatusLabel,
  listCustomerOrders,
  type CustomerOrdersView,
} from '@/lib/api/order-client';
import { formatMoney } from '@/lib/format/money';
import { RemoteImage } from '@/components/ui/remote-image';
import { customerBookingStatusLabel } from '@/lib/api/booking-client';
import { PaymentAction } from '@/components/account/payment-action';
import { initiateOrderPayment, safeZarinPalRedirectUrl } from '@/lib/api/payment-client';

const typeNames = {
  TRIP_PACKAGE: 'بستهٔ سفر',
  FLIGHT: 'پرواز',
  ACCOMMODATION: 'اقامت',
  ACTIVITY: 'تجربه',
} as const;

const pendingCheckoutStorageKey = 'travel-platform.pending-checkout';
const orderDateFormatter = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

interface PendingCheckoutAttempt {
  userId: string;
  idempotencyKey: string;
  items: Array<{ cartItemId: string; quantity: number }>;
}

export function CartScreen() {
  const { user, status, refreshCart, setCartQuantity, removeFromCart, emptyCart, placeOrder } =
    useCustomer();
  const [cart, setCart] = useState<CartView | null>(null);
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<CustomerOrdersView | null>(null);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState('');
  const [lastCheckout, setLastCheckout] = useState<CheckoutOrderView | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [checkoutPending, setCheckoutPending] = useState(false);
  const [hasPendingCheckout, setHasPendingCheckout] = useState(false);
  const checkoutAttempt = useRef<PendingCheckoutAttempt | null>(null);

  const load = useCallback(async () => {
    setError('');
    try {
      setCart(await refreshCart());
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'سبد خرید دریافت نشد.');
    } finally {
      setLoading(false);
    }
  }, [refreshCart]);

  const loadOrders = useCallback(async () => {
    setOrdersError('');
    setOrdersLoading(true);
    try {
      setOrders(await listCustomerOrders({ page: ordersPage }));
    } catch (loadError) {
      setOrdersError(
        loadError instanceof Error ? loadError.message : 'سفارش‌های ثبت‌شده دریافت نشدند.',
      );
    } finally {
      setOrdersLoading(false);
    }
  }, [ordersPage]);

  useEffect(() => {
    if (status === 'authenticated') void load();
  }, [load, status]);

  useEffect(() => {
    if (status === 'authenticated') void loadOrders();
  }, [loadOrders, status]);

  useEffect(() => {
    if (status !== 'authenticated' || !user) return;
    try {
      const saved = window.sessionStorage.getItem(pendingCheckoutStorageKey);
      if (!saved) return;
      const value: unknown = JSON.parse(saved);
      if (
        !value ||
        typeof value !== 'object' ||
        !('userId' in value) ||
        !('idempotencyKey' in value) ||
        !('items' in value) ||
        typeof value.userId !== 'string' ||
        typeof value.idempotencyKey !== 'string' ||
        !Array.isArray(value.items) ||
        !value.items.every(
          (item) =>
            item &&
            typeof item === 'object' &&
            'cartItemId' in item &&
            typeof item.cartItemId === 'string' &&
            'quantity' in item &&
            Number.isInteger(item.quantity) &&
            item.quantity >= 1 &&
            item.quantity <= 99,
        )
      ) {
        window.sessionStorage.removeItem(pendingCheckoutStorageKey);
        return;
      }
      if (value.userId !== user.id) {
        window.sessionStorage.removeItem(pendingCheckoutStorageKey);
        return;
      }
      checkoutAttempt.current = value as PendingCheckoutAttempt;
      setHasPendingCheckout(true);
    } catch {
      setError('وضعیت تلاش قبلی برای ثبت سفارش بازیابی نشد؛ سبد را بررسی کنید.');
    }
  }, [status, user]);

  const clearCheckoutAttempt = () => {
    try {
      window.sessionStorage.removeItem(pendingCheckoutStorageKey);
    } catch {
      setError('وضعیت تلاش قبلی در مرورگر پاک نشد. صفحه را تازه‌سازی کنید.');
      return;
    }
    checkoutAttempt.current = null;
    setHasPendingCheckout(false);
  };

  const updateQuantity = async (itemId: string, quantity: number) => {
    setPendingId(itemId);
    setError('');
    try {
      setCart(await setCartQuantity(itemId, quantity));
      clearCheckoutAttempt();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : 'تغییر تعداد انجام نشد.');
    } finally {
      setPendingId(null);
    }
  };

  const remove = async (itemId: string) => {
    setPendingId(itemId);
    setError('');
    try {
      await removeFromCart(itemId);
      clearCheckoutAttempt();
      await load();
    } catch (removeError) {
      setError(removeError instanceof Error ? removeError.message : 'حذف مورد انجام نشد.');
    } finally {
      setPendingId(null);
    }
  };

  const clear = async () => {
    if (!window.confirm('همهٔ موارد از سبد خرید پاک شوند؟')) return;
    setPendingId('clear');
    setError('');
    try {
      await emptyCart();
      clearCheckoutAttempt();
      setCart((current) =>
        current ? { ...current, items: [], itemCount: 0, subtotals: [] } : current,
      );
    } catch (clearError) {
      setError(clearError instanceof Error ? clearError.message : 'پاک‌کردن سبد انجام نشد.');
    } finally {
      setPendingId(null);
    }
  };

  const checkout = async () => {
    let attempt = checkoutAttempt.current;
    if (!attempt) {
      if (!cart || !user) return;
      attempt = {
        userId: user.id,
        idempotencyKey: window.crypto.randomUUID(),
        items: cart.items.map(({ id, quantity }) => ({ cartItemId: id, quantity })),
      };
      try {
        window.sessionStorage.setItem(pendingCheckoutStorageKey, JSON.stringify(attempt));
      } catch {
        setError('ذخیرهٔ امن کلید تلاش در مرورگر ممکن نشد؛ ثبت سفارش انجام نشد.');
        return;
      }
      checkoutAttempt.current = attempt;
      setHasPendingCheckout(true);
    }
    setCheckoutPending(true);
    setError('');
    let createdOrder: CheckoutOrderView | null = null;
    try {
      const created = await placeOrder(attempt.items, attempt.idempotencyKey);
      createdOrder = created;
      setLastCheckout(created);
      setOrdersPage(1);
      clearCheckoutAttempt();
      try {
        setOrders(await listCustomerOrders({ page: 1 }));
      } catch {
        setOrdersError('سفارش ثبت شد، اما فهرست سفارش‌ها به‌روزرسانی نشد.');
      }
      try {
        setCart(await refreshCart());
      } catch {
        setError('سفارش ثبت شد، اما سبد خرید به‌روزرسانی نشد؛ صفحه را تازه‌سازی کنید.');
      }
      const payment = await initiateOrderPayment(created.orderId);
      window.location.assign(safeZarinPalRedirectUrl(payment.redirectUrl));
    } catch (checkoutError) {
      setError(
        createdOrder
          ? `سفارش ${createdOrder.orderReference} ثبت شد، اما پرداخت آغاز نشد. از پیوند پرداخت سفارش دوباره تلاش کنید. ${checkoutError instanceof Error ? checkoutError.message : ''}`
          : checkoutError instanceof Error
            ? checkoutError.message
            : 'ثبت سفارش انجام نشد. دوباره تلاش کنید.',
      );
    } finally {
      setCheckoutPending(false);
    }
  };

  return (
    <ProtectedPage>
      <section className="cart-page" aria-labelledby="cart-title">
        <div className="cart-page-heading">
          <div>
            <p className="eyebrow">انتخاب‌های شما</p>
            <h1 id="cart-title">سبد خرید</h1>
          </div>
          {cart && cart.items.length > 0 && (
            <button
              type="button"
              className="text-button"
              onClick={clear}
              disabled={pendingId !== null}
            >
              <Trash2 size={16} aria-hidden="true" /> پاک‌کردن سبد
            </button>
          )}
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {lastCheckout && (
          <div className="form-success checkout-confirmation" role="status">
            <h2>سفارش شما ثبت شد</h2>
            <p>
              شمارهٔ سفارش: <bdi dir="ltr">{lastCheckout.orderReference}</bdi>
            </p>
            <p>پرداخت تا زمان تأیید مستقیم درگاه انجام‌شده محسوب نمی‌شود.</p>
            <p>مبلغ سفارش: {formatMoney(lastCheckout.totalAmount, lastCheckout.currencyCode)}</p>
            <PaymentAction orderId={lastCheckout.orderId} />
          </div>
        )}
        {hasPendingCheckout && (
          <div className="feedback-card checkout-retry" role="status">
            <p>
              نتیجهٔ تلاش پیشین برای ثبت سفارش نامشخص است. برای دریافت همان نتیجه، بررسی را دوباره
              انجام دهید.
            </p>
            <button
              type="button"
              className="button button-secondary"
              disabled={checkoutPending}
              onClick={() => void checkout()}
            >
              {checkoutPending ? 'در حال بررسی…' : 'بازیابی نتیجهٔ سفارش'}
            </button>
          </div>
        )}
        <section className="cart-orders" aria-labelledby="cart-orders-title">
          <div className="cart-orders-heading">
            <div>
              <p className="eyebrow">پیگیری خرید</p>
              <h2 id="cart-orders-title">سفارش‌های اخیر</h2>
            </div>
            <Link href="/account/bookings">وضعیت رزروها</Link>
          </div>
          {ordersError && (
            <div className="booking-load-error">
              <p className="form-error" role="alert">
                {ordersError}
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
          {ordersLoading ? (
            <p className="account-loading" role="status">
              در حال دریافت سفارش‌ها…
            </p>
          ) : orders?.data.length ? (
            <>
              <div className="cart-order-list">
                {orders.data.map((order) => (
                  <article className="cart-order-card" key={order.orderId}>
                    <header>
                      <div>
                        <h3>
                          <Link
                            href={`/account/orders/${encodeURIComponent(order.orderReference)}`}
                          >
                            سفارش <bdi dir="ltr">{order.orderReference}</bdi>
                          </Link>
                        </h3>
                        <p>{orderDateFormatter.format(new Date(order.createdAt))}</p>
                      </div>
                      <strong>{customerOrderStatusLabels[order.status]}</strong>
                    </header>
                    <p className="cart-order-state">
                      پرداخت: {customerPaymentStatusLabel(order.paymentStatus)} · رزرو:{' '}
                      {customerOrderBookingProgressLabel(order.bookingProgress)}
                    </p>
                    <ul>
                      {order.items.map((item) => (
                        <li key={item.id}>
                          <span>
                            {item.title} · {new Intl.NumberFormat('fa-IR').format(item.quantity)}{' '}
                            نفر
                          </span>
                          <bdi dir="auto">
                            {formatMoney(item.lineTotalAmount, item.currencyCode)}
                          </bdi>
                        </li>
                      ))}
                    </ul>
                    <p className="cart-order-total">
                      جمع سفارش:
                      <strong>{formatMoney(order.totalAmount, order.currencyCode)}</strong>
                    </p>
                    {order.status === 'PENDING' && order.paymentStatus !== 'SUCCEEDED' && (
                      <PaymentAction orderId={order.orderId} />
                    )}
                    {order.items.some((item) => item.bookings.length > 0) && (
                      <div className="checkout-bookings">
                        <h4>وضعیت رزرو خدمات</h4>
                        {order.items.flatMap((item) =>
                          item.bookings.map((booking) => (
                            <p key={booking.id}>
                              {item.title}، بخش{' '}
                              {new Intl.NumberFormat('fa-IR').format(booking.groupNumber)}:{' '}
                              {customerBookingStatusLabel(booking.status)}
                            </p>
                          )),
                        )}
                      </div>
                    )}
                  </article>
                ))}
              </div>
              {orders.pagination.pageCount > 1 && (
                <nav className="booking-pagination" aria-label="صفحه‌های سفارش‌ها">
                  <button
                    type="button"
                    className="button button-secondary"
                    disabled={ordersPage <= 1}
                    onClick={() => setOrdersPage((current) => current - 1)}
                  >
                    قبلی
                  </button>
                  <span>
                    صفحهٔ {new Intl.NumberFormat('fa-IR').format(ordersPage)} از{' '}
                    {new Intl.NumberFormat('fa-IR').format(orders.pagination.pageCount)}
                  </span>
                  <button
                    type="button"
                    className="button button-secondary"
                    disabled={ordersPage >= orders.pagination.pageCount}
                    onClick={() => setOrdersPage((current) => current + 1)}
                  >
                    بعدی
                  </button>
                </nav>
              )}
            </>
          ) : (
            <p className="cart-orders-empty">هنوز سفارشی ثبت نکرده‌اید.</p>
          )}
        </section>
        {loading ? (
          <p className="account-loading" role="status">
            در حال دریافت سبد خرید…
          </p>
        ) : cart?.items.length ? (
          <div className="cart-layout">
            <div className="cart-items">
              {cart.items.map((item) => (
                <article
                  className={`cart-item${item.available ? '' : ' is-unavailable'}`}
                  key={item.id}
                >
                  <Link
                    className="cart-item-image"
                    href={`/products/${encodeURIComponent(item.slug)}`}
                  >
                    <RemoteImage
                      src={item.image?.imageUrl}
                      alt={item.image?.altText || item.title}
                    />
                  </Link>
                  <div className="cart-item-content">
                    <div className="cart-item-title-row">
                      <div>
                        <span className="product-type-label">{typeNames[item.type]}</span>
                        <h2>
                          <Link href={`/products/${encodeURIComponent(item.slug)}`}>
                            {item.title}
                          </Link>
                        </h2>
                        {item.destination && (
                          <p className="product-destination">{item.destination.name}</p>
                        )}
                      </div>
                      <button
                        className="cart-remove"
                        type="button"
                        aria-label={`حذف ${item.title}`}
                        disabled={pendingId !== null}
                        onClick={() => void remove(item.id)}
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                    {item.available ? (
                      <>
                        <p className="cart-unit-price">
                          قیمت هر مسافر: {formatMoney(item.unitPriceAmount!, item.currencyCode!)}
                        </p>
                        <div className="cart-item-footer">
                          <div className="quantity-control" aria-label="تعداد">
                            <button
                              type="button"
                              aria-label="افزایش تعداد"
                              disabled={pendingId !== null || item.quantity >= 99}
                              onClick={() => void updateQuantity(item.id, item.quantity + 1)}
                            >
                              <Plus size={15} />
                            </button>
                            <span>{new Intl.NumberFormat('fa-IR').format(item.quantity)}</span>
                            <button
                              type="button"
                              aria-label="کاهش تعداد"
                              disabled={pendingId !== null || item.quantity <= 1}
                              onClick={() => void updateQuantity(item.id, item.quantity - 1)}
                            >
                              <Minus size={15} />
                            </button>
                          </div>
                          <strong>{formatMoney(item.lineTotalAmount!, item.currencyCode!)}</strong>
                        </div>
                      </>
                    ) : (
                      <div className="cart-stale-message" role="status">
                        <strong>این مورد فعلاً قابل خرید نیست.</strong>
                        <span>{item.unavailableReason}</span>
                        <span>مبلغ آن در جمع سبد محاسبه نشده است. می‌توانید مورد را حذف کنید.</span>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
            <aside className="cart-summary" aria-label="جمع سبد خرید">
              <h2>جمع‌بندی</h2>
              <p>{new Intl.NumberFormat('fa-IR').format(cart.itemCount)} مورد در سبد</p>
              {cart.subtotals.map((subtotal) => (
                <div className="cart-subtotal" key={subtotal.currencyCode}>
                  <span>جمع {subtotal.currencyCode}</span>
                  <strong>{formatMoney(subtotal.amount, subtotal.currencyCode)}</strong>
                </div>
              ))}
              {!cart.subtotals.length && (
                <p className="cart-no-total">مورد قابل خریدی برای محاسبهٔ جمع وجود ندارد.</p>
              )}
              <p className="cart-no-checkout">
                ثبت سفارش، پرداخت آنلاین یا تأیید رزرو را انجام نمی‌دهد.
              </p>
              {cart.subtotals.length > 0 && (
                <button
                  type="button"
                  className="button button-primary checkout-submit"
                  disabled={checkoutPending || pendingId !== null}
                  onClick={() => void checkout()}
                >
                  {checkoutPending
                    ? 'در حال ثبت سفارش…'
                    : hasPendingCheckout
                      ? 'تلاش دوباره برای ثبت سفارش'
                      : 'ثبت سفارش'}
                </button>
              )}
            </aside>
          </div>
        ) : (
          <div className="feedback-card cart-empty">
            <h2>سبد خرید خالی است</h2>
            <p>از بین بسته‌های سفر و پروازهای زمان‌بندی‌شده، انتخابی به سبد اضافه کنید.</p>
            <Link className="button button-primary" href="/products">
              دیدن سفرها
            </Link>
          </div>
        )}
      </section>
    </ProtectedPage>
  );
}
