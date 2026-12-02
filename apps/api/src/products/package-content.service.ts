import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, ProviderStatus } from '../generated/prisma/client.js';
import { PrismaService } from '../database/prisma.service.js';
import {
  isUniqueConflict,
  normalizeCurrencyCode,
  parseNonnegativeBigInt,
} from '../common/domain-values.js';
import { ProductsService } from './products.service.js';
import {
  type CreateItineraryDayDto,
  type CreatePackageComponentDto,
  type ReorderPackageItemsDto,
  type UpdateItineraryDayDto,
  type UpdatePackageComponentDto,
} from './dto/package-content.dto.js';

const componentSelect = {
  id: true,
  packageId: true,
  itineraryDayId: true,
  componentType: true,
  title: true,
  description: true,
  position: true,
  quantity: true,
  isIncluded: true,
  providerId: true,
  supplierCostAmount: true,
  supplierCurrencyCode: true,
  sellingAmount: true,
  sellingCurrencyCode: true,
  administrativeNotes: true,
} satisfies Prisma.PackageComponentSelect;

@Injectable()
export class PackageContentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly products: ProductsService,
  ) {}

  async listComponents(productId: string) {
    const packageId = await this.products.getPackageId(productId);
    const components = await this.prisma.packageComponent.findMany({
      where: { packageId },
      select: componentSelect,
      orderBy: { position: 'asc' },
    });
    return components.map((component) => this.toAdminComponent(component));
  }

  async createComponent(productId: string, input: CreatePackageComponentDto) {
    const packageId = await this.products.getPackageId(productId);
    const product = await this.prisma.product.findUniqueOrThrow({
      where: { id: productId },
      select: { sellingCurrencyCode: true },
    });
    const supplier = input.providerId ? await this.requireActiveSupplier(input.providerId) : null;
    const itineraryDayId = await this.validateItineraryDay(packageId, input.itineraryDayId ?? null);
    const supplierCostAmount =
      input.supplierCostAmount == null
        ? null
        : parseNonnegativeBigInt(input.supplierCostAmount, 'supplierCostAmount');
    const supplierCurrencyCode =
      input.supplierCurrencyCode == null ? null : normalizeCurrencyCode(input.supplierCurrencyCode);
    this.validateCostPair(supplierCostAmount, supplierCurrencyCode);
    const { sellingAmount, sellingCurrencyCode } = this.separatePrice(
      input.isIncluded,
      input.separatePriceAmount,
      input.separatePriceCurrency,
      product.sellingCurrencyCode.trim(),
    );

    try {
      const component = await this.prisma.$transaction(async (transaction) => {
        const last = await transaction.packageComponent.findFirst({
          where: { packageId },
          orderBy: { position: 'desc' },
          select: { position: true },
        });
        return transaction.packageComponent.create({
          data: {
            packageId,
            providerId: supplier?.id ?? null,
            componentType: input.componentType,
            title: input.title,
            description: input.description,
            position: (last?.position ?? 0) + 1,
            quantity: input.quantity ?? 1,
            isIncluded: input.isIncluded,
            administrativeNotes: input.administrativeNotes,
            itineraryDayId,
            supplierCostAmount,
            supplierCurrencyCode,
            sellingAmount,
            sellingCurrencyCode,
          },
          select: componentSelect,
        });
      });
      return this.toAdminComponent(component);
    } catch (error) {
      this.translateWriteError(error, 'Package component');
    }
  }

  async updateComponent(productId: string, componentId: string, input: UpdatePackageComponentDto) {
    const packageId = await this.products.getPackageId(productId);
    const existing = await this.prisma.packageComponent.findFirst({
      where: { id: componentId, packageId },
      select: componentSelect,
    });
    if (!existing) throw new NotFoundException('Package component not found.');

    const supplierId = input.providerId === undefined ? existing.providerId : input.providerId;
    const supplier = supplierId ? await this.requireActiveSupplier(supplierId) : null;
    const itineraryDayId =
      input.itineraryDayId === undefined
        ? existing.itineraryDayId
        : await this.validateItineraryDay(packageId, input.itineraryDayId);
    const supplierCostAmount =
      input.supplierCostAmount === undefined
        ? existing.supplierCostAmount
        : input.supplierCostAmount === null
          ? null
          : parseNonnegativeBigInt(input.supplierCostAmount, 'supplierCostAmount');
    const supplierCurrencyCode =
      input.supplierCurrencyCode === undefined
        ? (existing.supplierCurrencyCode?.trim() ?? null)
        : input.supplierCurrencyCode === null
          ? null
          : normalizeCurrencyCode(input.supplierCurrencyCode);
    this.validateCostPair(supplierCostAmount, supplierCurrencyCode);

    const isIncluded = input.isIncluded ?? existing.isIncluded;
    const hasSeparateAmount = input.separatePriceAmount !== undefined;
    const hasSeparateCurrency = input.separatePriceCurrency !== undefined;
    let sellingAmount = existing.sellingAmount;
    let sellingCurrencyCode = existing.sellingCurrencyCode.trim();
    if (isIncluded) {
      if (hasSeparateAmount || hasSeparateCurrency) {
        throw new BadRequestException('Included components cannot have a separate selling price.');
      }
      sellingAmount = 0n;
    } else if (hasSeparateAmount || hasSeparateCurrency || existing.isIncluded) {
      if (!input.separatePriceAmount || !input.separatePriceCurrency) {
        throw new BadRequestException(
          'Separate price amount and currency are required for non-included components.',
        );
      }
      sellingAmount = parseNonnegativeBigInt(input.separatePriceAmount, 'separatePriceAmount');
      if (sellingAmount === 0n)
        throw new BadRequestException('A separately priced component must have a positive price.');
      sellingCurrencyCode = normalizeCurrencyCode(input.separatePriceCurrency);
    }

    try {
      const component = await this.prisma.packageComponent.update({
        where: { id: componentId },
        data: {
          ...(input.componentType !== undefined ? { componentType: input.componentType } : {}),
          ...(input.title !== undefined ? { title: input.title } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.quantity !== undefined ? { quantity: input.quantity } : {}),
          ...(input.administrativeNotes !== undefined
            ? { administrativeNotes: input.administrativeNotes }
            : {}),
          ...(input.providerId !== undefined ? { providerId: supplier?.id ?? null } : {}),
          ...(input.itineraryDayId !== undefined ? { itineraryDayId } : {}),
          ...(input.isIncluded !== undefined ? { isIncluded } : {}),
          ...(input.isIncluded !== undefined || hasSeparateAmount || hasSeparateCurrency
            ? { sellingAmount, sellingCurrencyCode }
            : {}),
          supplierCostAmount,
          supplierCurrencyCode,
        },
        select: componentSelect,
      });
      return this.toAdminComponent(component);
    } catch (error) {
      this.translateWriteError(error, 'Package component');
    }
  }

  async deleteComponent(productId: string, componentId: string) {
    const packageId = await this.products.getPackageId(productId);
    const deleted = await this.prisma.packageComponent.deleteMany({
      where: { id: componentId, packageId },
    });
    if (deleted.count !== 1) throw new NotFoundException('Package component not found.');
    return { success: true };
  }

  async reorderComponents(productId: string, input: ReorderPackageItemsDto) {
    const packageId = await this.products.getPackageId(productId);
    await this.prisma.$transaction(async (transaction) => {
      const current = await transaction.packageComponent.findMany({
        where: { packageId },
        select: { id: true, position: true },
      });
      this.validateExactIds(
        current.map((item) => item.id),
        input.itemIds,
        'component',
      );
      const offset = Math.max(0, ...current.map((item) => item.position)) + current.length + 1;
      await transaction.packageComponent.updateMany({
        where: { packageId },
        data: { position: { increment: offset } },
      });
      for (const [index, id] of input.itemIds.entries()) {
        await transaction.packageComponent.update({ where: { id }, data: { position: index + 1 } });
      }
    });
    return this.listComponents(productId);
  }

  async listItinerary(productId: string) {
    const packageId = await this.products.getPackageId(productId);
    return this.prisma.itineraryDay.findMany({
      where: { packageId },
      select: { id: true, packageId: true, dayNumber: true, title: true, description: true },
      orderBy: { dayNumber: 'asc' },
    });
  }

  async createItineraryDay(productId: string, input: CreateItineraryDayDto) {
    const packageId = await this.products.getPackageId(productId);
    try {
      const day = await this.prisma.$transaction(async (transaction) => {
        const last = await transaction.itineraryDay.findFirst({
          where: { packageId },
          orderBy: { dayNumber: 'desc' },
          select: { dayNumber: true },
        });
        return transaction.itineraryDay.create({
          data: {
            packageId,
            dayNumber: (last?.dayNumber ?? 0) + 1,
            title: input.title,
            description: input.description,
          },
          select: { id: true, packageId: true, dayNumber: true, title: true, description: true },
        });
      });
      return day;
    } catch (error) {
      this.translateWriteError(error, 'Itinerary day');
    }
  }

  async updateItineraryDay(productId: string, dayId: string, input: UpdateItineraryDayDto) {
    const packageId = await this.products.getPackageId(productId);
    const updated = await this.prisma.itineraryDay.updateMany({
      where: { id: dayId, packageId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined ? { description: input.description } : {}),
      },
    });
    if (updated.count !== 1) throw new NotFoundException('Itinerary day not found.');
    return this.prisma.itineraryDay.findUniqueOrThrow({
      where: { id: dayId },
      select: { id: true, packageId: true, dayNumber: true, title: true, description: true },
    });
  }

  async deleteItineraryDay(productId: string, dayId: string) {
    const packageId = await this.products.getPackageId(productId);
    await this.prisma.$transaction(async (transaction) => {
      const day = await transaction.itineraryDay.findFirst({
        where: { id: dayId, packageId },
        select: { id: true },
      });
      if (!day) throw new NotFoundException('Itinerary day not found.');
      await transaction.packageComponent.updateMany({
        where: { packageId, itineraryDayId: dayId },
        data: { itineraryDayId: null },
      });
      await transaction.itineraryDay.delete({ where: { id: dayId } });
    });
    return { success: true };
  }

  async reorderItinerary(productId: string, input: ReorderPackageItemsDto) {
    const packageId = await this.products.getPackageId(productId);
    await this.prisma.$transaction(async (transaction) => {
      const current = await transaction.itineraryDay.findMany({
        where: { packageId },
        select: { id: true, dayNumber: true },
      });
      this.validateExactIds(
        current.map((item) => item.id),
        input.itemIds,
        'itinerary day',
      );
      const offset = Math.max(0, ...current.map((item) => item.dayNumber)) + current.length + 1;
      await transaction.itineraryDay.updateMany({
        where: { packageId },
        data: { dayNumber: { increment: offset } },
      });
      for (const [index, id] of input.itemIds.entries()) {
        await transaction.itineraryDay.update({ where: { id }, data: { dayNumber: index + 1 } });
      }
    });
    return this.listItinerary(productId);
  }

  private async requireActiveSupplier(providerId: string) {
    const provider = await this.prisma.provider.findUnique({
      where: { id: providerId },
      select: { id: true, status: true, archivedAt: true },
    });
    if (!provider) throw new NotFoundException('Supplier not found.');
    if (provider.status !== ProviderStatus.ACTIVE || provider.archivedAt) {
      throw new BadRequestException('A component can only be associated with an active supplier.');
    }
    return provider;
  }

  private async validateItineraryDay(
    packageId: string,
    dayId: string | null,
  ): Promise<string | null> {
    if (!dayId) return null;
    const day = await this.prisma.itineraryDay.findFirst({
      where: { id: dayId, packageId },
      select: { id: true },
    });
    if (!day) throw new BadRequestException('Itinerary day must belong to this package.');
    return day.id;
  }

  private separatePrice(
    included: boolean,
    amountInput: string | undefined,
    currencyInput: string | undefined,
    fallbackCurrency: string,
  ) {
    if (included) {
      if (amountInput !== undefined || currencyInput !== undefined) {
        throw new BadRequestException('Included components cannot have a separate selling price.');
      }
      return { sellingAmount: 0n, sellingCurrencyCode: normalizeCurrencyCode(fallbackCurrency) };
    }
    if (!amountInput || !currencyInput) {
      throw new BadRequestException(
        'Separate price amount and currency are required for non-included components.',
      );
    }
    const sellingAmount = parseNonnegativeBigInt(amountInput, 'separatePriceAmount');
    if (sellingAmount === 0n)
      throw new BadRequestException('A separately priced component must have a positive price.');
    return { sellingAmount, sellingCurrencyCode: normalizeCurrencyCode(currencyInput) };
  }

  private validateCostPair(amount: bigint | null, currency: string | null): void {
    if ((amount === null) !== (currency === null)) {
      throw new BadRequestException(
        'Supplier cost amount and currency must be supplied or cleared together.',
      );
    }
    if (amount !== null && amount < 0n)
      throw new BadRequestException('Supplier cost cannot be negative.');
    if (currency !== null) normalizeCurrencyCode(currency);
  }

  private validateExactIds(currentIds: string[], requestedIds: string[], label: string): void {
    const current = new Set(currentIds);
    if (requestedIds.length !== current.size || requestedIds.some((id) => !current.has(id))) {
      throw new BadRequestException(
        `The ${label} order must contain each existing item exactly once.`,
      );
    }
  }

  private toAdminComponent(
    component: Prisma.PackageComponentGetPayload<{ select: typeof componentSelect }>,
  ) {
    return {
      ...component,
      supplierCostAmount: component.supplierCostAmount?.toString(10) ?? null,
      supplierCurrencyCode: component.supplierCurrencyCode?.trim() ?? null,
      sellingAmount: component.sellingAmount.toString(10),
      sellingCurrencyCode: component.sellingCurrencyCode.trim(),
    };
  }

  private translateWriteError(error: unknown, resource: string): never {
    if (isUniqueConflict(error))
      throw new ConflictException(`${resource} order or position conflicts with an existing item.`);
    throw error;
  }
}
