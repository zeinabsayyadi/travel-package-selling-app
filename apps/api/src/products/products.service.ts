import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  PackageComponentType,
  Prisma,
  ProductStatus,
  ProductType,
  ProviderStatus,
} from '../generated/prisma/client.js';
import { PrismaService } from '../database/prisma.service.js';
import {
  isMissingRecord,
  isUniqueConflict,
  normalizeCurrencyCode,
  parseNonnegativeBigInt,
  validateExternalImageUrl,
} from '../common/domain-values.js';
import { paginated } from '../common/dto/pagination-query.dto.js';
import type { CreateImageDto, ReorderImagesDto, UpdateImageDto } from '../common/dto/image.dto.js';
import {
  ProductLifecycleAction,
  type AdminProductListQueryDto,
  type CreateProductDto,
  type ProductLifecycleDto,
  type ProductListQueryDto,
  type UpdateProductDto,
} from './dto/product.dto.js';

const publicProductSelect = {
  id: true,
  type: true,
  title: true,
  slug: true,
  description: true,
  sellingPriceAmount: true,
  sellingCurrencyCode: true,
  isFeatured: true,
  createdAt: true,
  images: {
    orderBy: [{ isPrimary: 'desc' }, { position: 'asc' }],
    select: {
      id: true,
      imageUrl: true,
      altText: true,
      caption: true,
      position: true,
      isPrimary: true,
    },
  },
  destinations: {
    where: { destination: { isActive: true, archivedAt: null } },
    orderBy: { position: 'asc' },
    select: {
      position: true,
      destination: {
        select: { id: true, name: true, slug: true, type: true, countryCode: true, province: true },
      },
    },
  },
  flight: true,
  accommodation: true,
  activity: true,
  travelPackage: {
    select: {
      durationDays: true,
      includedServices: true,
      excludedServices: true,
      destinations: {
        where: { destination: { isActive: true, archivedAt: null } },
        orderBy: { position: 'asc' },
        select: {
          position: true,
          destination: {
            select: {
              id: true,
              name: true,
              slug: true,
              type: true,
              countryCode: true,
              province: true,
            },
          },
        },
      },
      itinerary: {
        orderBy: { dayNumber: 'asc' },
        select: { id: true, dayNumber: true, title: true, description: true },
      },
      components: {
        orderBy: { position: 'asc' },
        select: {
          id: true,
          componentType: true,
          title: true,
          description: true,
          position: true,
          quantity: true,
          isIncluded: true,
          sellingAmount: true,
          sellingCurrencyCode: true,
          itineraryDayId: true,
        },
      },
    },
  },
} satisfies Prisma.ProductSelect;

const adminProductSelect = {
  ...publicProductSelect,
  providerId: true,
  status: true,
  archivedAt: true,
  supplierCostAmount: true,
  supplierCostCurrency: true,
  updatedAt: true,
  provider: { select: { id: true, displayName: true, slug: true, status: true, archivedAt: true } },
  flight: true,
  accommodation: true,
  activity: true,
  travelPackage: {
    select: {
      id: true,
      providerId: true,
      durationDays: true,
      includedServices: true,
      excludedServices: true,
      status: true,
      destinations: {
        orderBy: { position: 'asc' },
        select: {
          position: true,
          destination: {
            select: {
              id: true,
              name: true,
              slug: true,
              type: true,
              countryCode: true,
              province: true,
              isActive: true,
              archivedAt: true,
            },
          },
        },
      },
      itinerary: {
        orderBy: { dayNumber: 'asc' },
        select: { id: true, dayNumber: true, title: true, description: true },
      },
      components: {
        orderBy: { position: 'asc' },
        select: {
          id: true,
          componentType: true,
          title: true,
          description: true,
          position: true,
          quantity: true,
          isIncluded: true,
          administrativeNotes: true,
          itineraryDayId: true,
          providerId: true,
          supplierCostAmount: true,
          supplierCurrencyCode: true,
          sellingAmount: true,
          sellingCurrencyCode: true,
        },
      },
    },
  },
} satisfies Prisma.ProductSelect;

