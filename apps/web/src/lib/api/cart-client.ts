import { AuthApiError, authenticatedFetch } from './auth-client.ts';

export interface CartItemView {
  id: string;
  productId: string;
  slug: string;
  title: string;
  type: 'TRIP_PACKAGE' | 'FLIGHT' | 'ACCOMMODATION' | 'ACTIVITY';
  destination: { name: string; slug: string } | null;
  image: { imageUrl: string; altText: string } | null;
  quantity: number;
  available: boolean;
  unavailableReason: string | null;
  unitPriceAmount: string | null;
  lineTotalAmount: string | null;
  currencyCode: string | null;
}

export interface CartView {
  id: string;
  items: CartItemView[];
  itemCount: number;
  subtotals: Array<{ currencyCode: string; amount: string }>;
  updatedAt: string;
}

export interface CheckoutOrderView {
  orderId: string;
  orderReference: string;
  status: 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';
  totalAmount: string;
  currencyCode: string;
  createdAt: string;
  items: Array<{
    id: string;
    type: CartItemView['type'];
    title: string;
    quantity: number;
    unitPriceAmount: string;
    currencyCode: string;
    lineTotalAmount: string;
  }>;
  bookings: Array<{
    id: string;
    groupNumber: number;
    status: 'PENDING' | 'SUPPLIER_CONTACTED' | 'CONFIRMED' | 'UNAVAILABLE' | 'CANCELLED' | 'MIXED';
    productTitle: string;
    participantCount: number;
    serviceLabels: string[];
  }>;
}

async function parseCart(response: Response): Promise<CartView> {
  if (!response.ok) {
    let message = 'سبد خرید دریافت نشد. دوباره تلاش کنید.';
    try {
      const body = (await response.json()) as { message?: unknown };
      if (typeof body.message === 'string') message = body.message;
    } catch {
      // Use the Persian fallback for non-JSON responses.
    }
    throw new AuthApiError(message, response.status);
  }
  return (await response.json()) as CartView;
}

export async function getCart(): Promise<CartView> {
  return parseCart(await authenticatedFetch('/cart'));
}

export async function addCartProduct(productId: string, quantity = 1): Promise<CartView> {
  return parseCart(
    await authenticatedFetch('/cart/items', {
      method: 'POST',
      body: JSON.stringify({ productId, quantity }),
    }),
  );
}

export async function setCartItemQuantity(itemId: string, quantity: number): Promise<CartView> {
  return parseCart(
    await authenticatedFetch(`/cart/items/${encodeURIComponent(itemId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity }),
    }),
  );
}

export async function removeCartItem(itemId: string): Promise<void> {
  const response = await authenticatedFetch(`/cart/items/${encodeURIComponent(itemId)}`, {
    method: 'DELETE',
  });
  if (!response.ok) throw new AuthApiError('حذف این مورد از سبد انجام نشد.', response.status);
}

export async function clearCart(): Promise<void> {
  const response = await authenticatedFetch('/cart/items', { method: 'DELETE' });
  if (!response.ok) throw new AuthApiError('پاک‌کردن سبد خرید انجام نشد.', response.status);
}

export async function createCheckoutOrder(
  items: Array<{ cartItemId: string; quantity: number }>,
  idempotencyKey: string,
): Promise<CheckoutOrderView> {
  const response = await authenticatedFetch('/checkout', {
    method: 'POST',
    headers: { 'idempotency-key': idempotencyKey },
    body: JSON.stringify({ items }),
  });
  if (!response.ok) {
    let message = 'ثبت سفارش انجام نشد. سبد خرید را بررسی و دوباره تلاش کنید.';
    try {
      const body = (await response.json()) as { message?: unknown };
      if (typeof body.message === 'string') message = body.message;
      else if (
        Array.isArray(body.message) &&
        body.message.every((item) => typeof item === 'string')
      ) {
        message = body.message.join(' ');
      }
    } catch {
      // Keep the customer-facing fallback for non-JSON responses.
    }
    throw new AuthApiError(message, response.status);
  }
  return (await response.json()) as CheckoutOrderView;
}
