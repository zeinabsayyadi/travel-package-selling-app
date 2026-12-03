'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { useCustomer } from '@/components/auth/customer-provider';
import { ProtectedPage } from '@/components/account/protected-page';
import type { CartView } from '@/lib/api/cart-client';
import { formatMoney } from '@/lib/format/money';
import { RemoteImage } from '@/components/ui/remote-image';

const typeNames = {
  TRIP_PACKAGE: 'بستهٔ سفر',
  FLIGHT: 'پرواز',
  ACCOMMODATION: 'اقامت',
  ACTIVITY: 'تجربه',
} as const;

export function CartScreen() {
  const { status, refreshCart, setCartQuantity, removeFromCart, emptyCart } = useCustomer();
  const [cart, setCart] = useState<CartView | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState('');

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

  const updateQuantity = async (itemId: string, quantity: number) => {
    setPendingId(itemId);
    setError('');
    try {
      setCart(await setCartQuantity(itemId, quantity));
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
      setCart((current) =>
        current ? { ...current, items: [], itemCount: 0, subtotals: [] } : current,
      );
    } catch (clearError) {
      setError(clearError instanceof Error ? clearError.message : 'پاک‌کردن سبد انجام نشد.');
    } finally {
      setPendingId(null);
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
                          قیمت هر مورد: {formatMoney(item.unitPriceAmount!, item.currencyCode!)}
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
                این سبد فقط انتخاب‌های فعلی را نگه می‌دارد؛ فرایند پرداخت و رزرو هنوز فعال نیست.
              </p>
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
