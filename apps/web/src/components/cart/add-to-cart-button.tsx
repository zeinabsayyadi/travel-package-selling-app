'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Minus, Plus, ShoppingBag } from 'lucide-react';
import { useCustomer } from '@/components/auth/customer-provider';
import { cartEligibility } from '@/lib/api/cart-eligibility';
import type { Product } from '@/types/catalog';
import { formatMoney } from '@/lib/format/money';
import { formatPersianNumber } from '@/lib/format/date';

export function AddToCartButton({
  product,
  compact = false,
}: {
  product: Product;
  compact?: boolean;
}) {
  const { status, addToCart } = useCustomer();
  const router = useRouter();
  const eligibility = cartEligibility(product);
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [quantity, setQuantity] = useState(1);

  if (!eligibility.supported) {
    return (
      <p className="cart-unsupported" role="note">
        {eligibility.reason}
      </p>
    );
  }

  const onAdd = async () => {
    setMessage('');
    if (status !== 'authenticated') {
      router.push(`/login?next=${encodeURIComponent(`/products/${product.slug}`)}`);
      return;
    }
    setPending(true);
    try {
      await addToCart(product.id, quantity);
      setMessage('به سبد خرید اضافه شد.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'افزودن به سبد انجام نشد.');
    } finally {
      setPending(false);
    }
  };

  const participantLabel =
    product.type === 'ACCOMMODATION'
      ? 'تعداد مهمان'
      : product.type === 'ACTIVITY'
        ? 'تعداد شرکت‌کنندگان'
        : 'تعداد مسافران';

  return (
    <div className={`add-to-cart${compact ? ' is-compact' : ''}`}>
      <div className="add-to-cart-controls">
        <span>{participantLabel}</span>
        <div className="quantity-control" aria-label={participantLabel}>
          <button
            type="button"
            aria-label="افزایش تعداد"
            disabled={pending || quantity >= 99}
            onClick={() => setQuantity((value) => Math.min(99, value + 1))}
          >
            <Plus size={15} />
          </button>
          <span>{formatPersianNumber(quantity)}</span>
          <button
            type="button"
            aria-label="کاهش تعداد"
            disabled={pending || quantity <= 1}
            onClick={() => setQuantity((value) => Math.max(1, value - 1))}
          >
            <Minus size={15} />
          </button>
        </div>
      </div>
      {!compact && /^\d+$/.test(product.priceAmount) && (
        <p className="add-to-cart-line-total">
          جمع این انتخاب:{' '}
          {formatMoney(
            (BigInt(product.priceAmount) * BigInt(quantity)).toString(),
            product.currencyCode,
          )}
        </p>
      )}
      <button className="button button-secondary" type="button" onClick={onAdd} disabled={pending}>
        <ShoppingBag size={17} aria-hidden="true" />
        {pending
          ? 'در حال افزودن…'
          : status === 'authenticated'
            ? 'افزودن به سبد خرید'
            : 'ورود و افزودن به سبد'}
      </button>
      {message && <small role="status">{message}</small>}
    </div>
  );
}
