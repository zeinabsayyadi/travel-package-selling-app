import { AuthApiError, authenticatedFetch } from './auth-client.ts';
import type { CustomerBookingStatus } from './booking-client.ts';

export type CustomerOrderStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'COMPLETED';
export type CustomerPaymentStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'REFUNDED';
export type CustomerBookingProgress = CustomerBookingStatus | 'MIXED' | 'NONE';
export type CustomerProductType = 'TRIP_PACKAGE' | 'FLIGHT' | 'ACCOMMODATION' | 'ACTIVITY';
export type CustomerCancellationRequestStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface CustomerCancellationRequestView {
  id: string;
  status: CustomerCancellationRequestStatus;
  reason: string;
  requestedAt: string;
  decidedAt: string | null;
}

export interface CustomerProductSnapshot {
  type: CustomerProductType;
  title: string;
  slug: string;
  description: string | null;
  images: Array<{ imageUrl: string; altText: string | null }>;
  destinations: Array<{ name: string; slug: string }>;
  tripPackage: {
    durationDays: number;
    includedServices: string[];
    excludedServices: string[];
    itinerary: Array<{ dayNumber: number; title: string; description: string | null }>;
    components: Array<{
      componentType: string;
      title: string;
      description: string | null;
      position: number;
      quantity: number;
      isIncluded: boolean;
      sellingAmount: string;
      sellingCurrencyCode: string;
    }>;
  } | null;
  flight: {
    airline: string;
    flightNumber: string | null;
    originCode: string;
    destinationCode: string;
    departureAt: string | null;
    arrivalAt: string | null;
    durationMinutes: number | null;
    cabinClass: string | null;
    baggageInformation: string | null;
  } | null;
  accommodation: {
    propertyName: string;
    lodgingType: string | null;
    starRating: number | null;
    guestCapacity: number | null;
    checkInTime: string | null;
    checkOutTime: string | null;
    amenities: string[];
  } | null;
  activity: {
    activityType: string;
    durationMinutes: number | null;
    meetingLocation: string | null;
    includedServices: string[];
    excludedServices: string[];
  } | null;
}

export interface CustomerOrderBookingView {
  id: string;
  groupNumber: number;
  status: CustomerBookingStatus;
  participantCount: number;
  serviceLabels: string[];
}

export interface CustomerOrderPaymentView {
  id: string;
  status: CustomerPaymentStatus;
  amount: string;
  currencyCode: string;
  createdAt: string;
}

export interface CustomerOrderItemView {
  id: string;
  type: CustomerProductType;
  title: string;
  quantity: number;
  unitPriceAmount: string;
  currencyCode: string;
  lineTotalAmount: string;
  productSnapshot: CustomerProductSnapshot | null;
  bookings: CustomerOrderBookingView[];
}

export interface CustomerOrderView {
  orderId: string;
  orderReference: string;
  status: CustomerOrderStatus;
  createdAt: string;
  totalAmount: string;
  currencyCode: string;
  paymentStatus: CustomerPaymentStatus | null;
  bookingProgress: CustomerBookingProgress;
  payments: CustomerOrderPaymentView[];
  cancellationRequests: CustomerCancellationRequestView[];
  items: CustomerOrderItemView[];
}

export interface CustomerOrdersView {
  data: CustomerOrderView[];
  pagination: { page: number; pageSize: number; total: number; pageCount: number };
}

export const customerOrderStatusLabels: Record<CustomerOrderStatus, string> = {
  PENDING: 'در انتظار بررسی',
  CONFIRMED: 'سفارش تأیید شده',
  CANCELLED: 'سفارش لغو شده',
  COMPLETED: 'سفارش تکمیل شده',
};

const customerPaymentStatusLabels: Record<CustomerPaymentStatus, string> = {
  PENDING: 'در انتظار پرداخت',
  SUCCEEDED: 'پرداخت موفق',
  FAILED: 'پرداخت ناموفق',
  REFUNDED: 'مسترد شده',
};

export function customerPaymentStatusLabel(status: CustomerPaymentStatus | null): string {
  return status ? customerPaymentStatusLabels[status] : 'پرداختی ثبت نشده';
}

export function customerOrderBookingProgressLabel(status: CustomerBookingProgress): string {
  if (status === 'NONE') return 'رزروی ثبت نشده';
  if (status === 'MIXED') return 'رزروها در وضعیت‌های متفاوت';
  const labels: Record<CustomerBookingStatus, string> = {
    PENDING: 'در انتظار بررسی',
    SUPPLIER_CONTACTED: 'با تأمین‌کننده هماهنگ شده',
    CONFIRMED: 'رزرو تأیید شده',
    UNAVAILABLE: 'این رزرو در دسترس نیست',
    CANCELLED: 'رزرو لغو شده',
    MIXED: 'رزروها در وضعیت‌های متفاوت',
  };
  return labels[status];
}

export function customerCancellationRequestLabel(
  status: CustomerCancellationRequestStatus,
): string {
  const labels: Record<CustomerCancellationRequestStatus, string> = {
    PENDING: 'در انتظار بررسی درخواست لغو',
    APPROVED: 'درخواست لغو تأیید شده؛ لغو رزرو و بازپرداخت جداگانه است',
    REJECTED: 'درخواست لغو پذیرفته نشد',
  };
  return labels[status];
}

async function readJson<T>(response: Response, fallback: string): Promise<T> {
  if (!response.ok) {
    let message = fallback;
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
  return (await response.json()) as T;
}

export async function listCustomerOrders(
  input: { page?: number; pageSize?: number; status?: CustomerOrderStatus } = {},
): Promise<CustomerOrdersView> {
  const query = new URLSearchParams({
    page: String(input.page ?? 1),
    pageSize: String(input.pageSize ?? 20),
  });
  if (input.status) query.set('status', input.status);
  return readJson(
    await authenticatedFetch(`/checkout/orders/me?${query.toString()}`),
    'سفارش‌ها دریافت نشدند. دوباره تلاش کنید.',
  );
}

export async function getCustomerOrder(orderReference: string): Promise<CustomerOrderView> {
  return readJson(
    await authenticatedFetch(`/checkout/orders/${encodeURIComponent(orderReference)}`),
    'جزئیات سفارش دریافت نشد. دوباره تلاش کنید.',
  );
}

export async function requestCustomerOrderCancellation(
  orderReference: string,
  reason: string,
): Promise<CustomerCancellationRequestView> {
  return readJson(
    await authenticatedFetch(
      `/checkout/orders/${encodeURIComponent(orderReference)}/cancellation-requests`,
      { method: 'POST', body: JSON.stringify({ reason }) },
    ),
    'درخواست لغو ثبت نشد. دوباره تلاش کنید.',
  );
}
