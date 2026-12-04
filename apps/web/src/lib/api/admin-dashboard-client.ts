import { AuthApiError, authenticatedFetch } from './auth-client.ts';
import type { CustomerOrderStatus, CustomerPaymentStatus } from './order-client.ts';

export interface AdminDashboardOverview {
  stats: {
    customerCount: number;
    totalProducts: number;
    publishedProducts: number;
    draftProducts: number;
    archivedProducts: number;
    totalOrders: number;
    pendingPaymentOrders: number;
    paidOrders: number;
    pendingBookingConfirmations: number;
  };
  revenueByCurrency: Array<{ currencyCode: string; amount: string }>;
  recentOrders: Array<{
    orderId: string;
    orderReference: string;
    customerName: string;
    createdAt: string;
    status: CustomerOrderStatus;
    paymentStatus: CustomerPaymentStatus | null;
    totalAmount: string;
    currencyCode: string;
  }>;
  recentCustomers: Array<{ id: string; fullName: string; createdAt: string }>;
}

export async function getAdminDashboardOverview(): Promise<AdminDashboardOverview> {
  const response = await authenticatedFetch('/admin/dashboard/overview');
  if (!response.ok) {
    let message = 'نمای کلی مدیریت دریافت نشد. دوباره تلاش کنید.';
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
      // Keep the dashboard-specific fallback for non-JSON responses.
    }
    throw new AuthApiError(message, response.status);
  }
  return (await response.json()) as AdminDashboardOverview;
}
