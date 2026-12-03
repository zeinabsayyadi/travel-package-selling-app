'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShoppingBag } from 'lucide-react';
import { useCustomer } from '@/components/auth/customer-provider';
import { cartEligibility } from '@/lib/api/cart-eligibility';
import type { Product } from '@/types/catalog';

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
      await addToCart(product.id);
      setMessage('به سبد خرید اضافه شد.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'افزودن به سبد انجام نشد.');
    } finally {
      setPending(false);
    }
  };

  return (
    <div className={`add-to-cart${compact ? ' is-compact' : ''}`}>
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
