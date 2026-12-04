import type { AdminBookingStatus } from './booking-client.ts';
import type {
  CustomerCancellationRequestStatus,
  CustomerOrderStatus,
  CustomerPaymentStatus,
  CustomerProductSnapshot,
  CustomerProductType,
} from './order-client.ts';
import { AuthApiError, authenticatedFetch } from './auth-client.ts';

export type AdminOrderSortField = 'createdAt' | 'totalAmount';
export type AdminCancellationDecision = 'APPROVED' | 'REJECTED';

export interface AdminOrderSummary {
  orderId: string;
  orderReference: string;
  status: CustomerOrderStatus;
  createdAt: string;
  totalAmount: string;
  currencyCode: string;
  customer: { id: string; fullName: string };
  paymentStatus: CustomerPaymentStatus | null;
  bookingProgress: AdminBookingStatus | 'MIXED' | 'NONE';
}

export interface AdminOrderListView {
  data: AdminOrderSummary[];
  pagination: { page: number; pageSize: number; total: number; pageCount: number };
}

export interface AdminOrderEventView {
  id: string;
  type: 'STATUS_CHANGED' | 'CANCELLATION_REQUESTED' | 'CANCELLATION_DECIDED';
  previousStatus: CustomerOrderStatus | null;
  newStatus: CustomerOrderStatus | null;
  createdAt: string;
  actor: { id: string; fullName: string } | null;
}

export interface AdminOrderBookingView {
  id: string;
  status: AdminBookingStatus;
  participantCount: number;
  createdAt: string;
  updatedAt: string;
  supplier: { id: string; displayName: string } | null;
  item: { id: string; title: string; type: CustomerProductType } | null;
  events: Array<{
    id: string;
    type: 'STATUS_CHANGED';
    previousStatus: AdminBookingStatus | null;
    newStatus: AdminBookingStatus | null;
    createdAt: string;
    actor: { id: string; fullName: string } | null;
  }>;
}

export interface AdminOrderView {
  orderId: string;
  orderReference: string;
  status: CustomerOrderStatus;
  createdAt: string;
  updatedAt: string;
  totalAmount: string;
  currencyCode: string;
  customer: {
    id: string;
    fullName: string;
    email: string | null;
    phone: string | null;
    createdAt: string;
  };
  items: Array<{
    id: string;
    type: CustomerProductType;
    title: string;
    quantity: number;
    unitPriceAmount: string;
    currencyCode: string;
    lineTotalAmount: string;
    productSnapshot: CustomerProductSnapshot | null;
  }>;
  payments: Array<{
    id: string;
    status: CustomerPaymentStatus;
    amount: string;
    currencyCode: string;
    createdAt: string;
  }>;
  paymentStatus: CustomerPaymentStatus | null;
  bookings: AdminOrderBookingView[];
  cancellationRequests: Array<{
    id: string;
    status: CustomerCancellationRequestStatus;
    requestedAt: string;
    decidedAt: string | null;
  }>;
  events: AdminOrderEventView[];
}

export interface AdminOrderNoteView {
  id: string;
  note: string | null;
  createdAt: string;
  actor: { id: string; fullName: string } | null;
}

export interface AdminCancellationRequestView {
  id: string;
  status: CustomerCancellationRequestStatus;
  reason: string;
  decisionReason: string | null;
  requestedAt: string;
  decidedAt: string | null;
  requester: { id: string; fullName: string; email: string | null; phone: string | null };
  decidedBy: { id: string; fullName: string } | null;
  order: {
    id: string;
    orderReference: string;
    status: CustomerOrderStatus;
    totalAmount: string;
    currencyCode: string;
    createdAt: string;
    user: { id: string; fullName: string; email: string | null; phone: string | null };
  };
}

export interface AdminCancellationRequestListView {
  data: AdminCancellationRequestView[];
  pagination: { page: number; pageSize: number; total: number; pageCount: number };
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
      // Keep the admin-facing fallback for non-JSON responses.
    }
    throw new AuthApiError(message, response.status);
  }
  return (await response.json()) as T;
}

export async function getAdminOrders(
  input: {
    page?: number;
    pageSize?: number;
    search?: string;
    status?: CustomerOrderStatus;
    paymentStatus?: CustomerPaymentStatus;
    createdFrom?: string;
    createdTo?: string;
    sortBy?: AdminOrderSortField;
    sortOrder?: 'asc' | 'desc';
  } = {},
): Promise<AdminOrderListView> {
  const query = new URLSearchParams({
    page: String(input.page ?? 1),
    pageSize: String(input.pageSize ?? 20),
    sortBy: input.sortBy ?? 'createdAt',
    sortOrder: input.sortOrder ?? 'desc',
  });
  if (input.search?.trim()) query.set('search', input.search.trim());
  if (input.status) query.set('status', input.status);
  if (input.paymentStatus) query.set('paymentStatus', input.paymentStatus);
  if (input.createdFrom) query.set('createdFrom', input.createdFrom);
  if (input.createdTo) query.set('createdTo', input.createdTo);
  return readJson(
    await authenticatedFetch(`/admin/orders?${query.toString()}`),
    'سفارش‌های مدیریتی دریافت نشدند. دوباره تلاش کنید.',
  );
}

export async function getAdminOrder(orderId: string): Promise<AdminOrderView> {
  return readJson(
    await authenticatedFetch(`/admin/orders/${encodeURIComponent(orderId)}`),
    'جزئیات سفارش دریافت نشد.',
  );
}

export async function changeAdminOrderStatus(
  orderId: string,
  status: CustomerOrderStatus,
  note?: string,
): Promise<AdminOrderView> {
  return readJson(
    await authenticatedFetch(`/admin/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, ...(note?.trim() ? { note: note.trim() } : {}) }),
    }),
    'تغییر وضعیت سفارش انجام نشد.',
  );
}

export async function getAdminOrderNotes(orderId: string): Promise<AdminOrderNoteView[]> {
  return readJson(
    await authenticatedFetch(`/admin/orders/${encodeURIComponent(orderId)}/notes`),
    'یادداشت‌های داخلی دریافت نشدند.',
  );
}

export async function addAdminOrderNote(
  orderId: string,
  note: string,
): Promise<AdminOrderNoteView> {
  return readJson(
    await authenticatedFetch(`/admin/orders/${encodeURIComponent(orderId)}/notes`, {
      method: 'POST',
      body: JSON.stringify({ note }),
    }),
    'ثبت یادداشت داخلی انجام نشد.',
  );
}

export async function getAdminCancellationRequests(
  input: {
    page?: number;
    pageSize?: number;
    search?: string;
    status?: CustomerCancellationRequestStatus;
  } = {},
): Promise<AdminCancellationRequestListView> {
  const query = new URLSearchParams({
    page: String(input.page ?? 1),
    pageSize: String(input.pageSize ?? 20),
    status: input.status ?? 'PENDING',
  });
  if (input.search?.trim()) query.set('search', input.search.trim());
  return readJson(
    await authenticatedFetch(`/admin/orders/cancellations?${query.toString()}`),
    'درخواست‌های لغو دریافت نشدند.',
  );
}

export async function decideAdminCancellationRequest(
  requestId: string,
  status: AdminCancellationDecision,
  decisionReason: string,
): Promise<AdminCancellationRequestView> {
  return readJson(
    await authenticatedFetch(`/admin/orders/cancellations/${encodeURIComponent(requestId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, decisionReason }),
    }),
    'ثبت تصمیم درخواست لغو انجام نشد.',
  );
}
