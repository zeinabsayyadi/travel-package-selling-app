import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import type { OrderStatus, PaymentStatus } from '../generated/prisma/enums.js';
import { PrismaService } from '../database/prisma.service.js';
import { paginated } from '../common/dto/pagination-query.dto.js';
import { BookingService } from '../bookings/booking.service.js';
import { toPublicOrderProductSnapshot } from './product-snapshot.js';
import type {
  AddOrderNoteDto,
  AdminOrderListQueryDto,
  CancellationRequestListQueryDto,
  CreateCancellationRequestDto,
  DecideCancellationRequestDto,
  UpdateOrderStatusDto,
} from './dto/order.dto.js';

const orderListSelect = {
  id: true,
  status: true,
  totalAmount: true,
  currencyCode: true,
  createdAt: true,
  user: { select: { id: true, fullName: true } },
  payments: {
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    select: { status: true },
  },
  bookings: { select: { status: true } },
} satisfies Prisma.OrderSelect;

const adminOrderSelect = {
  id: true,
  status: true,
  totalAmount: true,
  currencyCode: true,
  createdAt: true,
  updatedAt: true,
  user: { select: { id: true, fullName: true, email: true, phone: true, createdAt: true } },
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
  events: {
    where: { type: { not: 'NOTE_ADDED' } },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      type: true,
      previousStatus: true,
      newStatus: true,
      createdAt: true,
      actor: { select: { id: true, fullName: true } },
    },
  },
  cancellationRequests: {
    orderBy: [{ requestedAt: 'desc' }, { id: 'asc' }],
    select: {
      id: true,
      status: true,
      requestedAt: true,
      decidedAt: true,
    },
  },
} satisfies Prisma.OrderSelect;

const cancellationRequestAdminSelect = {
  id: true,
  orderId: true,
  requesterUserId: true,
  decidedByUserId: true,
  status: true,
  reason: true,
  decisionReason: true,
  requestedAt: true,
  decidedAt: true,
  requester: { select: { id: true, fullName: true, email: true, phone: true } },
  decidedBy: { select: { id: true, fullName: true } },
  order: {
    select: {
      id: true,
      status: true,
      totalAmount: true,
      currencyCode: true,
      createdAt: true,
      user: { select: { id: true, fullName: true, email: true, phone: true } },
    },
  },
} satisfies Prisma.CancellationRequestSelect;

type AdminOrderListRow = Prisma.OrderGetPayload<{ select: typeof orderListSelect }>;
type AdminCancellationRequest = Prisma.CancellationRequestGetPayload<{
  select: typeof cancellationRequestAdminSelect;
}>;

