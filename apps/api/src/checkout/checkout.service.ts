import { createHash } from 'node:crypto';
import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../database/prisma.service.js';
import { cartProductSelect, unavailableProductReason } from '../cart/cart-product.js';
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
    },
  },
} satisfies Prisma.OrderSelect;

export type CheckoutOrder = Prisma.OrderGetPayload<{ select: typeof checkoutOrderSelect }>;

@Injectable()
export class CheckoutService {
  constructor(private readonly prisma: PrismaService) {}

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
          include: { order: { select: checkoutOrderSelect } },
        });
        if (previous) {
          if (previous.requestHash !== requestHash) {
            throw new ConflictException(
              'این کلید ثبت سفارش قبلاً برای انتخاب دیگری استفاده شده است.',
            );
          }
          return previous.order;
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
          if (!['TRIP_PACKAGE', 'FLIGHT'].includes(product.type)) {
            throw new BadRequestException(
              'این نوع محصول در حال حاضر برای ثبت سفارش پشتیبانی نمی‌شود.',
            );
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

        return createdOrder;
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
    };
  }
}