type PublicProduct = Prisma.ProductGetPayload<{ select: typeof publicProductSelect }>;
type AdminProduct = Prisma.ProductGetPayload<{ select: typeof adminProductSelect }>;

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublic(query: ProductListQueryDto, featuredOnly = false) {
    const where = this.buildProductWhere(query, false);
    if (featuredOnly) where.isFeatured = true;
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        select: publicProductSelect,
        orderBy: this.sortOrder(query.sortBy, query.sortOrder),
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.product.count({ where }),
    ]);
    return paginated(
      rows.map((row) => this.toPublic(row)),
      total,
      query.page,
      query.pageSize,
    );
  }

  async getPublicBySlug(slug: string) {
    const product = await this.prisma.product.findFirst({
      where: {
        AND: [this.publicVisibilityWhere()],
        slug,
      },
      select: publicProductSelect,
    });
    if (!product) throw new NotFoundException('Product not found.');
    return this.toPublic(product);
  }

  async listPublicByDestinationSlug(slug: string, query: ProductListQueryDto) {
    const destination = await this.prisma.destination.findFirst({
      where: { slug, isActive: true, archivedAt: null },
      select: { id: true },
    });
    if (!destination) throw new NotFoundException('Destination not found.');
    return this.listPublic({ ...query, destinationId: destination.id });
  }

  async listAdmin(query: AdminProductListQueryDto) {
    const where = this.buildProductWhere(query, true);
    if (query.status) where.status = query.status;
    if (query.providerId) where.providerId = query.providerId;
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.product.findMany({
        where,
        select: adminProductSelect,
        orderBy: this.sortOrder(query.sortBy, query.sortOrder),
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.product.count({ where }),
    ]);
    return paginated(
      rows.map((row) => this.toAdmin(row)),
      total,
      query.page,
      query.pageSize,
    );
  }

  async getAdminById(id: string) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      select: adminProductSelect,
    });
    if (!product) throw new NotFoundException('Product not found.');
    return this.toAdmin(product);
  }

  async create(input: CreateProductDto) {
    this.validateDetailShape(input.type, input, true);
    const provider = await this.requireActiveProvider(input.providerId);
    void provider;
    const sellingPriceAmount = parseNonnegativeBigInt(
      input.sellingPriceAmount,
      'sellingPriceAmount',
    );
    const sellingCurrencyCode = normalizeCurrencyCode(input.sellingCurrencyCode);
    const supplierCostAmount =
      input.supplierCostAmount == null
        ? null
        : parseNonnegativeBigInt(input.supplierCostAmount, 'supplierCostAmount');
    const supplierCostCurrency =
      input.supplierCostCurrency == null ? null : normalizeCurrencyCode(input.supplierCostCurrency);
    this.validateCostPair(supplierCostAmount, supplierCostCurrency);
    const destinationIds = input.destinationIds ?? [];
    await this.requireActiveDestinations(destinationIds);

    const trip = input.tripPackage;
    const data: Prisma.ProductCreateInput = {
      provider: { connect: { id: input.providerId } },
      type: input.type,
      title: input.title,
      slug: input.slug,
      description: input.description,
      status: ProductStatus.DRAFT,
      isFeatured: input.isFeatured ?? false,
      supplierCostAmount,
      supplierCostCurrency,
      sellingPriceAmount,
      sellingCurrencyCode,
      ...(input.type === ProductType.FLIGHT && input.flight
        ? { flight: { create: this.flightData(input.flight) } }
        : {}),
      ...(input.type === ProductType.ACCOMMODATION && input.accommodation
        ? { accommodation: { create: input.accommodation } }
        : {}),
      ...(input.type === ProductType.ACTIVITY && input.activity
        ? { activity: { create: input.activity } }
        : {}),
      ...(input.type === ProductType.TRIP_PACKAGE && trip
        ? {
            travelPackage: {
              create: {
                provider: { connect: { id: input.providerId } },
                title: input.title,
                slug: input.slug,
                description: input.description,
                durationDays: trip.durationDays,
                includedServices: trip.includedServices ?? [],
                excludedServices: trip.excludedServices ?? [],
                priceAmount: sellingPriceAmount,
                currencyCode: sellingCurrencyCode,
                status: ProductStatus.DRAFT,
                destinations: {
                  create: destinationIds.map((destinationId, index) => ({
                    destination: { connect: { id: destinationId } },
                    position: index + 1,
                  })),
                },
              },
            },
          }
        : {}),
      ...(input.type !== ProductType.TRIP_PACKAGE
        ? {
            destinations: {
              create: destinationIds.map((destinationId, index) => ({
                destination: { connect: { id: destinationId } },
                position: index + 1,
              })),
            },
          }
        : {}),
    };

    try {
      const product = await this.prisma.product.create({ data, select: adminProductSelect });
      return this.toAdmin(product);
    } catch (error) {
      this.translateWriteError(error, 'Product');
    }
  }

  async update(id: string, input: UpdateProductDto) {
    const existing = await this.prisma.product.findUnique({
      where: { id },
      select: {
        id: true,
        type: true,
        providerId: true,
        status: true,
        archivedAt: true,
        title: true,
        slug: true,
        description: true,
        sellingPriceAmount: true,
        sellingCurrencyCode: true,
        supplierCostAmount: true,
        supplierCostCurrency: true,
        travelPackage: { select: { id: true } },
      },
    });
    if (!existing) throw new NotFoundException('Product not found.');
    if (existing.status === ProductStatus.ARCHIVED || existing.archivedAt) {
      throw new ConflictException('Archived products cannot be edited.');
    }
    this.validateDetailShape(existing.type, input, false);

    const providerId = input.providerId ?? existing.providerId;
    await this.requireActiveProvider(providerId);
    const supplierCostAmount =
      input.supplierCostAmount === undefined
        ? existing.supplierCostAmount
        : input.supplierCostAmount === null
          ? null
          : parseNonnegativeBigInt(input.supplierCostAmount, 'supplierCostAmount');
    const supplierCostCurrency =
      input.supplierCostCurrency === undefined
        ? (existing.supplierCostCurrency?.trim() ?? null)
        : input.supplierCostCurrency === null
          ? null
          : normalizeCurrencyCode(input.supplierCostCurrency);
    this.validateCostPair(supplierCostAmount, supplierCostCurrency);

    const sellingPriceAmount =
      input.sellingPriceAmount === undefined
        ? existing.sellingPriceAmount
        : parseNonnegativeBigInt(input.sellingPriceAmount, 'sellingPriceAmount');
    const sellingCurrencyCode =
      input.sellingCurrencyCode === undefined
        ? existing.sellingCurrencyCode.trim()
        : normalizeCurrencyCode(input.sellingCurrencyCode);
    const nextTitle = input.title ?? existing.title;
    const nextSlug = input.slug ?? existing.slug;
    const nextDescription =
      input.description === undefined ? existing.description : input.description;
    const destinationIds = input.destinationIds;
    if (destinationIds) await this.requireActiveDestinations(destinationIds);

    try {
      const product = await this.prisma.$transaction(async (transaction) => {
        const updated = await transaction.product.update({
          where: { id },
          data: {
            providerId,
            title: nextTitle,
            slug: nextSlug,
            description: nextDescription,
            sellingPriceAmount,
            sellingCurrencyCode,
            supplierCostAmount,
            supplierCostCurrency,
            ...(input.isFeatured !== undefined ? { isFeatured: input.isFeatured } : {}),
            ...(destinationIds && existing.type !== ProductType.TRIP_PACKAGE
              ? {
                  destinations: {
                    deleteMany: {},
                    create: destinationIds.map((destinationId, index) => ({
                      destination: { connect: { id: destinationId } },
                      position: index + 1,
                    })),
                  },
                }
              : {}),
            ...(input.flight
              ? {
                  flight: {
                    upsert: {
                      create: this.flightData(input.flight),
                      update: this.flightData(input.flight),
                    },
                  },
                }
              : {}),
            ...(input.accommodation
              ? {
                  accommodation: {
                    upsert: { create: input.accommodation, update: input.accommodation },
                  },
                }
              : {}),
            ...(input.activity
              ? { activity: { upsert: { create: input.activity, update: input.activity } } }
              : {}),
          },
        });

        if (existing.type === ProductType.TRIP_PACKAGE) {
          if (!existing.travelPackage)
            throw new ConflictException('Trip package product is missing its package record.');
          const trip = input.tripPackage;
          await transaction.travelPackage.update({
            where: { productId: id },
            data: {
              providerId,
              title: nextTitle,
              slug: nextSlug,
              description: nextDescription,
              priceAmount: sellingPriceAmount,
              currencyCode: sellingCurrencyCode,
              ...(trip
                ? {
                    durationDays: trip.durationDays,
                    includedServices: trip.includedServices ?? [],
                    excludedServices: trip.excludedServices ?? [],
                  }
                : {}),
              ...(destinationIds
                ? {
                    destinations: {
                      deleteMany: {},
                      create: destinationIds.map((destinationId, index) => ({
                        destination: { connect: { id: destinationId } },
                        position: index + 1,
                      })),
                    },
                  }
                : {}),
            },
          });
        }

        if (existing.status === ProductStatus.PUBLISHED) {
          await this.assertPublishable(id, transaction);
        }
        return updated;
      });
      return this.getAdminById(product.id);
    } catch (error) {
      this.translateWriteError(error, 'Product');
    }
  }

  async applyLifecycle(id: string, input: ProductLifecycleDto) {
    const product = await this.prisma.product.findUnique({
      where: { id },
      select: {
        id: true,
        type: true,
        status: true,
        archivedAt: true,
        travelPackage: { select: { id: true } },
      },
    });
    if (!product) throw new NotFoundException('Product not found.');
    if (input.action === ProductLifecycleAction.PUBLISH) {
      if (product.status === ProductStatus.ARCHIVED || product.archivedAt) {
        throw new ConflictException('Archived products cannot be published.');
      }
      await this.prisma.$transaction(async (transaction) => {
        await this.assertPublishable(id, transaction);
        await transaction.product.update({
          where: { id },
          data: { status: ProductStatus.PUBLISHED },
        });
        if (product.type === ProductType.TRIP_PACKAGE && product.travelPackage) {
          await transaction.travelPackage.update({
            where: { productId: id },
            data: { status: 'PUBLISHED' },
          });
        }
      });
    } else if (input.action === ProductLifecycleAction.UNPUBLISH) {
      if (product.status === ProductStatus.ARCHIVED || product.archivedAt) {
        throw new ConflictException('Archived products cannot be unpublished.');
      }
      await this.prisma.$transaction(async (transaction) => {
        await transaction.product.update({
          where: { id },
          data: { status: ProductStatus.DRAFT, isFeatured: false },
        });
        if (product.type === ProductType.TRIP_PACKAGE && product.travelPackage) {
          await transaction.travelPackage.update({
            where: { productId: id },
            data: { status: 'DRAFT' },
          });
        }
      });
    } else {
      await this.prisma.$transaction(async (transaction) => {
        await transaction.product.update({
          where: { id },
          data: { status: ProductStatus.ARCHIVED, archivedAt: new Date(), isFeatured: false },
        });
        if (product.type === ProductType.TRIP_PACKAGE && product.travelPackage) {
          await transaction.travelPackage.update({
            where: { productId: id },
            data: { status: 'ARCHIVED' },
          });
        }
      });
    }
    return this.getAdminById(id);
  }

  async createImage(productId: string, input: CreateImageDto) {
    await this.requireProduct(productId);
    const imageUrl = validateExternalImageUrl(input.imageUrl);
    try {
      return await this.prisma.$transaction(async (transaction) => {
        const last = await transaction.productImage.findFirst({
          where: { productId },
          orderBy: { position: 'desc' },
          select: { position: true },
        });
        const count = await transaction.productImage.count({ where: { productId } });
        if (count >= 100) throw new ConflictException('A product can have at most 100 images.');
        const position = input.position ?? (last?.position ?? 0) + 1;
        if (input.isPrimary) {
          await transaction.productImage.updateMany({
            where: { productId, isPrimary: true },
            data: { isPrimary: false },
          });
        }
        return transaction.productImage.create({
          data: {
            productId,
            imageUrl,
            altText: input.altText,
            caption: input.caption,
            position,
            isPrimary: input.isPrimary ?? false,
          },
          select: {
            id: true,
            imageUrl: true,
            altText: true,
            caption: true,
            position: true,
            isPrimary: true,
          },
        });
      });
    } catch (error) {
      this.translateWriteError(error, 'Product image');
    }
  }

  async updateImage(productId: string, imageId: string, input: UpdateImageDto) {
    const existing = await this.prisma.productImage.findFirst({
      where: { id: imageId, productId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Product image not found.');
    try {
      return await this.prisma.$transaction(async (transaction) => {
        if (input.isPrimary) {
          await transaction.productImage.updateMany({
            where: { productId, isPrimary: true, id: { not: imageId } },
            data: { isPrimary: false },
          });
        }
        return transaction.productImage.update({
          where: { id: imageId },
          data: {
            ...(input.imageUrl !== undefined
              ? { imageUrl: validateExternalImageUrl(input.imageUrl) }
              : {}),
            ...(input.altText !== undefined ? { altText: input.altText } : {}),
            ...(input.caption !== undefined ? { caption: input.caption } : {}),
            ...(input.position !== undefined ? { position: input.position } : {}),
            ...(input.isPrimary !== undefined ? { isPrimary: input.isPrimary } : {}),
          },
          select: {
            id: true,
            imageUrl: true,
            altText: true,
            caption: true,
            position: true,
            isPrimary: true,
          },
        });
      });
    } catch (error) {
      this.translateWriteError(error, 'Product image');
    }
  }

  async deleteImage(productId: string, imageId: string) {
    const deleted = await this.prisma.productImage.deleteMany({
      where: { id: imageId, productId },
    });
    if (deleted.count !== 1) throw new NotFoundException('Product image not found.');
    return { success: true };
  }

  async reorderImages(productId: string, input: ReorderImagesDto) {
    await this.requireProduct(productId);
    await this.prisma.$transaction(async (transaction) => {
      const current = await transaction.productImage.findMany({
        where: { productId },
        select: { id: true, position: true },
      });
      this.validateExactIds(
        current.map((image) => image.id),
        input.imageIds,
        'image',
      );
      const offset = Math.max(0, ...current.map((image) => image.position)) + current.length + 1;
      await transaction.productImage.updateMany({
        where: { productId },
        data: { position: { increment: offset } },
      });
      for (const [index, id] of input.imageIds.entries()) {
        await transaction.productImage.update({ where: { id }, data: { position: index + 1 } });
      }
    });
    return this.getAdminById(productId);
  }

  async getPackageId(productId: string): Promise<string> {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { type: true, travelPackage: { select: { id: true } } },
    });
    if (!product) throw new NotFoundException('Product not found.');
    if (product.type !== ProductType.TRIP_PACKAGE || !product.travelPackage) {
      throw new BadRequestException('Package content is only available for trip package products.');
    }
    return product.travelPackage.id;
  }

  private buildProductWhere(query: ProductListQueryDto, admin: boolean): Prisma.ProductWhereInput {
    if (query.sortBy === 'price' && !query.currencyCode) {
      throw new BadRequestException('currencyCode is required when sorting by price.');
    }
    const clauses: Prisma.ProductWhereInput[] = [];
    if (!admin) {
      clauses.push(this.publicVisibilityWhere());
    }
    if (query.type) clauses.push({ type: query.type });
    if (query.search) {
      clauses.push({
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
          { flight: { is: { airline: { contains: query.search, mode: 'insensitive' } } } },
          {
            accommodation: {
              is: { propertyName: { contains: query.search, mode: 'insensitive' } },
            },
          },
          { activity: { is: { activityType: { contains: query.search, mode: 'insensitive' } } } },
        ],
      });
    }
    if (query.destinationId) {
      const destinationFilter = {
        destinationId: query.destinationId,
        destination: { isActive: true, archivedAt: null },
      };
      clauses.push({
        OR: [
          {
            type: ProductType.TRIP_PACKAGE,
            travelPackage: { is: { destinations: { some: destinationFilter } } },
          },
          { type: { not: ProductType.TRIP_PACKAGE }, destinations: { some: destinationFilter } },
        ],
      });
    }
    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      if (!query.currencyCode) {
        throw new BadRequestException('currencyCode is required with a minimum or maximum price.');
      }
      const currencyCode = normalizeCurrencyCode(query.currencyCode);
      const minimum =
        query.minPrice === undefined
          ? undefined
          : parseNonnegativeBigInt(query.minPrice, 'minPrice');
      const maximum =
        query.maxPrice === undefined
          ? undefined
          : parseNonnegativeBigInt(query.maxPrice, 'maxPrice');
      if (minimum !== undefined && maximum !== undefined && minimum > maximum) {
        throw new BadRequestException('minPrice must not be greater than maxPrice.');
      }
      clauses.push({
        sellingCurrencyCode: currencyCode,
        sellingPriceAmount: {
          ...(minimum !== undefined ? { gte: minimum } : {}),
          ...(maximum !== undefined ? { lte: maximum } : {}),
        },
      });
    } else if (query.currencyCode) {
      clauses.push({ sellingCurrencyCode: normalizeCurrencyCode(query.currencyCode) });
    }
    if (query.minDurationDays !== undefined || query.maxDurationDays !== undefined) {
      if (
        query.minDurationDays !== undefined &&
        query.maxDurationDays !== undefined &&
        query.minDurationDays > query.maxDurationDays
      ) {
        throw new BadRequestException('minDurationDays must not be greater than maxDurationDays.');
      }
      clauses.push({
        type: ProductType.TRIP_PACKAGE,
        travelPackage: {
          is: {
            durationDays: {
              ...(query.minDurationDays !== undefined ? { gte: query.minDurationDays } : {}),
              ...(query.maxDurationDays !== undefined ? { lte: query.maxDurationDays } : {}),
            },
          },
        },
      });
    }
    return clauses.length ? { AND: clauses } : {};
  }

  private publicVisibilityWhere(): Prisma.ProductWhereInput {
    const activePackageDestination = {
      destination: { isActive: true, archivedAt: null },
    };
    return {
      status: ProductStatus.PUBLISHED,
      archivedAt: null,
      provider: { status: ProviderStatus.ACTIVE, archivedAt: null },
      OR: [
        {
          type: ProductType.TRIP_PACKAGE,
          travelPackage: { is: { destinations: { some: activePackageDestination } } },
        },
        {
          type: { not: ProductType.TRIP_PACKAGE },
          destinations: { some: activePackageDestination },
        },
      ],
    };
  }

  private sortOrder(
    sortBy: ProductListQueryDto['sortBy'],
    sortOrder: ProductListQueryDto['sortOrder'],
  ): Prisma.ProductOrderByWithRelationInput[] {
    const order: Prisma.SortOrder = sortOrder;
    const primary: Prisma.ProductOrderByWithRelationInput =
      sortBy === 'price'
        ? { sellingPriceAmount: order }
        : sortBy === 'title'
          ? { title: order }
          : { createdAt: order };
    return [primary, { id: 'asc' }];
  }

  private async requireActiveProvider(providerId: string) {
    const provider = await this.prisma.provider.findUnique({
      where: { id: providerId },
      select: { id: true, status: true, archivedAt: true },
    });
    if (!provider) throw new NotFoundException('Supplier not found.');
    if (provider.status !== ProviderStatus.ACTIVE || provider.archivedAt) {
      throw new BadRequestException('Products can only be associated with an active supplier.');
    }
    return provider;
  }

  private async requireActiveDestinations(destinationIds: string[]) {
    if (new Set(destinationIds).size !== destinationIds.length) {
      throw new BadRequestException('Destination IDs must be unique.');
    }
    if (!destinationIds.length) return [];
    const destinations = await this.prisma.destination.findMany({
      where: { id: { in: destinationIds }, isActive: true, archivedAt: null },
      select: { id: true },
    });
    if (destinations.length !== destinationIds.length) {
      throw new BadRequestException('Every associated destination must exist and be active.');
    }
    return destinations;
  }

  private async assertPublishable(id: string, transaction: Prisma.TransactionClient = this.prisma) {
    const product = await transaction.product.findUnique({
      where: { id },
      select: {
        id: true,
        type: true,
        provider: { select: { status: true, archivedAt: true } },
        sellingPriceAmount: true,
        sellingCurrencyCode: true,
        flight: true,
        accommodation: true,
        activity: true,
        travelPackage: {
          select: {
            id: true,
            durationDays: true,
            destinations: {
              where: { destination: { isActive: true, archivedAt: null } },
              select: { destinationId: true },
            },
          },
        },
        destinations: {
          where: { destination: { isActive: true, archivedAt: null } },
          select: { destinationId: true },
        },
      },
    });
    if (!product) throw new NotFoundException('Product not found.');
    if (product.provider.status !== ProviderStatus.ACTIVE || product.provider.archivedAt) {
      throw new BadRequestException('An active supplier is required to publish a product.');
    }
    if (product.sellingPriceAmount < 0n)
      throw new BadRequestException('Product selling price cannot be negative.');
    normalizeCurrencyCode(product.sellingCurrencyCode.trim());

    const hasTypeDetails =
      product.type === ProductType.FLIGHT
        ? product.flight !== null
        : product.type === ProductType.ACCOMMODATION
          ? product.accommodation !== null
          : product.type === ProductType.ACTIVITY
            ? product.activity !== null
            : product.travelPackage !== null;
    if (!hasTypeDetails)
      throw new BadRequestException('Required product-specific details are missing.');
    if (
      product.type === ProductType.TRIP_PACKAGE &&
      product.travelPackage &&
      product.travelPackage.durationDays < 1
    ) {
      throw new BadRequestException('A trip package must have a positive duration.');
    }
    const destinationCount =
      product.type === ProductType.TRIP_PACKAGE
        ? (product.travelPackage?.destinations.length ?? 0)
        : product.destinations.length;
    if (destinationCount < 1)
      throw new BadRequestException('At least one active destination is required to publish.');
  }

  private validateDetailShape(
    type: ProductType,
    input: CreateProductDto | UpdateProductDto,
    create: boolean,
  ): void {
    const matching: Record<ProductType, string> = {
      TRIP_PACKAGE: 'tripPackage',
      FLIGHT: 'flight',
      ACCOMMODATION: 'accommodation',
      ACTIVITY: 'activity',
    };
    const allowed = matching[type];
    const keys = ['tripPackage', 'flight', 'accommodation', 'activity'] as const;
    for (const key of keys) {
      const value = input[key];
      if (key !== allowed && value !== undefined) {
        throw new BadRequestException(`The ${key} details do not match product type ${type}.`);
      }
      if (create && key === allowed && value === undefined) {
        throw new BadRequestException(`The ${key} details are required for product type ${type}.`);
      }
    }
    if (create && input.supplierCostAmount != null && input.supplierCostCurrency == null) {
      throw new BadRequestException('supplierCostCurrency is required with supplierCostAmount.');
    }
    if (create && input.supplierCostCurrency != null && input.supplierCostAmount == null) {
      throw new BadRequestException('supplierCostAmount is required with supplierCostCurrency.');
    }
  }

  private flightData(input: NonNullable<CreateProductDto['flight']>) {
    if (input.originCode === input.destinationCode) {
      throw new BadRequestException('Flight origin and destination must differ.');
    }
    if (
      input.departureAt &&
      input.arrivalAt &&
      new Date(input.arrivalAt) <= new Date(input.departureAt)
    ) {
      throw new BadRequestException('Flight arrival must follow departure.');
    }
    return {
      ...input,
      departureAt: input.departureAt ? new Date(input.departureAt) : null,
      arrivalAt: input.arrivalAt ? new Date(input.arrivalAt) : null,
    };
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

  private async requireProduct(id: string): Promise<void> {
    const product = await this.prisma.product.findUnique({ where: { id }, select: { id: true } });
    if (!product) throw new NotFoundException('Product not found.');
  }

  private validateExactIds(currentIds: string[], requestedIds: string[], label: string): void {
    const current = new Set(currentIds);
    if (requestedIds.length !== current.size || requestedIds.some((id) => !current.has(id))) {
      throw new BadRequestException(
        `The ${label} order must contain each existing item exactly once.`,
      );
    }
  }

  private toPublic(product: PublicProduct) {
    const destinations =
      product.type === ProductType.TRIP_PACKAGE
        ? (product.travelPackage?.destinations.map(({ destination }) =>
            this.publicDestination(destination),
          ) ?? [])
        : product.destinations.map(({ destination }) => this.publicDestination(destination));
    const trip = product.travelPackage;
    const components = trip?.components ?? [];
    return {
      id: product.id,
      type: product.type,
      title: product.title,
      slug: product.slug,
      description: product.description,
      priceAmount: product.sellingPriceAmount.toString(10),
      currencyCode: product.sellingCurrencyCode.trim(),
      isFeatured: product.isFeatured,
      createdAt: product.createdAt,
      images: product.images,
      destinations,
      flight: product.flight,
      accommodation: product.accommodation,
      activity: product.activity,
      tripPackage: trip
        ? {
            durationDays: trip.durationDays,
            includedServices: trip.includedServices,
            excludedServices: trip.excludedServices,
            itinerary: trip.itinerary.map((day) => ({
              dayNumber: day.dayNumber,
              title: day.title,
              description: day.description,
              components: components
                .filter((component) => component.itineraryDayId === day.id)
                .map((component) => this.publicComponent(component)),
            })),
            unassignedComponents: components
              .filter((component) => component.itineraryDayId === null)
              .map((component) => this.publicComponent(component)),
          }
        : null,
    };
  }

  private publicDestination(destination: {
    id: string;
    name: string;
    slug: string;
    type: string;
    countryCode: string | null;
    province: string | null;
  }) {
    return {
      id: destination.id,
      name: destination.name,
      slug: destination.slug,
      type: destination.type,
      countryCode: destination.countryCode?.trim() ?? null,
      province: destination.province,
    };
  }

  private publicComponent(component: {
    id: string;
    componentType: PackageComponentType;
    title: string;
    description: string | null;
    position: number;
    quantity: number;
    isIncluded: boolean;
    sellingAmount: bigint;
    sellingCurrencyCode: string;
  }) {
    return {
      id: component.id,
      componentType: component.componentType,
      title: component.title,
      description: component.description,
      position: component.position,
      quantity: component.quantity,
      isIncluded: component.isIncluded,
      ...(!component.isIncluded
        ? {
            separatePriceAmount: component.sellingAmount.toString(10),
            currencyCode: component.sellingCurrencyCode.trim(),
          }
        : {}),
    };
  }

  private toAdmin(product: AdminProduct) {
    const publicView = this.toPublic(product as unknown as PublicProduct);
    return {
      ...publicView,
      providerId: product.providerId,
      provider: product.provider,
      status: product.status,
      archivedAt: product.archivedAt,
      supplierCostAmount: product.supplierCostAmount?.toString(10) ?? null,
      supplierCostCurrency: product.supplierCostCurrency?.trim() ?? null,
      updatedAt: product.updatedAt,
      package: product.travelPackage
        ? {
            id: product.travelPackage.id,
            providerId: product.travelPackage.providerId,
            status: product.travelPackage.status,
            components: product.travelPackage.components.map((component) => ({
              ...component,
              sellingAmount: component.sellingAmount.toString(10),
              sellingCurrencyCode: component.sellingCurrencyCode.trim(),
              supplierCostAmount: component.supplierCostAmount?.toString(10) ?? null,
              supplierCurrencyCode: component.supplierCurrencyCode?.trim() ?? null,
            })),
          }
        : null,
    };
  }

  private translateWriteError(error: unknown, resource: string): never {
    if (isUniqueConflict(error))
      throw new ConflictException(
        `${resource} conflicts with an existing slug, position, or primary image.`,
      );
    if (isMissingRecord(error)) throw new NotFoundException(`${resource} not found.`);
    throw error;
  }
}
