import { createHash } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import type { OrderStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../database/prisma.service.js';
import { BookingService } from '../bookings/booking.service.js';
import { toPublicOrderProductSnapshot } from '../orders/product-snapshot.js';
import { cartProductSelect, unavailableProductReason } from '../cart/cart-product.js';
import { paginated, type PaginationQueryDto } from '../common/dto/pagination-query.dto.js';
import type { CreateCheckoutDto } from './dto/create-checkout.dto.js';

const maxBigInt = 9_223_372_036_854_775_807n;

const checkoutOrderSelect = {
  id: true,
  status: true,
  totalAmount: true,
  currencyCode: true,
  createdAt: true,
  items: {
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      productType: true,
      productTitleSnapshot: true,
      quantity: true,
      unitPriceAmount: true,
      currencyCode: true,
      lineTotalAmount: true,
      bookings: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          status: true,
          guestCount: true,
          serviceSnapshot: true,
        },
      },
    },
  },
} satisfies Prisma.OrderSelect;

const customerOrderSelect = {
  id: true,
  status: true,
  totalAmount: true,
  currencyCode: true,
  createdAt: true,
  items: {
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      productType: true,
      productTitleSnapshot: true,
      productSnapshot: true,
      quantity: true,
      unitPriceAmount: true,
      currencyCode: true,
      lineTotalAmount: true,
      bookings: {
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          status: true,
          guestCount: true,
          serviceSnapshot: true,
        },
      },
    },
  },
  payments: {
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    select: {
      id: true,
      status: true,
      amount: true,
      currencyCode: true,
      createdAt: true,
    },
  },
  cancellationRequests: {
    orderBy: [{ requestedAt: 'desc' }, { id: 'asc' }],
    select: {
      id: true,
      status: true,
      reason: true,
      requestedAt: true,
      decidedAt: true,
    },
  },
} satisfies Prisma.OrderSelect;

export type CheckoutOrder = Prisma.OrderGetPayload<{ select: typeof checkoutOrderSelect }>;
type CustomerOrder = Prisma.OrderGetPayload<{ select: typeof customerOrderSelect }>;

