import { AuthApiError, authenticatedFetch } from './auth-client.ts';

export type CustomerPaymentStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'REFUNDED';

export type CustomerPaymentFailure =
  | 'REQUEST_FAILED'
  | 'CUSTOMER_CANCELLED'
  | 'INVALID_CALLBACK'
  | 'AMOUNT_MISMATCH'
  | 'VERIFICATION_FAILED';

export interface CustomerPaymentView {
  id: string;
  orderId: string;
  orderReference: string;
  orderStatus: string;
  status: CustomerPaymentStatus;
  amount: string;
  currencyCode: string;
  provider: string;
  providerReference: string | null;
  failureCode: CustomerPaymentFailure | string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerPaymentsView {
  data: CustomerPaymentView[];
  pagination: { page: number; pageSize: number; total: number; pageCount: number };
}

export interface PaymentInitiationView {
  paymentId: string;
  orderReference: string;
  amount: string;
  currencyCode: string;
  redirectUrl: string;
}

export interface ZarinPalReadinessView {
  ready: boolean;
  enabled: boolean;
  sandbox: boolean;
  missingSettings: string[];
  callbackReachability: 'not_checked';
}

export type PaymentVerificationResult = {
  status: 'success' | 'failed' | 'cancelled' | 'verification_pending' | 'invalid';
  paymentId: string | null;
};

const gatewayHosts = new Set(['sandbox.zarinpal.com', 'payment.zarinpal.com']);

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

export async function initiateOrderPayment(orderId: string): Promise<PaymentInitiationView> {
  return readJson(
    await authenticatedFetch(`/payments/orders/${encodeURIComponent(orderId)}/zarinpal`, {
      method: 'POST',
    }),
    'درخواست پرداخت آغاز نشد. دوباره تلاش کنید.',
  );
}

export async function getZarinPalReadiness(): Promise<ZarinPalReadinessView> {
  return readJson(
    await authenticatedFetch('/payments/zarinpal/readiness'),
    'وضعیت آمادگی درگاه دریافت نشد.',
  );
}

export async function getCustomerPayment(paymentId: string): Promise<CustomerPaymentView> {
  return readJson(
    await authenticatedFetch(`/payments/${encodeURIComponent(paymentId)}`),
    'وضعیت پرداخت دریافت نشد. دوباره تلاش کنید.',
  );
}

export async function retryCustomerPaymentVerification(
  paymentId: string,
): Promise<PaymentVerificationResult> {
  return readJson(
    await authenticatedFetch(`/payments/${encodeURIComponent(paymentId)}/verify`, {
      method: 'POST',
    }),
    'بررسی پرداخت انجام نشد. دوباره تلاش کنید.',
  );
}

export async function listCustomerPayments(page = 1): Promise<CustomerPaymentsView> {
  const query = new URLSearchParams({ page: String(page), pageSize: '20' });
  return readJson(
    await authenticatedFetch(`/payments/me?${query.toString()}`),
    'سوابق پرداخت دریافت نشد. دوباره تلاش کنید.',
  );
}

export const customerPaymentStatusLabels: Record<CustomerPaymentStatus, string> = {
  PENDING: 'در انتظار تأیید پرداخت',
  SUCCEEDED: 'پرداخت تأیید شده',
  FAILED: 'پرداخت ناموفق یا لغوشده',
  REFUNDED: 'مسترد شده',
};

export function customerPaymentFailureLabel(
  failureCode: CustomerPaymentFailure | string | null,
): string | null {
  if (!failureCode) return null;
  const labels: Record<CustomerPaymentFailure, string> = {
    REQUEST_FAILED: 'درخواست پرداخت به درگاه تکمیل نشد.',
    CUSTOMER_CANCELLED: 'پرداخت توسط شما لغو شد.',
    INVALID_CALLBACK: 'پاسخ بازگشتی درگاه معتبر نبود.',
    AMOUNT_MISMATCH: 'مبلغ پرداخت با سفارش مطابقت نداشت.',
    VERIFICATION_FAILED: 'درگاه پرداخت را تأیید نکرد.',
  };
  return failureCode in labels
    ? labels[failureCode as CustomerPaymentFailure]
    : 'وضعیت نامشخص پرداخت؛ برای بررسی با پشتیبانی تماس بگیرید.';
}

export function safeZarinPalRedirectUrl(redirectUrl: string): string {
  const url = new URL(redirectUrl);
  if (
    url.protocol !== 'https:' ||
    !gatewayHosts.has(url.hostname) ||
    url.username ||
    url.password ||
    url.port ||
    url.search ||
    url.hash ||
    !/^\/pg\/StartPay\/[A-Za-z0-9_-]+$/.test(url.pathname)
  ) {
    throw new Error('نشانی بازگشت از درگاه معتبر نیست.');
  }
  return url.toString();
}