const orderTransitions: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['CANCELLED', 'COMPLETED'],
  CANCELLED: [],
  COMPLETED: [],
};

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly bookings: BookingService,
  ) {}

  async listForAdmin(query: AdminOrderListQueryDto) {
    const createdFrom = query.createdFrom ? new Date(query.createdFrom) : undefined;
    const createdTo = query.createdTo ? new Date(query.createdTo) : undefined;
    if (createdFrom && createdTo && createdFrom > createdTo) {
      throw new BadRequestException('تاریخ شروع باید پیش از تاریخ پایان باشد.');
    }

    const search = query.search?.trim();
    const where: Prisma.OrderWhereInput = {
      ...(query.status ? { status: query.status as OrderStatus } : {}),
      ...(query.paymentStatus
        ? { payments: { some: { status: query.paymentStatus as PaymentStatus } } }
        : {}),
      ...(createdFrom || createdTo
        ? {
            createdAt: {
              ...(createdFrom ? { gte: createdFrom } : {}),
              ...(createdTo ? { lte: createdTo } : {}),
            },
          }
        : {}),
      ...(search
        ? {
            OR: [
              ...(uuidPattern.test(search) ? [{ id: search.toLowerCase() }] : []),
              { user: { fullName: { contains: search, mode: 'insensitive' as const } } },
              { user: { email: { contains: search, mode: 'insensitive' as const } } },
              { user: { phone: { contains: search, mode: 'insensitive' as const } } },
            ],
          }
        : {}),
    };
    const orderBy =
      query.sortBy === 'totalAmount'
        ? { totalAmount: query.sortOrder }
        : { createdAt: query.sortOrder };

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        select: orderListSelect,
        orderBy: [orderBy, { id: query.sortOrder === 'asc' ? 'asc' : 'desc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.order.count({ where }),
    ]);

    return paginated(
      rows.map((order) => this.toAdminOrderSummary(order)),
      total,
      query.page,
      query.pageSize,
    );
  }

  async getForAdmin(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: adminOrderSelect,
    });
    if (!order) throw new NotFoundException('سفارش پیدا نشد.');

    const bookings = await this.bookings.listOperationalForOrder(order.id);
    return {
      orderId: order.id,
      orderReference: order.id.toUpperCase(),
      status: order.status,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      totalAmount: order.totalAmount.toString(10),
      currencyCode: order.currencyCode.trim(),
      customer: {
        id: order.user.id,
        fullName: order.user.fullName,
        email: order.user.email,
        phone: order.user.phone,
        createdAt: order.user.createdAt,
      },
      items: order.items.map((item) => ({
        id: item.id,
        type: item.productType,
        title: item.productTitleSnapshot,
        quantity: item.quantity,
        unitPriceAmount: item.unitPriceAmount.toString(10),
        currencyCode: item.currencyCode.trim(),
        lineTotalAmount: item.lineTotalAmount.toString(10),
        productSnapshot: toPublicOrderProductSnapshot(item.productSnapshot),
      })),
      payments: order.payments.map((payment) => ({
        id: payment.id,
        status: payment.status,
        amount: payment.amount.toString(10),
        currencyCode: payment.currencyCode.trim(),
        createdAt: payment.createdAt,
      })),
      paymentStatus: order.payments[0]?.status ?? null,
      bookings,
      cancellationRequests: order.cancellationRequests.map(
        ({ id, status, requestedAt, decidedAt }) => ({
          id,
          status,
          requestedAt,
          decidedAt,
        }),
      ),
      events: order.events.map(({ id, type, previousStatus, newStatus, createdAt, actor }) => ({
        id,
        type,
        previousStatus,
        newStatus,
        createdAt,
        actor,
      })),
    };
  }

  async changeStatus(orderId: string, actorUserId: string, input: UpdateOrderStatusDto) {
    await this.prisma.$transaction(async (transaction) => {
      const locked = await transaction.$queryRaw<Array<{ id: string }>>(
        Prisma.sql`SELECT "id" FROM "Order" WHERE "id" = ${orderId}::uuid FOR UPDATE`,
      );
      if (locked.length === 0) throw new NotFoundException('سفارش پیدا نشد.');

      const order = await transaction.order.findUniqueOrThrow({
        where: { id: orderId },
        select: {
          status: true,
          items: { select: { bookings: { select: { status: true } } } },
        },
      });
      if (!orderTransitions[order.status].includes(input.status)) {
        throw new ConflictException(
          `تغییر وضعیت سفارش از ${order.status} به ${input.status} مجاز نیست.`,
        );
      }

      if (input.status === 'CANCELLED') {
        const approvedRequest = await transaction.cancellationRequest.findFirst({
          where: { orderId, status: 'APPROVED' },
          select: { id: true },
        });
        if (!approvedRequest) {
          throw new ConflictException('برای لغو سفارش ابتدا باید درخواست لغو تأیید شود.');
        }
      }

      if (
        input.status === 'COMPLETED' &&
        (order.items.length === 0 ||
          order.items.some(
            (item) =>
              item.bookings.length === 0 ||
              item.bookings.some(
                (booking) => booking.status !== 'CONFIRMED' && booking.status !== 'COMPLETED',
              ),
          ))
      ) {
        throw new ConflictException('تا تأیید همهٔ رزروهای همهٔ موارد سفارش، سفارش کامل نمی‌شود.');
      }

      await transaction.order.update({
        where: { id: orderId },
        data: { status: input.status },
      });
      await transaction.orderEvent.create({
        data: {
          orderId,
          actorUserId,
          type: 'STATUS_CHANGED',
          previousStatus: order.status,
          newStatus: input.status,
          note: input.note?.trim() || null,
        },
      });
    });

    return this.getForAdmin(orderId);
  }

  async listInternalNotes(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true },
    });
    if (!order) throw new NotFoundException('سفارش پیدا نشد.');

    const notes = await this.prisma.orderEvent.findMany({
      where: { orderId, type: 'NOTE_ADDED' },
      orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      select: {
        id: true,
        note: true,
        createdAt: true,
        actor: { select: { id: true, fullName: true } },
      },
    });
    return notes;
  }

  async addInternalNote(orderId: string, actorUserId: string, input: AddOrderNoteDto) {
    const note = input.note.trim();
    if (!note) throw new BadRequestException('متن یادداشت نباید خالی باشد.');

    return this.prisma.$transaction(async (transaction) => {
      const locked = await transaction.$queryRaw<Array<{ id: string }>>(
        Prisma.sql`SELECT "id" FROM "Order" WHERE "id" = ${orderId}::uuid FOR UPDATE`,
      );
      if (locked.length === 0) throw new NotFoundException('سفارش پیدا نشد.');
      return transaction.orderEvent.create({
        data: { orderId, actorUserId, type: 'NOTE_ADDED', note },
        select: {
          id: true,
          note: true,
          createdAt: true,
          actor: { select: { id: true, fullName: true } },
        },
      });
    });
  }

  async requestCancellation(userId: string, orderId: string, input: CreateCancellationRequestDto) {
    const reason = input.reason.trim();
    if (!reason) throw new BadRequestException('دلیل درخواست لغو نباید خالی باشد.');

    try {
      return await this.prisma.$transaction(async (transaction) => {
        const locked = await transaction.$queryRaw<Array<{ id: string }>>(
          Prisma.sql`SELECT "id" FROM "Order" WHERE "id" = ${orderId}::uuid AND "userId" = ${userId}::uuid FOR UPDATE`,
        );
        if (locked.length === 0) throw new NotFoundException('سفارش پیدا نشد.');
        const order = await transaction.order.findUniqueOrThrow({
          where: { id: orderId },
          select: { status: true },
        });
        if (order.status !== 'PENDING' && order.status !== 'CONFIRMED') {
          throw new ConflictException('برای این سفارش امکان ثبت درخواست لغو وجود ندارد.');
        }
        const previousRequest = await transaction.cancellationRequest.findFirst({
          where: { orderId, status: { in: ['PENDING', 'APPROVED'] } },
          select: { id: true },
        });
        if (previousRequest) {
          throw new ConflictException('برای این سفارش درخواست لغو فعال یا تأییدشده وجود دارد.');
        }

        const request = await transaction.cancellationRequest.create({
          data: { orderId, requesterUserId: userId, reason },
          select: {
            id: true,
            status: true,
            reason: true,
            requestedAt: true,
            decidedAt: true,
          },
        });
        await transaction.orderEvent.create({
          data: {
            orderId,
            actorUserId: userId,
            cancellationRequestId: request.id,
            type: 'CANCELLATION_REQUESTED',
            note: reason,
          },
        });
        return request;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('برای این سفارش درخواست لغو در حال بررسی وجود دارد.');
      }
      throw error;
    }
  }

  async listCancellationRequests(query: CancellationRequestListQueryDto) {
    const search = query.search?.trim();
    const where: Prisma.CancellationRequestWhereInput = {
      status: query.status,
      ...(search
        ? {
            OR: [
              ...(uuidPattern.test(search) ? [{ orderId: search.toLowerCase() }] : []),
              { order: { user: { fullName: { contains: search, mode: 'insensitive' } } } },
              { order: { user: { email: { contains: search, mode: 'insensitive' } } } },
              { order: { user: { phone: { contains: search, mode: 'insensitive' } } } },
            ],
          }
        : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.cancellationRequest.findMany({
        where,
        select: cancellationRequestAdminSelect,
        orderBy: [{ requestedAt: 'desc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.cancellationRequest.count({ where }),
    ]);
    return paginated(
      rows.map((request) => this.toAdminCancellationRequest(request)),
      total,
      query.page,
      query.pageSize,
    );
  }

  async decideCancellation(
    requestId: string,
    actorUserId: string,
    input: DecideCancellationRequestDto,
  ) {
    const decisionReason = input.decisionReason.trim();
    if (!decisionReason) throw new BadRequestException('دلیل تصمیم نباید خالی باشد.');

    await this.prisma.$transaction(async (transaction) => {
      const locked = await transaction.$queryRaw<Array<{ id: string }>>(
        Prisma.sql`SELECT "id" FROM "CancellationRequest" WHERE "id" = ${requestId}::uuid FOR UPDATE`,
      );
      if (locked.length === 0) throw new NotFoundException('درخواست لغو پیدا نشد.');
      const request = await transaction.cancellationRequest.findUniqueOrThrow({
        where: { id: requestId },
        select: { id: true, orderId: true, status: true },
      });
      if (request.status !== 'PENDING') {
        throw new ConflictException('این درخواست لغو قبلاً بررسی شده است.');
      }

      await transaction.cancellationRequest.update({
        where: { id: requestId },
        data: {
          status: input.status,
          decisionReason,
          decidedByUserId: actorUserId,
          decidedAt: new Date(),
        },
      });
      await transaction.orderEvent.create({
        data: {
          orderId: request.orderId,
          actorUserId,
          cancellationRequestId: request.id,
          type: 'CANCELLATION_DECIDED',
          note: decisionReason,
        },
      });
    });

    const request = await this.prisma.cancellationRequest.findUnique({
      where: { id: requestId },
      select: cancellationRequestAdminSelect,
    });
    if (!request) throw new NotFoundException('درخواست لغو پیدا نشد.');
    return this.toAdminCancellationRequest(request);
  }

  private toAdminOrderSummary(order: AdminOrderListRow) {
    const statuses = [...new Set(order.bookings.map(({ status }) => status))];
    return {
      orderId: order.id,
      orderReference: order.id.toUpperCase(),
      status: order.status,
      createdAt: order.createdAt,
      totalAmount: order.totalAmount.toString(10),
      currencyCode: order.currencyCode.trim(),
      customer: { id: order.user.id, fullName: order.user.fullName },
      paymentStatus: order.payments[0]?.status ?? null,
      bookingProgress:
        statuses.length === 0 ? 'NONE' : statuses.length === 1 ? statuses[0] : 'MIXED',
    };
  }

  private toAdminCancellationRequest(request: AdminCancellationRequest) {
    return {
      id: request.id,
      status: request.status,
      reason: request.reason,
      decisionReason: request.decisionReason,
      requestedAt: request.requestedAt,
      decidedAt: request.decidedAt,
      requester: request.requester,
      decidedBy: request.decidedBy,
      order: {
        ...request.order,
        orderReference: request.order.id.toUpperCase(),
        totalAmount: request.order.totalAmount.toString(10),
        currencyCode: request.order.currencyCode.trim(),
      },
    };
  }
}
