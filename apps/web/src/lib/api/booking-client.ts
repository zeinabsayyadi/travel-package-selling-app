import { AuthApiError, authenticatedFetch } from './auth-client.ts';
import type { CustomerProductSnapshot } from './order-client.ts';

export type CustomerBookingStatus =
  'PENDING' | 'SUPPLIER_CONTACTED' | 'CONFIRMED' | 'UNAVAILABLE' | 'CANCELLED' | 'MIXED';

export type AdminBookingStatus =
  | 'PENDING'
  | 'SUPPLIER_CONTACTED'
  | 'CONFIRMED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'FAILED'
  | 'COMPLETED';

export interface CustomerBookingView {
  id: string;
  status: CustomerBookingStatus;
  participantCount: number;
  productTitle: string;
  productType: string;
  serviceLabels: string[];
  fulfillment: Array<{
    status: Exclude<CustomerBookingStatus, 'MIXED'>;
    count: number;
    serviceLabels: string[];
  }>;
  productSnapshot: CustomerProductSnapshot | null;
  orderReference: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerBookingListView {
  data: CustomerBookingView[];
  pagination: { page: number; pageSize: number; total: number; pageCount: number };
}

export interface AdminBookingView {
  id: string;
  status: AdminBookingStatus;
  participantCount: number;
  supplierReference: string | null;
  serviceSnapshot: unknown;
  createdAt: string;
  updatedAt: string;
  customer: { id: string; fullName: string; email: string | null; phone: string | null } | null;
  supplier: {
    id: string;
    displayName: string;
    status: string;
    contactName: string | null;
    contactEmail: string | null;
    contactPhone: string | null;
  } | null;
  order: {
    id: string;
    status: string;
    payments: Array<{ status: string }>;
  } | null;
  product: { title: string; type: string } | null;
  events: Array<{
    id: string;
    type: string;
    previousStatus: AdminBookingStatus | null;
    newStatus: AdminBookingStatus | null;
    note: string | null;
    supplierReference: string | null;
    createdAt: string;
    actor: { id: string; fullName: string } | null;
  }>;
}

export interface AdminBookingListView {
  data: AdminBookingView[];
  pagination: { page: number; pageSize: number; total: number; pageCount: number };
  availableSuppliers: Array<{ id: string; displayName: string }>;
}

const customerStatusLabels: Record<CustomerBookingStatus, string> = {
  PENDING: 'در انتظار بررسی',
  SUPPLIER_CONTACTED: 'با تأمین‌کننده هماهنگ شده',
  CONFIRMED: 'رزرو تأیید شده',
  UNAVAILABLE: 'این رزرو در دسترس نیست',
  CANCELLED: 'رزرو لغو شده',
  MIXED: 'هماهنگی بخش‌های مختلف رزرو در وضعیت‌های متفاوت',
};

const adminStatusLabels: Record<AdminBookingStatus, string> = {
  PENDING: 'در انتظار بررسی',
  SUPPLIER_CONTACTED: 'تأمین‌کننده مطلع شده',
  CONFIRMED: 'تأیید شده',
  REJECTED: 'رد شده',
  CANCELLED: 'لغو شده',
  FAILED: 'ناموفق',
  COMPLETED: 'تکمیل شده',
};

export function customerBookingStatusLabel(status: CustomerBookingStatus): string {
  return customerStatusLabels[status];
}

export function adminBookingStatusLabel(status: AdminBookingStatus): string {
  return adminStatusLabels[status];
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
      // Keep the customer/admin-facing fallback for non-JSON responses.
    }
    throw new AuthApiError(message, response.status);
  }
  return (await response.json()) as T;
}

export async function getCustomerBookings(page = 1): Promise<CustomerBookingListView> {
  return readJson(
    await authenticatedFetch(`/bookings/me?page=${page}&pageSize=20`),
    'وضعیت رزروها دریافت نشد. دوباره تلاش کنید.',
  );
}

export async function getAdminBookings(
  input: {
    status?: AdminBookingStatus;
    page?: number;
  } = {},
): Promise<AdminBookingListView> {
  const query = new URLSearchParams({
    page: String(input.page ?? 1),
    pageSize: '20',
  });
  if (input.status) query.set('status', input.status);
  return readJson(
    await authenticatedFetch(`/admin/bookings?${query.toString()}`),
    'فهرست رزروها دریافت نشد. دوباره تلاش کنید.',
  );
}

export async function transitionAdminBooking(
  bookingId: string,
  status: AdminBookingStatus,
): Promise<AdminBookingView> {
  return readJson(
    await authenticatedFetch(`/admin/bookings/${encodeURIComponent(bookingId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
    'تغییر وضعیت رزرو انجام نشد.',
  );
}

export async function addAdminBookingNote(
  bookingId: string,
  note: string,
  supplierReference?: string,
): Promise<AdminBookingView> {
  return readJson(
    await authenticatedFetch(`/admin/bookings/${encodeURIComponent(bookingId)}/notes`, {
      method: 'POST',
      body: JSON.stringify({
        note,
        ...(supplierReference ? { supplierReference } : {}),
      }),
    }),
    'ثبت یادداشت هماهنگی انجام نشد.',
  );
}

export async function assignAdminBookingSupplier(
  bookingId: string,
  supplierId: string,
): Promise<AdminBookingView> {
  return readJson(
    await authenticatedFetch(`/admin/bookings/${encodeURIComponent(bookingId)}/supplier`, {
      method: 'PATCH',
      body: JSON.stringify({ supplierId }),
    }),
    'تخصیص تأمین‌کننده انجام نشد.',
  );
}
