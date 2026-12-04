import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../database/prisma.service.js';
import { paginated, type PaginationQueryDto } from '../common/dto/pagination-query.dto.js';
import { toPublicOrderProductSnapshot } from '../orders/product-snapshot.js';
import {
  type AddBookingNoteDto,
  type AssignBookingSupplierDto,
  type BookingListQueryDto,
  type BookingStatusValue,
  type TransitionBookingDto,
} from './dto/booking.dto.js';

const orderForBookingSelect = {
  id: true,
  userId: true,
  status: true,
  payments: { select: { status: true } },
  checkoutRequest: { select: { id: true } },
  items: {
    select: {
      id: true,
      productType: true,
      productTitleSnapshot: true,
      productSnapshot: true,
      quantity: true,
      bookings: { select: { supplierKey: true } },
    },
  },
} satisfies Prisma.OrderSelect;

const customerBookingGroupSelect = {
  id: true,
  productType: true,
  productTitleSnapshot: true,
  productSnapshot: true,
  quantity: true,
  createdAt: true,
  order: { select: { id: true, createdAt: true } },
  bookings: {
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: {
      status: true,
      serviceSnapshot: true,
      createdAt: true,
      updatedAt: true,
    },
  },
} satisfies Prisma.OrderItemSelect;

const adminBookingSelect = {
  id: true,
  status: true,
  guestCount: true,
  supplierReference: true,
  serviceSnapshot: true,
  createdAt: true,
  updatedAt: true,
  user: { select: { id: true, fullName: true, email: true, phone: true } },
  provider: {
    select: {
      id: true,
      displayName: true,
      status: true,
      contactName: true,
      contactEmail: true,
      contactPhone: true,
    },
  },
  orderItem: {
    select: {
      productTitleSnapshot: true,
      productType: true,
      order: {
        select: {
          id: true,
          status: true,
          payments: { select: { status: true }, orderBy: { createdAt: 'desc' } },
        },
      },
    },
  },
  events: {
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      type: true,
      previousStatus: true,
      newStatus: true,
      note: true,
      supplierReference: true,
      createdAt: true,
      actor: { select: { id: true, fullName: true } },
    },
  },
} satisfies Prisma.BookingSelect;

const transitions: Record<BookingStatusValue, readonly BookingStatusValue[]> = {
  PENDING: ['SUPPLIER_CONTACTED', 'REJECTED', 'CANCELLED', 'FAILED'],
  SUPPLIER_CONTACTED: ['CONFIRMED', 'REJECTED', 'CANCELLED', 'FAILED'],
  CONFIRMED: ['CANCELLED'],
  REJECTED: [],
  CANCELLED: [],
  FAILED: ['PENDING'],
  COMPLETED: [],
};

type OrderForBooking = Prisma.OrderGetPayload<{ select: typeof orderForBookingSelect }>;
type OrderItemForBooking = OrderForBooking['items'][number];
type CustomerBookingGroup = Prisma.OrderItemGetPayload<{
  select: typeof customerBookingGroupSelect;
}>;
type CustomerFacingBookingStatus =
  'PENDING' | 'SUPPLIER_CONTACTED' | 'CONFIRMED' | 'UNAVAILABLE' | 'CANCELLED' | 'MIXED';

interface SupplierSnapshot {
  id: string;
  displayName: string;
}

interface SupplierTarget {
  id: string | null;
  key: string;
  displayName: string | null;
  components: Prisma.JsonValue[];
}

@Injectable()
export class BookingService {
  constructor(private readonly prisma: PrismaService) {}

