import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '../generated/prisma/client.js';
import type { RuntimeEnvironment } from '../config/environment.js';
import { paginated, type PaginationQueryDto } from '../common/dto/pagination-query.dto.js';
import { PrismaService } from '../database/prisma.service.js';
import { BookingService } from '../bookings/booking.service.js';
import { ZarinPalProvider } from './zarinpal.provider.js';

const maxBigInt = 9_223_372_036_854_775_807n;
const paymentSelect = {
  id: true,
  orderId: true,
  amount: true,
  currencyCode: true,
  status: true,
  provider: true,
  providerRef: true,
  providerAuthority: true,
  providerAmount: true,
  providerCurrencyCode: true,
  failureCode: true,
  createdAt: true,
  updatedAt: true,
  order: {
    select: {
      id: true,
      userId: true,
      status: true,
      totalAmount: true,
      currencyCode: true,
    },
  },
} satisfies Prisma.PaymentSelect;

type PaymentRecord = Prisma.PaymentGetPayload<{ select: typeof paymentSelect }>;
type CallbackResult = 'success' | 'failed' | 'cancelled' | 'verification_pending' | 'invalid';

@Injectable()
export class PaymentService {
  private readonly enabled: boolean;
  private readonly sandbox: boolean;
  private readonly merchantConfigured: boolean;
  private readonly callbackUrl: string;
  private readonly customerOrigin: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly provider: ZarinPalProvider,
    private readonly bookings: BookingService,
    config: ConfigService<RuntimeEnvironment, true>,
  ) {
    this.enabled = config.get('ZARINPAL_ENABLED', { infer: true });
    this.sandbox = config.get('ZARINPAL_SANDBOX', { infer: true });
    this.merchantConfigured = Boolean(config.get('ZARINPAL_MERCHANT_ID', { infer: true })?.trim());
    this.callbackUrl = config.get('ZARINPAL_CALLBACK_URL', { infer: true }) ?? '';
    this.customerOrigin = config.get('CORS_ORIGINS', { infer: true })[0]!;
  }

  getZarinPalReadiness() {
    const missingSettings = [
      ...(!this.merchantConfigured ? ['ZARINPAL_MERCHANT_ID'] : []),
      ...(!this.callbackUrl ? ['ZARINPAL_CALLBACK_URL'] : []),
    ];
    return {
      ready: this.enabled && missingSettings.length === 0,
      enabled: this.enabled,
      sandbox: this.sandbox,
      missingSettings,
      callbackReachability: 'not_checked' as const,
    };
  }

  async initiateOrderPayment(userId: string, orderId: string) {
    this.assertEnabled();
    const prepared = await this.prisma.$transaction(async (transaction) => {
      const locked = await transaction.$queryRaw<Array<{ id: string }>>(
        Prisma.sql`SELECT "id" FROM "Order" WHERE "id" = ${orderId}::uuid AND "userId" = ${userId}::uuid FOR UPDATE`,
      );
      if (locked.length === 0) throw new NotFoundException('سفارش پیدا نشد.');

      const order = await transaction.order.findUniqueOrThrow({
        where: { id: orderId },
        select: { id: true, userId: true, status: true, totalAmount: true, currencyCode: true },
      });
      if (order.userId !== userId) throw new NotFoundException('سفارش پیدا نشد.');
      if (order.status !== 'PENDING') {
        throw new ConflictException('این سفارش در وضعیت قابل پرداخت نیست.');
      }
      if (order.currencyCode.trim().toUpperCase() !== 'TOM') {
        throw new BadRequestException('درگاه زرین‌پال فقط برای سفارش‌های تومانی فعال است.');
      }
      if (order.totalAmount <= 0n) {
        throw new BadRequestException('مبلغ سفارش برای پرداخت معتبر نیست.');
      }

      const amountInRial = order.totalAmount * 10n;
      if (amountInRial > maxBigInt) {
        throw new BadRequestException('مبلغ سفارش از محدودهٔ درگاه پرداخت بیشتر است.');
      }

      const pending = await transaction.payment.findFirst({
        where: { orderId, provider: 'ZARINPAL', status: 'PENDING' },
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        select: {
          id: true,
          providerAuthority: true,
          amount: true,
          currencyCode: true,
          providerAmount: true,
          providerCurrencyCode: true,
        },
      });
      if (pending?.providerAuthority) {
        if (
          this.validStoredGatewayAmount({
            ...pending,
            order: { totalAmount: order.totalAmount, currencyCode: order.currencyCode },
          }) === null
        ) {
          throw new ConflictException('مبلغ پرداخت با مبلغ سفارش مطابقت ندارد.');
        }
        return {
          paymentId: pending.id,
          amount: order.totalAmount,
          authority: pending.providerAuthority,
          orderId: order.id,
          shouldRequest: false,
        };
      }
      if (pending) {
        throw new ConflictException('درخواست پرداخت این سفارش در حال آماده‌سازی است.');
      }

      const payment = await transaction.payment.create({
        data: {
          orderId,
          amount: order.totalAmount,
          currencyCode: 'TOM',
          status: 'PENDING',
          provider: 'ZARINPAL',
          providerAmount: amountInRial,
          providerCurrencyCode: 'IRR',
        },
        select: { id: true },
      });
      return {
        paymentId: payment.id,
        amount: order.totalAmount,
        authority: null,
        orderId: order.id,
        shouldRequest: true,
      };
    });

    if (!prepared.shouldRequest && prepared.authority) {
      return {
        paymentId: prepared.paymentId,
        orderReference: prepared.orderId.toUpperCase(),
        amount: prepared.amount.toString(10),
        currencyCode: 'TOM',
        redirectUrl: this.provider.redirectUrl(prepared.authority),
      };
    }

    const callback = new URL(this.callbackUrl);
    callback.searchParams.set('paymentId', prepared.paymentId);
    let gatewayRequest: { authority: string; redirectUrl: string };
    try {
      gatewayRequest = await this.provider.requestPayment({
        amountInRial: prepared.amount * 10n,
        orderId: prepared.orderId,
        orderReference: prepared.orderId.toUpperCase(),
        callbackUrl: callback.toString(),
      });
    } catch (error) {
      await this.prisma.payment.updateMany({
        where: { id: prepared.paymentId, status: 'PENDING', providerAuthority: null },
        data: { status: 'FAILED', failureCode: 'REQUEST_FAILED' },
      });
      throw error;
    }

    await this.prisma.payment.update({
      where: { id: prepared.paymentId },
      data: { providerAuthority: gatewayRequest.authority },
    });
    return {
      paymentId: prepared.paymentId,
      orderReference: prepared.orderId.toUpperCase(),
      amount: prepared.amount.toString(10),
      currencyCode: 'TOM',
      redirectUrl: gatewayRequest.redirectUrl,
    };
  }

  async handleCallback(input: {
    paymentId: string | undefined;
    authority: string | undefined;
    status: string | undefined;
  }): Promise<{ status: CallbackResult; paymentId: string | null }> {
    this.assertEnabled();
    if (
      !input.paymentId ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        input.paymentId,
      ) ||
      !input.authority ||
      !/^[A-Za-z0-9_-]{1,200}$/.test(input.authority) ||
      (input.status !== 'OK' && input.status !== 'NOK')
    ) {
      return { status: 'invalid', paymentId: null };
    }

    const payment = await this.prisma.payment.findFirst({
      where: {
        id: input.paymentId,
        provider: 'ZARINPAL',
        providerAuthority: input.authority,
      },
      select: paymentSelect,
    });
    if (!payment) return { status: 'invalid', paymentId: null };
    if (payment.status === 'SUCCEEDED') {
      return { status: 'success', paymentId: payment.id };
    }

    if (input.status !== 'OK') {
      const result = await this.markUnsuccessful(payment, 'CUSTOMER_CANCELLED');
      return {
        status: result === 'success' ? 'success' : 'cancelled',
        paymentId: payment.id,
      };
    }

    const amountInRial = this.validStoredGatewayAmount(payment);
    if (amountInRial === null) {
      await this.markUnsuccessful(payment, 'AMOUNT_MISMATCH');
      return { status: 'failed', paymentId: payment.id };
    }

    let verification: Awaited<ReturnType<ZarinPalProvider['verifyPayment']>>;
    try {
      verification = await this.provider.verifyPayment(input.authority, amountInRial);
    } catch (error) {
      if (error instanceof ServiceUnavailableException || error instanceof BadGatewayException) {
        return { status: 'verification_pending', paymentId: payment.id };
      }
      throw error;
    }

    if (
      (verification.code !== 100 && verification.code !== 101) ||
      !verification.referenceId ||
      (verification.amount !== null && verification.amount !== amountInRial.toString(10))
    ) {
      await this.markUnsuccessful(payment, 'VERIFICATION_FAILED');
      return { status: 'failed', paymentId: payment.id };
    }

    const settled = await this.prisma.$transaction(async (transaction) => {
      const locked = await transaction.$queryRaw<Array<{ id: string }>>(
        Prisma.sql`SELECT "id" FROM "Payment" WHERE "id" = ${payment.id}::uuid FOR UPDATE`,
      );
      if (locked.length === 0) return false;
      const current = await transaction.payment.findUniqueOrThrow({
        where: { id: payment.id },
        select: paymentSelect,
      });
      if (
        current.providerAuthority !== input.authority ||
        current.orderId !== payment.orderId ||
        this.validStoredGatewayAmount(current) !== amountInRial
      ) {
        return false;
      }
      if (current.status === 'SUCCEEDED') return true;
      if (current.status === 'REFUNDED') return false;

      await transaction.payment.update({
        where: { id: current.id },
        data: {
          status: 'SUCCEEDED',
          providerRef: verification.referenceId,
          failureCode: null,
        },
      });

      if (current.order.status === 'PENDING') {
        await transaction.order.update({
          where: { id: current.orderId },
          data: { status: 'CONFIRMED' },
        });
        await transaction.orderEvent.create({
          data: {
            orderId: current.orderId,
            type: 'STATUS_CHANGED',
            previousStatus: 'PENDING',
            newStatus: 'CONFIRMED',
            note: 'Order confirmed after server-side payment verification.',
          },
        });
      }
      if (current.order.status === 'PENDING' || current.order.status === 'CONFIRMED') {
        await this.bookings.ensureBookingsForOrder(transaction, current.orderId);
      }
      return true;
    });

    return {
      status: settled ? 'success' : 'failed',
      paymentId: payment.id,
    };
  }

  async listCustomerPayments(userId: string, query: PaginationQueryDto) {
    const where: Prisma.PaymentWhereInput = { order: { is: { userId } } };
    const [payments, total] = await this.prisma.$transaction([
      this.prisma.payment.findMany({
        where,
        select: paymentSelect,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.payment.count({ where }),
    ]);
    return paginated(
      payments.map((payment) => this.toCustomerPayment(payment)),
      total,
      query.page,
      query.pageSize,
    );
  }

  async getCustomerPayment(userId: string, paymentId: string) {
    const payment = await this.prisma.payment.findFirst({
      where: { id: paymentId, order: { is: { userId } } },
      select: paymentSelect,
    });
    if (!payment) throw new NotFoundException('پرداخت پیدا نشد.');
    return this.toCustomerPayment(payment);
  }

  async retryCustomerVerification(userId: string, paymentId: string) {
    const payment = await this.prisma.payment.findFirst({
      where: { id: paymentId, order: { is: { userId } } },
      select: { id: true, status: true, providerAuthority: true },
    });
    if (!payment) throw new NotFoundException('پرداخت پیدا نشد.');
    if (payment.status === 'SUCCEEDED') {
      return { status: 'success' as const, paymentId };
    }
    if (payment.status !== 'PENDING' || !payment.providerAuthority) {
      return { status: 'failed' as const, paymentId };
    }
    return this.handleCallback({
      paymentId,
      authority: payment.providerAuthority,
      status: 'OK',
    });
  }

  getCustomerResultUrl(result: CallbackResult, paymentId: string | null): string {
    const url = new URL('/account/payments/result', this.customerOrigin);
    url.searchParams.set('status', result);
    if (paymentId) url.searchParams.set('paymentId', paymentId);
    return url.toString();
  }

  private async markUnsuccessful(
    payment: PaymentRecord,
    failureCode: string,
  ): Promise<'success' | 'failed'> {
    return this.prisma.$transaction(async (transaction) => {
      const locked = await transaction.$queryRaw<Array<{ id: string }>>(
        Prisma.sql`SELECT "id" FROM "Payment" WHERE "id" = ${payment.id}::uuid FOR UPDATE`,
      );
      if (locked.length === 0) return 'failed';
      const current = await transaction.payment.findUniqueOrThrow({
        where: { id: payment.id },
        select: { status: true, providerAuthority: true },
      });
      if (current.providerAuthority !== payment.providerAuthority) return 'failed';
      if (current.status === 'SUCCEEDED') return 'success';
      if (current.status !== 'REFUNDED') {
        await transaction.payment.update({
          where: { id: payment.id },
          data: { status: 'FAILED', failureCode },
        });
      }
      return 'failed';
    });
  }

  private validStoredGatewayAmount(payment: {
    amount: bigint;
    currencyCode: string;
    providerAmount: bigint | null;
    providerCurrencyCode: string | null;
    order: { totalAmount: bigint; currencyCode: string };
  }): bigint | null {
    if (
      payment.currencyCode.trim().toUpperCase() !== 'TOM' ||
      payment.order.currencyCode.trim().toUpperCase() !== 'TOM' ||
      payment.order.totalAmount !== payment.amount ||
      payment.providerCurrencyCode?.trim().toUpperCase() !== 'IRR' ||
      payment.amount <= 0n ||
      payment.amount * 10n > maxBigInt ||
      payment.providerAmount !== payment.amount * 10n
    ) {
      return null;
    }
    return payment.providerAmount;
  }

  private toCustomerPayment(payment: PaymentRecord) {
    return {
      id: payment.id,
      orderId: payment.orderId,
      orderReference: payment.orderId.toUpperCase(),
      orderStatus: payment.order.status,
      status: payment.status,
      amount: payment.amount.toString(10),
      currencyCode: payment.currencyCode.trim(),
      provider: payment.provider,
      providerReference: payment.status === 'SUCCEEDED' ? payment.providerRef : null,
      failureCode: payment.failureCode,
      createdAt: payment.createdAt,
      updatedAt: payment.updatedAt,
    };
  }

  private assertEnabled(): void {
    if (!this.enabled || !this.callbackUrl) {
      throw new ServiceUnavailableException('درگاه زرین‌پال پیکربندی نشده است.');
    }
  }
}
