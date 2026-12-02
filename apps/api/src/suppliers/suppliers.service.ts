import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../database/prisma.service.js';
import { isUniqueConflict } from '../common/domain-values.js';
import { paginated } from '../common/dto/pagination-query.dto.js';
import {
  SupplierLifecycleAction,
  type CreateSupplierDto,
  type SupplierLifecycleDto,
  type SupplierListQueryDto,
  type UpdateSupplierDto,
} from './dto/supplier.dto.js';

const adminSupplierSelect = {
  id: true,
  displayName: true,
  slug: true,
  type: true,
  description: true,
  contactName: true,
  contactEmail: true,
  contactPhone: true,
  address: true,
  administrativeNotes: true,
  status: true,
  archivedAt: true,
  createdAt: true,
  updatedAt: true,
  _count: { select: { products: true, packages: true, components: true } },
} satisfies Prisma.ProviderSelect;

type AdminSupplier = Prisma.ProviderGetPayload<{ select: typeof adminSupplierSelect }>;

@Injectable()
export class SuppliersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(query: SupplierListQueryDto) {
    const where: Prisma.ProviderWhereInput = {
      ...(query.type ? { type: query.type } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(!query.includeArchived ? { archivedAt: null } : {}),
      ...(query.search
        ? {
            OR: [
              { displayName: { contains: query.search, mode: 'insensitive' } },
              { slug: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.provider.findMany({
        where,
        select: adminSupplierSelect,
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.provider.count({ where }),
    ]);
    return paginated(
      rows.map((row) => this.toAdmin(row)),
      total,
      query.page,
      query.pageSize,
    );
  }

  async getById(id: string) {
    const supplier = await this.prisma.provider.findUnique({
      where: { id },
      select: adminSupplierSelect,
    });
    if (!supplier) throw new NotFoundException('Supplier not found.');
    return this.toAdmin(supplier);
  }

  async create(input: CreateSupplierDto) {
    try {
      const supplier = await this.prisma.provider.create({
        data: {
          displayName: input.displayName,
          slug: input.slug,
          type: input.type,
          description: input.description,
          contactName: input.contactName,
          contactEmail: input.contactEmail,
          contactPhone: input.contactPhone,
          address: input.address,
          administrativeNotes: input.administrativeNotes,
          status: 'PENDING',
        },
        select: adminSupplierSelect,
      });
      return this.toAdmin(supplier);
    } catch (error) {
      this.translateWriteError(error);
    }
  }

  async update(id: string, input: UpdateSupplierDto) {
    await this.requireSupplier(id);
    try {
      const supplier = await this.prisma.provider.update({
        where: { id },
        data: {
          ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
          ...(input.slug !== undefined ? { slug: input.slug } : {}),
          ...(input.type !== undefined ? { type: input.type } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.contactName !== undefined ? { contactName: input.contactName } : {}),
          ...(input.contactEmail !== undefined ? { contactEmail: input.contactEmail } : {}),
          ...(input.contactPhone !== undefined ? { contactPhone: input.contactPhone } : {}),
          ...(input.address !== undefined ? { address: input.address } : {}),
          ...(input.administrativeNotes !== undefined
            ? { administrativeNotes: input.administrativeNotes }
            : {}),
        },
        select: adminSupplierSelect,
      });
      return this.toAdmin(supplier);
    } catch (error) {
      this.translateWriteError(error);
    }
  }

  async applyLifecycle(id: string, input: SupplierLifecycleDto) {
    await this.requireSupplier(id);
    const data: Prisma.ProviderUpdateInput =
      input.action === SupplierLifecycleAction.ARCHIVE
        ? { archivedAt: new Date() }
        : input.action === SupplierLifecycleAction.ACTIVATE
          ? { status: 'ACTIVE', archivedAt: null }
          : input.action === SupplierLifecycleAction.SUSPEND
            ? { status: 'SUSPENDED' }
            : { status: 'PENDING', archivedAt: null };
    await this.prisma.provider.update({ where: { id }, data });
    return this.getById(id);
  }

  private async requireSupplier(id: string): Promise<void> {
    const supplier = await this.prisma.provider.findUnique({ where: { id }, select: { id: true } });
    if (!supplier) throw new NotFoundException('Supplier not found.');
  }

  private toAdmin(supplier: AdminSupplier) {
    return {
      id: supplier.id,
      displayName: supplier.displayName,
      slug: supplier.slug,
      type: supplier.type,
      description: supplier.description,
      contact: {
        name: supplier.contactName,
        email: supplier.contactEmail,
        phone: supplier.contactPhone,
        address: supplier.address,
      },
      administrativeNotes: supplier.administrativeNotes,
      status: supplier.status,
      archivedAt: supplier.archivedAt,
      references: {
        products: supplier._count.products,
        packages: supplier._count.packages,
        components: supplier._count.components,
      },
      createdAt: supplier.createdAt,
      updatedAt: supplier.updatedAt,
    };
  }

  private translateWriteError(error: unknown): never {
    if (isUniqueConflict(error))
      throw new ConflictException('A supplier with this slug already exists.');
    throw error;
  }
}
