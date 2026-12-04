import { Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import type { PaymentStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../database/prisma.service.js';

type PaymentStatusCount = { status: PaymentStatus; count: number };
type RevenueByCurrency = { currencyCode: string; amount: bigint };

const latestPaymentsSql = Prisma.sql`
  SELECT DISTINCT ON ("orderId")
    "orderId", "status", "amount", "currencyCode"
  FROM "Payment"
  ORDER BY "orderId", "createdAt" DESC, "id" ASC
`;

const customerRoleFilter = { roles: { some: { role: { name: 'CUSTOMER' } } } };

@Injectable()
export class AdminDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview() {
    const [
      customerCount,
      totalProducts,
      publishedProducts,
      draftProducts,
      archivedProducts,
      totalOrders,
      pendingBookingConfirmations,
      paymentStatusCounts,
      revenueRows,
      recentOrders,
      recentCustomers,
    ] = await Promise.all([
      this.prisma.user.count({ where: customerRoleFilter }),
      this.prisma.product.count(),
      this.prisma.product.count({ where: { status: 'PUBLISHED' } }),
      this.prisma.product.count({ where: { status: 'DRAFT' } }),
      this.prisma.product.count({ where: { status: 'ARCHIVED' } }),
      this.prisma.order.count(),
      this.prisma.booking.count({ where: { status: { in: ['PENDING', 'SUPPLIER_CONTACTED'] } } }),
      this.prisma.$queryRaw<PaymentStatusCount[]>(Prisma.sql`
        WITH latest_payment AS (${latestPaymentsSql})
        SELECT "status", COUNT(*)::int AS "count"
        FROM latest_payment
        GROUP BY "status"
      `),
      this.prisma.$queryRaw<RevenueByCurrency[]>(Prisma.sql`
        WITH latest_payment AS (${latestPaymentsSql})
        SELECT order_record."currencyCode", SUM(order_record."totalAmount") AS "amount"
        FROM "Order" AS order_record
        JOIN latest_payment ON latest_payment."orderId" = order_record."id"
        WHERE latest_payment."status" = 'SUCCEEDED'
        GROUP BY order_record."currencyCode"
        ORDER BY order_record."currencyCode" ASC
      `),
      this.prisma.order.findMany({
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        take: 5,
        select: {
          id: true,
          status: true,
          createdAt: true,
          totalAmount: true,
          currencyCode: true,
          user: { select: { fullName: true } },
          payments: {
            orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
            take: 1,
            select: { status: true },
          },
        },
      }),
      this.prisma.user.findMany({
        where: customerRoleFilter,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        take: 5,
        select: { id: true, fullName: true, createdAt: true },
      }),
    ]);

    const paymentCounts = new Map(paymentStatusCounts.map(({ status, count }) => [status, count]));

    return {
      stats: {
        customerCount,
        totalProducts,
        publishedProducts,
        draftProducts,
        archivedProducts,
        totalOrders,
        pendingPaymentOrders: paymentCounts.get('PENDING') ?? 0,
        paidOrders: paymentCounts.get('SUCCEEDED') ?? 0,
        pendingBookingConfirmations,
      },
      revenueByCurrency: revenueRows.map(({ currencyCode, amount }) => ({
        currencyCode: currencyCode.trim(),
        amount: amount.toString(10),
      })),
      recentOrders: recentOrders.map((order) => ({
        orderId: order.id,
        orderReference: order.id.toUpperCase(),
        customerName: order.user.fullName,
        createdAt: order.createdAt,
        status: order.status,
        paymentStatus: order.payments[0]?.status ?? null,
        totalAmount: order.totalAmount.toString(10),
        currencyCode: order.currencyCode.trim(),
      })),
      recentCustomers,
    };
  }
}