@Injectable()
export class CheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bookings: BookingService,
  ) {}

  async createOrder(userId: string, idempotencyKey: string | undefined, input: CreateCheckoutDto) {
    if (!idempotencyKey || !/^[\x21-\x7e]{8,128}$/.test(idempotencyKey)) {
      throw new BadRequestException('یک کلید معتبر Idempotency-Key برای ثبت سفارش لازم است.');
    }
    const requestHash = this.hashRequest(input);
    try {
      const order = await this.prisma.$transaction(async (transaction) => {
        const cart = await transaction.cart.upsert({
          where: { userId },
          update: {},
          create: { userId },
          select: { id: true },
        });

        await transaction.$queryRaw<Array<{ id: string }>>(
          Prisma.sql`SELECT "id" FROM "Cart" WHERE "id" = ${cart.id}::uuid FOR UPDATE`,
        );

        const previous = await transaction.checkoutRequest.findUnique({
          where: { userId_idempotencyKey: { userId, idempotencyKey } },
          select: { requestHash: true, order: { select: { id: true } } },
        });
        if (previous) {
          if (previous.requestHash !== requestHash) {
            throw new ConflictException(
              'این کلید ثبت سفارش قبلاً برای انتخاب دیگری استفاده شده است.',
            );
          }
          return transaction.order.findUniqueOrThrow({
            where: { id: previous.order.id },
            select: checkoutOrderSelect,
          });
        }

        const cartItems = await transaction.cartItem.findMany({
          where: { cartId: cart.id },
          orderBy: { createdAt: 'asc' },
          include: { product: { select: cartProductSelect } },
        });
        if (cartItems.length === 0) {
          throw new BadRequestException('سبد خرید خالی است.');
        }

        this.assertReviewedCartMatches(input, cartItems);

        let currencyCode: string | undefined;
        let totalAmount = 0n;
        const orderItems = cartItems.map((item) => {
          if (!item.product) throw new BadRequestException('یکی از محصولات سبد دیگر وجود ندارد.');
          const product = item.product;
          const unavailableReason = unavailableProductReason(product);
          if (unavailableReason) {
            throw new BadRequestException(`${product.title}: ${unavailableReason}`);
          }
          if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) {
            throw new BadRequestException('تعداد مسافران باید بین ۱ تا ۹۹ نفر باشد.');
          }
          if (product.sellingPriceAmount < 0n) {
            throw new BadRequestException('قیمت یکی از محصولات معتبر نیست.');
          }

          const itemCurrency = product.sellingCurrencyCode.trim().toUpperCase();
          if (!/^[A-Z]{3}$/.test(itemCurrency)) {
            throw new BadRequestException('واحد پول یکی از محصولات معتبر نیست.');
          }
          if (currencyCode !== undefined && currencyCode !== itemCurrency) {
            throw new BadRequestException(
              'سبد خرید شامل ارزهای متفاوت است؛ برای ثبت سفارش، موارد را با ارز یکسان انتخاب کنید.',
            );
          }
          currencyCode = itemCurrency;

          const lineTotalAmount = product.sellingPriceAmount * BigInt(item.quantity);
          if (lineTotalAmount > maxBigInt || totalAmount + lineTotalAmount > maxBigInt) {
            throw new BadRequestException('جمع سفارش از محدودهٔ قابل ذخیره‌سازی بیشتر است.');
          }
          totalAmount += lineTotalAmount;

          return {
            productId: product.id,
            productType: product.type,
            productTitleSnapshot: product.title,
            productSnapshot: this.productSnapshot(product),
            quantity: item.quantity,
            unitPriceAmount: product.sellingPriceAmount,
            supplierCostAmount: product.supplierCostAmount,
            supplierCostCurrencyCode: product.supplierCostCurrency?.trim().toUpperCase() ?? null,
            currencyCode: itemCurrency,
            lineTotalAmount,
          };
        });

        if (currencyCode === undefined) {
          throw new BadRequestException('سبد خرید شامل محصول قابل‌سفارش نیست.');
        }

        const createdOrder = await transaction.order.create({
          data: {
            user: { connect: { id: userId } },
            status: 'PENDING',
            totalAmount,
            currencyCode,
            items: {
              create: orderItems.map(({ productId, ...item }) => ({
                ...item,
                product: { connect: { id: productId } },
              })),
            },
          },
          select: checkoutOrderSelect,
        });

        await transaction.checkoutRequest.create({
          data: {
            user: { connect: { id: userId } },
            order: { connect: { id: createdOrder.id } },
            idempotencyKey,
            requestHash,
          },
        });

        const removed = await transaction.cartItem.deleteMany({ where: { cartId: cart.id } });
        if (removed.count !== cartItems.length) {
          throw new ConflictException('سبد خرید هم‌زمان تغییر کرد؛ لطفاً آن را تازه‌سازی کنید.');
        }

        return transaction.order.findUniqueOrThrow({
          where: { id: createdOrder.id },
          select: checkoutOrderSelect,
        });
      });

      return this.toResponse(order);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const previous = await this.prisma.checkoutRequest.findUnique({
          where: { userId_idempotencyKey: { userId, idempotencyKey } },
          include: { order: { select: checkoutOrderSelect } },
        });
        if (previous) {
          if (previous.requestHash !== requestHash) {
            throw new ConflictException(
              'این کلید ثبت سفارش قبلاً برای انتخاب دیگری استفاده شده است.',
            );
          }
          return this.toResponse(previous.order);
        }
      }
      throw error;
    }
  }

  async listCustomerOrders(userId: string, query: PaginationQueryDto & { status?: OrderStatus }) {
    const where: Prisma.OrderWhereInput = {
      userId,
      ...(query.status ? { status: query.status } : {}),
    };
    const [orders, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        select: customerOrderSelect,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.order.count({ where }),
    ]);

    return paginated(
      orders.map((order) => this.toCustomerResponse(order)),
      total,
      query.page,
      query.pageSize,
    );
  }

  async getCustomerOrder(userId: string, orderReference: string) {
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        orderReference,
      )
    ) {
      throw new NotFoundException('سفارش پیدا نشد.');
    }

    const order = await this.prisma.order.findFirst({
      where: { id: orderReference.toLowerCase(), userId },
      select: customerOrderSelect,
    });
    if (!order) throw new NotFoundException('سفارش پیدا نشد.');
    return this.toCustomerResponse(order);
  }

  private hashRequest(input: CreateCheckoutDto): string {
    const itemIds = new Set<string>();
    const canonical = input.items
      .map(({ cartItemId, quantity }) => {
        if (itemIds.has(cartItemId)) {
          throw new BadRequestException('هر مورد سبد باید فقط یک‌بار در درخواست ثبت شود.');
        }
        itemIds.add(cartItemId);
        return { cartItemId, quantity };
      })
      .sort((left, right) => left.cartItemId.localeCompare(right.cartItemId));
    return createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
  }

  private assertReviewedCartMatches(
    input: CreateCheckoutDto,
    cartItems: Array<{ id: string; quantity: number }>,
  ): void {
    const storedQuantities = new Map(cartItems.map(({ id, quantity }) => [id, quantity]));
    if (
      input.items.length !== cartItems.length ||
      input.items.some((requested) => {
        return storedQuantities.get(requested.cartItemId) !== requested.quantity;
      })
    ) {
      throw new ConflictException(
        'سبد خرید پس از بازبینی تغییر کرده است؛ لطفاً آن را تازه‌سازی کنید.',
      );
    }
  }

  private productSnapshot(
    product: Prisma.ProductGetPayload<{ select: typeof cartProductSelect }>,
  ): Prisma.InputJsonObject {
    const destinations =
      product.type === 'TRIP_PACKAGE'
        ? (product.travelPackage?.destinations.map(({ destination }) => destination) ?? [])
        : product.destinations.map(({ destination }) => destination);
    return {
      productId: product.id,
      type: product.type,
      title: product.title,
      slug: product.slug,
      description: product.description,
      provider: {
        id: product.provider.id,
        displayName: product.provider.displayName,
      },
      images: product.images.map(({ imageUrl, altText }) => ({ imageUrl, altText })),
      destinations: destinations.map(({ id, name, slug }) => ({ id, name, slug })),
      tripPackage:
        product.type === 'TRIP_PACKAGE' && product.travelPackage
          ? {
              durationDays: product.travelPackage.durationDays,
              includedServices: product.travelPackage.includedServices,
              excludedServices: product.travelPackage.excludedServices,
              itinerary: product.travelPackage.itinerary.map((day) => ({
                dayNumber: day.dayNumber,
                title: day.title,
                description: day.description,
              })),
              components: product.travelPackage.components.map((component) => ({
                componentType: component.componentType,
                title: component.title,
                description: component.description,
                position: component.position,
                quantity: component.quantity,
                isIncluded: component.isIncluded,
                sellingAmount: component.sellingAmount.toString(10),
                sellingCurrencyCode: component.sellingCurrencyCode.trim(),
                provider: component.provider
                  ? {
                      id: component.provider.id,
                      displayName: component.provider.displayName,
                    }
                  : null,
              })),
            }
          : null,
      flight:
        product.type === 'FLIGHT' && product.flight
          ? {
              airline: product.flight.airline,
              flightNumber: product.flight.flightNumber,
              originCode: product.flight.originCode.trim(),
              destinationCode: product.flight.destinationCode.trim(),
              departureAt: product.flight.departureAt?.toISOString() ?? null,
              arrivalAt: product.flight.arrivalAt?.toISOString() ?? null,
              durationMinutes: product.flight.durationMinutes,
              cabinClass: product.flight.cabinClass,
              baggageInformation: product.flight.baggageInformation,
            }
          : null,
      accommodation:
        product.type === 'ACCOMMODATION' && product.accommodation
          ? {
              propertyName: product.accommodation.propertyName,
              lodgingType: product.accommodation.lodgingType,
              starRating: product.accommodation.starRating,
              guestCapacity: product.accommodation.guestCapacity,
              checkInTime: product.accommodation.checkInTime,
              checkOutTime: product.accommodation.checkOutTime,
              amenities: product.accommodation.amenities,
            }
          : null,
      activity:
        product.type === 'ACTIVITY' && product.activity
          ? {
              activityType: product.activity.activityType,
              durationMinutes: product.activity.durationMinutes,
              meetingLocation: product.activity.meetingLocation,
              includedServices: product.activity.includedServices,
              excludedServices: product.activity.excludedServices,
            }
          : null,
    };
  }

  private toResponse(order: CheckoutOrder) {
    return {
      orderId: order.id,
      orderReference: order.id.toUpperCase(),
      status: order.status,
      totalAmount: order.totalAmount.toString(10),
      currencyCode: order.currencyCode.trim(),
      createdAt: order.createdAt,
      items: order.items.map((item) => ({
        id: item.id,
        type: item.productType,
        title: item.productTitleSnapshot,
        quantity: item.quantity,
        unitPriceAmount: item.unitPriceAmount.toString(10),
        currencyCode: item.currencyCode.trim(),
        lineTotalAmount: item.lineTotalAmount.toString(10),
      })),
      bookings: order.items.flatMap((item) => this.customerBookingSummary(item)),
    };
  }

  private toCustomerResponse(order: CustomerOrder) {
    const bookings = order.items.flatMap((item) =>
      item.bookings.map((booking) => this.bookings.toCustomerStatus(booking.status)),
    );
    const distinctBookingStatuses = [...new Set(bookings)];
    const bookingProgress =
      distinctBookingStatuses.length === 0
        ? 'NONE'
        : distinctBookingStatuses.length === 1
          ? distinctBookingStatuses[0]
          : 'MIXED';

    return {
      orderId: order.id,
      orderReference: order.id.toUpperCase(),
      status: order.status,
      createdAt: order.createdAt,
      totalAmount: order.totalAmount.toString(10),
      currencyCode: order.currencyCode.trim(),
      paymentStatus: order.payments[0]?.status ?? null,
      bookingProgress,
      payments: order.payments.map((payment) => ({
        id: payment.id,
        status: payment.status,
        amount: payment.amount.toString(10),
        currencyCode: payment.currencyCode.trim(),
        createdAt: payment.createdAt,
      })),
      cancellationRequests: order.cancellationRequests.map((request) => ({
        id: request.id,
        status: request.status,
        reason: request.reason,
        requestedAt: request.requestedAt,
        decidedAt: request.decidedAt,
      })),
      items: order.items.map((item) => ({
        id: item.id,
        type: item.productType,
        title: item.productTitleSnapshot,
        quantity: item.quantity,
        unitPriceAmount: item.unitPriceAmount.toString(10),
        currencyCode: item.currencyCode.trim(),
        lineTotalAmount: item.lineTotalAmount.toString(10),
        productSnapshot: toPublicOrderProductSnapshot(item.productSnapshot),
        bookings: this.customerBookingSummary(item),
      })),
    };
  }

  private customerBookingSummary(item: {
    id: string;
    productTitleSnapshot: string;
    quantity: number;
    bookings: Array<{
      status: Parameters<BookingService['toCustomerStatus']>[0];
      serviceSnapshot?: Prisma.JsonValue | null;
    }>;
  }) {
    if (item.bookings.length === 0) return [];
    const statuses = [
      ...new Set(item.bookings.map(({ status }) => this.bookings.toCustomerStatus(status))),
    ];
    const serviceLabels = [
      ...new Set(
        item.bookings.flatMap(({ serviceSnapshot }) =>
          this.bookingServiceLabels(serviceSnapshot ?? null),
        ),
      ),
    ];
    return [
      {
        id: item.id,
        groupNumber: 1,
        status: statuses.length === 1 ? statuses[0]! : 'MIXED',
        productTitle: item.productTitleSnapshot,
        participantCount: item.quantity,
        serviceLabels,
      },
    ];
  }

  private bookingServiceLabels(snapshot: Prisma.JsonValue | null): string[] {
    const service = this.asRecord(snapshot);
    const components = this.asRecordArray(service?.components);
    return components
      .map((component) => component.title)
      .filter((title): title is string => typeof title === 'string');
  }

  private snapshotArray(value: unknown): unknown[] {
    return Array.isArray(value) ? value : [];
  }

  private asRecord(value: unknown): Record<string, unknown> | null {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  }

  private asRecordArray(value: unknown): Array<Record<string, unknown>> {
    return this.snapshotArray(value).flatMap((item) => {
      const record = this.asRecord(item);
      return record ? [record] : [];
    });
  }
}
