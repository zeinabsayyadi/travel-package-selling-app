import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../database/prisma.service.js';
import { cartProductSelect, unavailableProductReason, type CartProduct } from './cart-product.js';

const cartInclude = {
  items: {
    orderBy: { createdAt: 'asc' },
    include: { product: { select: cartProductSelect } },
  },
} satisfies Prisma.CartInclude;

@Injectable()
export class CartService {
  constructor(private readonly prisma: PrismaService) {}

  async getCurrentCart(userId: string) {
    const cart = await this.getOrCreateCart(userId);
    const current = await this.prisma.cart.findUnique({
      where: { id: cart.id },
      include: cartInclude,
    });
    if (!current) throw new NotFoundException('Cart not found.');
    return this.toResponse(current);
  }

  async addItem(userId: string, productId: string, quantity: number) {
    const cart = await this.getOrCreateCart(userId);
    await this.prisma.$transaction(async (transaction) => {
      await transaction.cart.update({ where: { id: cart.id }, data: { updatedAt: new Date() } });
      const product = await transaction.product.findUnique({
        where: { id: productId },
        select: cartProductSelect,
      });
      if (!product) throw new NotFoundException('Product not found.');
      this.assertPurchasable(product);

      const existing = await transaction.cartItem.findUnique({
        where: { cartId_productId: { cartId: cart.id, productId } },
        select: { id: true, quantity: true },
      });
      const nextQuantity = (existing?.quantity ?? 0) + quantity;
      if (nextQuantity > 99) {
        throw new BadRequestException('Cart item quantity cannot exceed 99.');
      }
      if (existing) {
        await transaction.cartItem.update({
          where: { id: existing.id },
          data: { quantity: nextQuantity },
        });
      } else {
        await transaction.cartItem.create({
          data: { cartId: cart.id, productId, quantity },
        });
      }
    });
    return this.getCurrentCart(userId);
  }

  async updateItem(userId: string, itemId: string, quantity: number) {
    const cart = await this.prisma.cart.findUnique({
      where: { userId },
      select: { id: true },
    });
    if (!cart) throw new NotFoundException('Cart item not found.');

    await this.prisma.$transaction(async (transaction) => {
      await transaction.cart.update({ where: { id: cart.id }, data: { updatedAt: new Date() } });
      const item = await transaction.cartItem.findFirst({
        where: { id: itemId, cartId: cart.id },
        select: { id: true, product: { select: cartProductSelect } },
      });
      if (!item) throw new NotFoundException('Cart item not found.');
      this.assertPurchasable(item.product);
      await transaction.cartItem.update({ where: { id: item.id }, data: { quantity } });
    });
    return this.getCurrentCart(userId);
  }

  async removeItem(userId: string, itemId: string): Promise<{ success: true }> {
    const deleted = await this.prisma.$transaction(async (transaction) => {
      const cart = await transaction.cart.findUnique({ where: { userId }, select: { id: true } });
      if (!cart) return 0;
      await transaction.cart.update({ where: { id: cart.id }, data: { updatedAt: new Date() } });
      const result = await transaction.cartItem.deleteMany({
        where: { id: itemId, cartId: cart.id },
      });
      return result.count;
    });
    if (deleted !== 1) throw new NotFoundException('Cart item not found.');
    return { success: true };
  }

  async clearCart(userId: string): Promise<{ success: true }> {
    await this.prisma.$transaction(async (transaction) => {
      const cart = await transaction.cart.findUnique({ where: { userId }, select: { id: true } });
      if (!cart) return;
      await transaction.cart.update({ where: { id: cart.id }, data: { updatedAt: new Date() } });
      await transaction.cartItem.deleteMany({ where: { cartId: cart.id } });
    });
    return { success: true };
  }

  private async getOrCreateCart(userId: string) {
    return this.prisma.cart.upsert({
      where: { userId },
      update: {},
      create: { userId },
      select: { id: true },
    });
  }

  private assertPurchasable(product: CartProduct): void {
    const reason = unavailableProductReason(product);
    if (reason) throw new BadRequestException(reason);
  }

  private toResponse(cart: Prisma.CartGetPayload<{ include: typeof cartInclude }>) {
    const subtotals = new Map<string, bigint>();
    let itemCount = 0;
    const items = cart.items.map((item) => {
      const product = item.product;
      const unavailableReason = unavailableProductReason(product);
      const available = unavailableReason === null;
      const currencyCode = available ? product.sellingCurrencyCode.trim() : null;
      const unitPriceAmount = available ? product.sellingPriceAmount.toString(10) : null;
      const lineTotalAmount = available
        ? (product.sellingPriceAmount * BigInt(item.quantity)).toString(10)
        : null;
      itemCount += item.quantity;

      if (available && currencyCode) {
        const total = product.sellingPriceAmount * BigInt(item.quantity);
        subtotals.set(currencyCode, (subtotals.get(currencyCode) ?? 0n) + total);
      }

      const destinationRows =
        product.type === 'TRIP_PACKAGE'
          ? (product.travelPackage?.destinations ?? [])
          : product.destinations;

      return {
        id: item.id,
        productId: product.id,
        slug: product.slug,
        title: product.title,
        type: product.type,
        destination: destinationRows[0]?.destination ?? null,
        image: product.images[0] ?? null,
        quantity: item.quantity,
        available,
        unavailableReason,
        unitPriceAmount,
        lineTotalAmount,
        currencyCode,
      };
    });

    return {
      id: cart.id,
      items,
      itemCount,
      subtotals: [...subtotals.entries()]
        .sort(([currencyA], [currencyB]) => currencyA.localeCompare(currencyB))
        .map(([currencyCode, amount]) => ({ currencyCode, amount: amount.toString(10) })),
      updatedAt: cart.updatedAt,
    };
  }
}