  async ensureBookingsForOrder(
    transaction: Prisma.TransactionClient,
    orderId: string,
  ): Promise<void> {
    const order = await transaction.order.findUnique({
      where: { id: orderId },
      select: orderForBookingSelect,
    });
    if (!order || !order.checkoutRequest) {
      throw new NotFoundException('Checkout order not found.');
    }
    const itemsToMaterialize = order.items.filter(
      (item) => !item.bookings.some(({ supplierKey }) => supplierKey === 'LEGACY'),
    );
    if (
      itemsToMaterialize.length > 0 &&
      (order.status !== 'CONFIRMED' || !order.payments.some(({ status }) => status === 'SUCCEEDED'))
    ) {
      throw new ConflictException('رزروها فقط پس از تأیید پرداخت قابل ایجاد هستند.');
    }

    for (const item of itemsToMaterialize) {
      const targets = this.getSupplierTargets(item);
      if (targets.length === 0) {
        targets.push({
          id: null,
          key: 'UNASSIGNED',
          displayName: null,
          components: [],
        });
      }

      await transaction.booking.createMany({
        data: targets.map((target) => ({
          userId: order.userId,
          orderId: order.id,
          orderItemId: item.id,
          providerId: target.id,
          supplierKey: target.key,
          status: 'PENDING',
          guestCount: item.quantity,
          serviceSnapshot: {
            orderItemId: item.id,
            productType: item.productType,
            productTitle: item.productTitleSnapshot,
            productSnapshot: item.productSnapshot,
            supplier: target.id ? { id: target.id, displayName: target.displayName } : null,
            components: target.components,
          },
        })),
        skipDuplicates: true,
      });
    }
  }

