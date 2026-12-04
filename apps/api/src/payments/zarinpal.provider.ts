import { BadGatewayException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { RuntimeEnvironment } from '../config/environment.js';

type ZarinPalPayload =
  | {
      merchant_id: string;
      amount: bigint;
      currency: 'IRR';
      callback_url: string;
      description: string;
      metadata: { order_id: string };
    }
  | {
      merchant_id: string;
      amount: bigint;
      authority: string;
    };

export interface ZarinPalVerification {
  code: number;
  referenceId: string | null;
  amount: string | null;
}

@Injectable()
export class ZarinPalHttpClient {
  async post(url: string, payload: ZarinPalPayload): Promise<unknown> {
    const body = JSON.stringify({ ...payload, amount: undefined });
    const exactBody = `${body.slice(0, -1)},"amount":${payload.amount.toString(10)}}`;
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: exactBody,
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new ServiceUnavailableException('ارتباط با درگاه پرداخت برقرار نشد.');
    }

    let result: unknown;
    try {
      result = await response.json();
    } catch {
      throw new BadGatewayException('پاسخ درگاه پرداخت قابل‌خواندن نیست.');
    }
    if (!response.ok) {
      throw new BadGatewayException('درگاه پرداخت درخواست را نپذیرفت.');
    }
    return result;
  }
}

@Injectable()
export class ZarinPalProvider {
  private readonly merchantId: string;
  private readonly sandbox: boolean;

  constructor(
    config: ConfigService<RuntimeEnvironment, true>,
    private readonly http: ZarinPalHttpClient,
  ) {
    this.merchantId = config.get('ZARINPAL_MERCHANT_ID', { infer: true }) ?? '';
    this.sandbox = config.get('ZARINPAL_SANDBOX', { infer: true });
  }

  async requestPayment(input: {
    amountInRial: bigint;
    orderId: string;
    orderReference: string;
    callbackUrl: string;
  }): Promise<{ authority: string; redirectUrl: string }> {
    const response = await this.http.post(`${this.apiBase()}/payment/request.json`, {
      merchant_id: this.merchantId,
      amount: input.amountInRial,
      currency: 'IRR',
      callback_url: input.callbackUrl,
      description: `پرداخت سفارش ${input.orderReference}`,
      metadata: { order_id: input.orderId },
    });
    const data = this.data(response);
    const code = this.code(data);
    const authority = data.authority;
    if (
      code !== 100 ||
      typeof authority !== 'string' ||
      !/^[A-Za-z0-9_-]{1,200}$/.test(authority)
    ) {
      throw new BadGatewayException('درگاه نتوانست درخواست پرداخت را ایجاد کند.');
    }
    return {
      authority,
      redirectUrl: this.redirectUrl(authority),
    };
  }

  redirectUrl(authority: string): string {
    return `${this.redirectBase()}/pg/StartPay/${encodeURIComponent(authority)}`;
  }

  async verifyPayment(authority: string, amountInRial: bigint): Promise<ZarinPalVerification> {
    const response = await this.http.post(`${this.apiBase()}/payment/verify.json`, {
      merchant_id: this.merchantId,
      authority,
      amount: amountInRial,
    });
    const data = this.data(response);
    const code = this.code(data);
    const referenceId = data.ref_id;
    const amount = data.amount;
    if (
      (code === 100 || code === 101) &&
      typeof referenceId !== 'number' &&
      typeof referenceId !== 'string'
    ) {
      throw new BadGatewayException('پاسخ تأیید درگاه فاقد شمارهٔ پیگیری است.');
    }
    return {
      code,
      referenceId:
        typeof referenceId === 'number' || typeof referenceId === 'string'
          ? String(referenceId)
          : null,
      amount: typeof amount === 'number' || typeof amount === 'string' ? String(amount) : null,
    };
  }

  private apiBase(): string {
    return this.sandbox
      ? 'https://sandbox.zarinpal.com/pg/v4'
      : 'https://payment.zarinpal.com/pg/v4';
  }

  private redirectBase(): string {
    return this.sandbox ? 'https://sandbox.zarinpal.com' : 'https://payment.zarinpal.com';
  }

  private data(value: unknown): Record<string, unknown> {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new BadGatewayException('ساختار پاسخ درگاه پرداخت معتبر نیست.');
    }
    const data = (value as Record<string, unknown>).data;
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new BadGatewayException('ساختار پاسخ درگاه پرداخت معتبر نیست.');
    }
    return data as Record<string, unknown>;
  }

  private code(data: Record<string, unknown>): number {
    if (typeof data.code !== 'number' || !Number.isInteger(data.code)) {
      throw new BadGatewayException('کد پاسخ درگاه پرداخت معتبر نیست.');
    }
    return data.code;
  }
}
