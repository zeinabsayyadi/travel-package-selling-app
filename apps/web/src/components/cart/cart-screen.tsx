'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { useCustomer } from '@/components/auth/customer-provider';
import { ProtectedPage } from '@/components/account/protected-page';
import type { CartView } from '@/lib/api/cart-client';
import type { CheckoutOrderView } from '@/lib/api/cart-client';
import { formatMoney } from '@/lib/format/money';
import { RemoteImage } from '@/components/ui/remote-image';

const typeNames = {
  TRIP_PACKAGE: 'بستهٔ سفر',
  FLIGHT: 'پرواز',
  ACCOMMODATION: 'اقامت',
  ACTIVITY: 'تجربه',
} as const;

const pendingCheckoutStorageKey = 'travel-platform.pending-checkout';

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
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [checkoutPending, setCheckoutPending] = useState(false);
  const [order, setOrder] = useState<CheckoutOrderView | null>(null);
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

  useEffect(() => {
    if (status === 'authenticated') void load();
  }, [load, status]);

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
    try {
      const created = await placeOrder(attempt.items, attempt.idempotencyKey);
      setOrder(created);
      setCart((current) =>
        current ? { ...current, items: [], itemCount: 0, subtotals: [] } : current,
      );
      clearCheckoutAttempt();
    } catch (checkoutError) {
      setError(
        checkoutError instanceof Error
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
        {order && (
          <div className="form-success checkout-confirmation" role="status">
            <h2>سفارش شما ثبت شد</h2>
            <p>
              شمارهٔ سفارش: <bdi dir="ltr">{order.orderReference}</bdi>
            </p>
            <p>وضعیت سفارش: در انتظار بررسی — پرداخت انجام نشده و رزرو هنوز تأیید نشده است.</p>
            <p>مبلغ سفارش: {formatMoney(order.totalAmount, order.currencyCode)}</p>
            <Link className="button button-primary" href="/products">
              بازگشت به سفرها
            </Link>
          </div>
        )}
        {hasPendingCheckout && !order && (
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