  async getCustomerBookings(userId: string, query: PaginationQueryDto) {
    const where: Prisma.OrderItemWhereInput = {
      order: { is: { userId } },
      bookings: { some: { userId } },
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.orderItem.findMany({
        where,
        select: customerBookingGroupSelect,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.orderItem.count({ where }),
    ]);

    return paginated(
      items.map((item) => this.toCustomerBookingGroup(item)),
      total,
      query.page,
      query.pageSize,
    );
  }

  private toCustomerBookingGroup(item: CustomerBookingGroup) {
    const fulfillment = new Map<
      CustomerFacingBookingStatus,
      { count: number; serviceLabels: Set<string> }
    >();
    for (const booking of item.bookings) {
      const status = this.toCustomerStatus(booking.status);
      const group = fulfillment.get(status) ?? { count: 0, serviceLabels: new Set<string>() };
      group.count += 1;
      for (const label of this.customerServiceLabels(booking.serviceSnapshot)) {
        group.serviceLabels.add(label);
      }
      fulfillment.set(status, group);
    }

    const statuses = [...fulfillment.keys()];
    const latestUpdate = item.bookings.reduce(
      (latest, booking) => (booking.updatedAt > latest ? booking.updatedAt : latest),
      item.createdAt,
    );
    return {
      id: item.id,
      status: statuses.length === 1 ? statuses[0] : 'MIXED',
      participantCount: item.quantity,
      productTitle: item.productTitleSnapshot,
      productType: item.productType,
      serviceLabels: [
        ...new Set([...fulfillment.values()].flatMap(({ serviceLabels }) => [...serviceLabels])),
      ],
      fulfillment: [...fulfillment.entries()].map(([status, value]) => ({
        status,
        count: value.count,
        serviceLabels: [...value.serviceLabels],
      })),
      productSnapshot: toPublicOrderProductSnapshot(item.productSnapshot),
      orderReference: item.order.id.toUpperCase(),
      createdAt: item.createdAt,
      updatedAt: latestUpdate,
    };
  }

  async listForAdmin(query: BookingListQueryDto) {
    const where: Prisma.BookingWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { user: { fullName: { contains: query.search, mode: 'insensitive' } } },
              { user: { email: { contains: query.search, mode: 'insensitive' } } },
              {
                provider: {
                  displayName: { contains: query.search, mode: 'insensitive' },
                },
              },
              {
                orderItem: {
                  productTitleSnapshot: {
                    contains: query.search,
                    mode: 'insensitive',
                  },
                },
              },
            ],
          }
        : {}),
    };

    const [rows, total, availableSuppliers] = await this.prisma.$transaction([
      this.prisma.booking.findMany({
        where,
        select: adminBookingSelect,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.booking.count({ where }),
      this.prisma.provider.findMany({
        where: { status: 'ACTIVE', archivedAt: null },
        select: { id: true, displayName: true },
        orderBy: { displayName: 'asc' },
      }),
    ]);

    return {
      ...paginated(
        rows.map((row) => this.toAdminBooking(row)),
        total,
        query.page,
        query.pageSize,
      ),
      availableSuppliers,
    };
  }

  async listOperationalForOrder(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true },
    });
    if (!order) throw new NotFoundException('سفارش پیدا نشد.');

    const rows = await this.prisma.booking.findMany({
      where: { orderId },
      select: {
        id: true,
        status: true,
        guestCount: true,
        createdAt: true,
        updatedAt: true,
        provider: { select: { id: true, displayName: true } },
        orderItem: {
          select: { id: true, productTitleSnapshot: true, productType: true },
        },
        events: {
          where: { type: 'STATUS_CHANGED' },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          select: {
            id: true,
            previousStatus: true,
            newStatus: true,
            createdAt: true,
            actor: { select: { id: true, fullName: true } },
          },
        },
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });

    return rows.map((booking) => ({
      id: booking.id,
      status: booking.status,
      participantCount: booking.guestCount,
      createdAt: booking.createdAt,
      updatedAt: booking.updatedAt,
      supplier: booking.provider,
      item: booking.orderItem
        ? {
            id: booking.orderItem.id,
            title: booking.orderItem.productTitleSnapshot,
            type: booking.orderItem.productType,
          }
        : null,
      events: booking.events.map((event) => ({
        ...event,
        type: 'STATUS_CHANGED' as const,
      })),
    }));
  }

  async processOrder(orderId: string) {
    await this.prisma.$transaction(async (transaction) => {
      await this.ensureBookingsForOrder(transaction, orderId);
    });
    return this.prisma.booking
      .findMany({
        where: { orderId },
        select: adminBookingSelect,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      })
      .then((rows) => rows.map((row) => this.toAdminBooking(row)));
  }

  async transition(bookingId: string, actorUserId: string, input: TransitionBookingDto) {
    await this.prisma.$transaction(async (transaction) => {
      const booking = await this.lockBooking(transaction, bookingId);
      if (!transitions[booking.status].includes(input.status)) {
        throw new ConflictException(
          `رزرو از وضعیت ${booking.status} به ${input.status} قابل تغییر نیست.`,
        );
      }
      if (input.status === 'SUPPLIER_CONTACTED' && !booking.providerId) {
        throw new ConflictException('پیش از تماس، تأمین‌کنندهٔ رزرو را مشخص کنید.');
      }

      const referenceChanged =
        input.supplierReference !== undefined &&
        input.supplierReference !== booking.supplierReference;
      await transaction.booking.update({
        where: { id: bookingId },
        data: {
          status: input.status,
          ...(referenceChanged ? { supplierReference: input.supplierReference } : {}),
        },
      });
      await transaction.bookingEvent.create({
        data: {
          bookingId,
          actorUserId,
          type: 'STATUS_CHANGED',
          previousStatus: booking.status,
          newStatus: input.status,
          note: input.note,
        },
      });
      if (referenceChanged) {
        await transaction.bookingEvent.create({
          data: {
            bookingId,
            actorUserId,
            type: 'SUPPLIER_REFERENCE_UPDATED',
            supplierReference: input.supplierReference,
          },
        });
      }
    });
    return this.getAdminBooking(bookingId);
  }

  async addNote(bookingId: string, actorUserId: string, input: AddBookingNoteDto) {
    await this.prisma.$transaction(async (transaction) => {
      const booking = await this.lockBooking(transaction, bookingId);
      const referenceChanged =
        input.supplierReference !== undefined &&
        input.supplierReference !== booking.supplierReference;
      if (referenceChanged) {
        await transaction.booking.update({
          where: { id: bookingId },
          data: { supplierReference: input.supplierReference },
        });
      }
      await transaction.bookingEvent.create({
        data: {
          bookingId,
          actorUserId,
          type: 'NOTE_ADDED',
          previousStatus: booking.status,
          newStatus: booking.status,
          note: input.note,
        },
      });
      if (referenceChanged) {
        await transaction.bookingEvent.create({
          data: {
            bookingId,
            actorUserId,
            type: 'SUPPLIER_REFERENCE_UPDATED',
            supplierReference: input.supplierReference,
          },
        });
      }
    });
    return this.getAdminBooking(bookingId);
  }

  async assignSupplier(bookingId: string, actorUserId: string, input: AssignBookingSupplierDto) {
    await this.prisma.$transaction(async (transaction) => {
      const booking = await this.lockBooking(transaction, bookingId);
      if (booking.status !== 'PENDING' || booking.providerId) {
        throw new ConflictException('فقط رزرو در انتظار و بدون تأمین‌کننده قابل تخصیص است.');
      }
      const provider = await transaction.provider.findFirst({
        where: { id: input.supplierId, status: 'ACTIVE', archivedAt: null },
        select: { id: true },
      });
      if (!provider) throw new NotFoundException('تأمین‌کنندهٔ فعال پیدا نشد.');

      await transaction.booking.update({
        where: { id: bookingId },
        data: { providerId: provider.id },
      });
      await transaction.bookingEvent.create({
        data: {
          bookingId,
          actorUserId,
          type: 'SUPPLIER_ASSIGNED',
          previousStatus: booking.status,
          newStatus: booking.status,
        },
      });
    });
    return this.getAdminBooking(bookingId);
  }

  private async lockBooking(transaction: Prisma.TransactionClient, bookingId: string) {
    const rows = await transaction.$queryRaw<Array<{ id: string }>>(
      Prisma.sql`SELECT "id" FROM "Booking" WHERE "id" = ${bookingId}::uuid FOR UPDATE`,
    );
    if (rows.length === 0) throw new NotFoundException('رزرو پیدا نشد.');
    return transaction.booking.findUniqueOrThrow({
      where: { id: bookingId },
      select: { status: true, providerId: true, supplierReference: true },
    });
  }

  private async getAdminBooking(bookingId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      select: adminBookingSelect,
    });
    if (!booking) throw new NotFoundException('رزرو پیدا نشد.');
    return this.toAdminBooking(booking);
  }

  private getSupplierTargets(item: OrderItemForBooking): SupplierTarget[] {
    const snapshot = this.asRecord(item.productSnapshot);
    const primarySupplier = this.asSupplier(snapshot?.provider);
    const targets = new Map<string, SupplierTarget>();

    const getTarget = (supplier: SupplierSnapshot | null): SupplierTarget => {
      const key = supplier?.id ?? 'UNASSIGNED';
      let target = targets.get(key);
      if (!target) {
        target = {
          id: supplier?.id ?? null,
          key,
          displayName: supplier?.displayName ?? null,
          components: [],
        };
        targets.set(key, target);
      }
      return target;
    };

    if (item.productType === 'TRIP_PACKAGE') {
      getTarget(primarySupplier);
      const packageSnapshot = this.asRecord(snapshot?.tripPackage);
      const components = Array.isArray(packageSnapshot?.components)
        ? packageSnapshot.components
        : [];
      for (const component of components) {
        const record = this.asRecord(component);
        const supplier = this.asSupplier(record?.provider) ?? primarySupplier;
        getTarget(supplier).components.push(component as Prisma.JsonValue);
      }
    } else {
      getTarget(primarySupplier);
    }

    return [...targets.values()];
  }

  private asRecord(value: unknown): Record<string, unknown> | null {
    return value !== null && typeof value === 'object' && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  }

  private asSupplier(value: unknown): SupplierSnapshot | null {
    const supplier = this.asRecord(value);
    if (
      !supplier ||
      typeof supplier.id !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        supplier.id,
      ) ||
      typeof supplier.displayName !== 'string'
    ) {
      return null;
    }
    return { id: supplier.id, displayName: supplier.displayName };
  }

  toCustomerStatus(status: BookingStatusValue): Exclude<CustomerFacingBookingStatus, 'MIXED'> {
    if (status === 'REJECTED' || status === 'FAILED') return 'UNAVAILABLE';
    if (status === 'COMPLETED') return 'CONFIRMED';
    return status;
  }

  private customerServiceLabels(snapshot: Prisma.JsonValue | null): string[] {
    const record = this.asRecord(snapshot);
    if (!Array.isArray(record?.components)) return [];
    const titles = record.components
      .map((component) => this.asRecord(component)?.title)
      .filter((title): title is string => typeof title === 'string');
    return [...new Set(titles)];
  }

  private toAdminBooking(booking: Prisma.BookingGetPayload<{ select: typeof adminBookingSelect }>) {
    return {
      id: booking.id,
      status: booking.status,
      participantCount: booking.guestCount,
      supplierReference: booking.supplierReference,
      serviceSnapshot: booking.serviceSnapshot,
      createdAt: booking.createdAt,
      updatedAt: booking.updatedAt,
      customer: booking.user,
      supplier: booking.provider,
      order: booking.orderItem?.order ?? null,
      product: booking.orderItem
        ? {
            title: booking.orderItem.productTitleSnapshot,
            type: booking.orderItem.productType,
          }
        : null,
      events: booking.events,
    };
  }
}
