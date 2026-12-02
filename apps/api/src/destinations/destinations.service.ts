import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DestinationType, Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../database/prisma.service.js';
import { isUniqueConflict, validateExternalImageUrl } from '../common/domain-values.js';
import { paginated } from '../common/dto/pagination-query.dto.js';
import {
  DestinationLifecycleAction,
  type CreateDestinationDto,
  type DestinationListQueryDto,
  type DestinationLifecycleDto,
  type UpdateDestinationDto,
} from './dto/destination.dto.js';
import type { CreateImageDto, ReorderImagesDto, UpdateImageDto } from '../common/dto/image.dto.js';

const publicDestinationSelect = {
  id: true,
  name: true,
  slug: true,
  type: true,
  countryCode: true,
  province: true,
  description: true,
  isFeatured: true,
  parent: { select: { id: true, name: true, slug: true, type: true } },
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
} satisfies Prisma.DestinationSelect;

const adminDestinationSelect = {
  ...publicDestinationSelect,
  isActive: true,
  archivedAt: true,
  parentId: true,
  createdAt: true,
  updatedAt: true,
  children: { select: { id: true, name: true, slug: true, isActive: true, archivedAt: true } },
  _count: { select: { packages: true, products: true } },
} satisfies Prisma.DestinationSelect;

type PublicDestination = Prisma.DestinationGetPayload<{ select: typeof publicDestinationSelect }>;
type AdminDestination = Prisma.DestinationGetPayload<{ select: typeof adminDestinationSelect }>;

@Injectable()
export class DestinationsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPublic(query: DestinationListQueryDto, featuredOnly = false) {
    const where: Prisma.DestinationWhereInput = {
      isActive: true,
      archivedAt: null,
      ...(featuredOnly || query.featured ? { isFeatured: true } : {}),
      ...(query.type ? { type: query.type } : {}),
      ...(query.countryCode ? { countryCode: query.countryCode } : {}),
      ...(query.parentId ? { parentId: query.parentId } : {}),
      ...(query.search ? { name: { contains: query.search, mode: 'insensitive' } } : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.destination.findMany({
        where,
        select: publicDestinationSelect,
        orderBy: [{ isFeatured: 'desc' }, { name: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.destination.count({ where }),
    ]);
    return paginated(
      rows.map((row) => this.toPublic(row)),
      total,
      query.page,
      query.pageSize,
    );
  }

  async getPublicBySlug(slug: string) {
    const destination = await this.prisma.destination.findFirst({
      where: { slug, isActive: true, archivedAt: null },
      select: publicDestinationSelect,
    });
    if (!destination) throw new NotFoundException('Destination not found.');
    return this.toPublic(destination);
  }

  async listAdmin(query: DestinationListQueryDto) {
    const where: Prisma.DestinationWhereInput = {
      ...(query.type ? { type: query.type } : {}),
      ...(query.countryCode ? { countryCode: query.countryCode } : {}),
      ...(query.parentId ? { parentId: query.parentId } : {}),
      ...(query.featured !== undefined ? { isFeatured: query.featured } : {}),
      ...(query.search ? { name: { contains: query.search, mode: 'insensitive' } } : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.destination.findMany({
        where,
        select: adminDestinationSelect,
        orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.destination.count({ where }),
    ]);
    return paginated(
      rows.map((row) => this.toAdmin(row)),
      total,
      query.page,
      query.pageSize,
    );
  }

  async getAdminById(id: string) {
    const destination = await this.prisma.destination.findUnique({
      where: { id },
      select: adminDestinationSelect,
    });
    if (!destination) throw new NotFoundException('Destination not found.');
    return this.toAdmin(destination);
  }

  async create(input: CreateDestinationDto) {
    const countryCode = await this.validateHierarchy(input.type, input.parentId ?? null);
    if (input.type === DestinationType.COUNTRY && !input.countryCode) {
      throw new BadRequestException('Country destinations require a country code.');
    }
    if (input.countryCode && countryCode && input.countryCode !== countryCode) {
      throw new BadRequestException('A child destination must use its parent country code.');
    }
    if (input.isFeatured && input.isActive === false) {
      throw new BadRequestException('Inactive destinations cannot be featured.');
    }

    try {
      const destination = await this.prisma.destination.create({
        data: {
          name: input.name,
          slug: input.slug,
          type: input.type,
          countryCode: input.countryCode ?? countryCode,
          province: input.province,
          description: input.description,
          parentId: input.parentId ?? null,
          isActive: input.isActive ?? true,
          isFeatured: input.isFeatured ?? false,
        },
        select: adminDestinationSelect,
      });
      return this.toAdmin(destination);
    } catch (error) {
      this.translateWriteError(error);
    }
  }

  async update(id: string, input: UpdateDestinationDto) {
    const existing = await this.prisma.destination.findUnique({
      where: { id },
      select: {
        id: true,
        type: true,
        countryCode: true,
        parentId: true,
        isActive: true,
        archivedAt: true,
      },
    });
    if (!existing) throw new NotFoundException('Destination not found.');
    if (existing.archivedAt && input.isActive === true) {
      throw new ConflictException('Restore an archived destination through its lifecycle action.');
    }

    const nextType = input.type ?? existing.type;
    const nextParentId = input.parentId === undefined ? existing.parentId : input.parentId;
    const inheritedCountryCode = await this.validateHierarchy(nextType, nextParentId, id);
    const nextCountryCode =
      input.countryCode ??
      (input.parentId !== undefined ? inheritedCountryCode : existing.countryCode);
    if (nextType === DestinationType.COUNTRY && !nextCountryCode) {
      throw new BadRequestException('Country destinations require a country code.');
    }
    if (input.countryCode && inheritedCountryCode && input.countryCode !== inheritedCountryCode) {
      throw new BadRequestException('A child destination must use its parent country code.');
    }
    if (input.isFeatured === true && (input.isActive === false || !existing.isActive)) {
      throw new BadRequestException('Inactive destinations cannot be featured.');
    }
    if (input.isActive === false) await this.ensureNoActiveChildren(id);

    try {
      const destination = await this.prisma.destination.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.slug !== undefined ? { slug: input.slug } : {}),
          ...(input.type !== undefined ? { type: input.type } : {}),
          ...(input.countryCode !== undefined || input.parentId !== undefined
            ? { countryCode: nextCountryCode }
            : {}),
          ...(input.province !== undefined ? { province: input.province } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.parentId !== undefined ? { parentId: input.parentId } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          ...(input.isFeatured !== undefined ? { isFeatured: input.isFeatured } : {}),
          ...(input.isActive === false ? { isFeatured: false } : {}),
        },
        select: adminDestinationSelect,
      });
      return this.toAdmin(destination);
    } catch (error) {
      this.translateWriteError(error);
    }
  }

  async applyLifecycle(id: string, input: DestinationLifecycleDto) {
    const destination = await this.prisma.destination.findUnique({
      where: { id },
      select: { id: true, type: true, parentId: true },
    });
    if (!destination) throw new NotFoundException('Destination not found.');
    if (
      input.action === DestinationLifecycleAction.DEACTIVATE ||
      input.action === DestinationLifecycleAction.ARCHIVE
    ) {
      await this.ensureNoActiveChildren(id);
    }
    if (input.action === DestinationLifecycleAction.ACTIVATE && destination.parentId) {
      await this.validateHierarchy(destination.type, destination.parentId, id);
    }
    await this.prisma.destination.update({
      where: { id },
      data:
        input.action === DestinationLifecycleAction.ARCHIVE
          ? { isActive: false, isFeatured: false, archivedAt: new Date() }
          : input.action === DestinationLifecycleAction.DEACTIVATE
            ? { isActive: false, isFeatured: false }
            : { isActive: true, archivedAt: null },
    });
    return this.getAdminById(id);
  }

  async createImage(destinationId: string, input: CreateImageDto) {
    await this.requireDestination(destinationId);
    const imageUrl = validateExternalImageUrl(input.imageUrl);
    try {
      const image = await this.prisma.$transaction(async (transaction) => {
        const last = await transaction.destinationImage.findFirst({
          where: { destinationId },
          orderBy: { position: 'desc' },
          select: { position: true },
        });
        const count = await transaction.destinationImage.count({ where: { destinationId } });
        if (count >= 100) throw new ConflictException('A destination can have at most 100 images.');
        const position = input.position ?? (last?.position ?? 0) + 1;
        if (input.isPrimary) {
          await transaction.destinationImage.updateMany({
            where: { destinationId, isPrimary: true },
            data: { isPrimary: false },
          });
        }
        return transaction.destinationImage.create({
          data: {
            destinationId,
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
      return image;
    } catch (error) {
      this.translateWriteError(error);
    }
  }

  async updateImage(destinationId: string, imageId: string, input: UpdateImageDto) {
    const existing = await this.prisma.destinationImage.findFirst({
      where: { id: imageId, destinationId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Destination image not found.');
    try {
      return await this.prisma.$transaction(async (transaction) => {
        if (input.isPrimary) {
          await transaction.destinationImage.updateMany({
            where: { destinationId, isPrimary: true, id: { not: imageId } },
            data: { isPrimary: false },
          });
        }
        return transaction.destinationImage.update({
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
      this.translateWriteError(error);
    }
  }

  async deleteImage(destinationId: string, imageId: string) {
    const deleted = await this.prisma.destinationImage.deleteMany({
      where: { id: imageId, destinationId },
    });
    if (deleted.count !== 1) throw new NotFoundException('Destination image not found.');
    return { success: true };
  }

  async reorderImages(destinationId: string, input: ReorderImagesDto) {
    await this.requireDestination(destinationId);
    await this.prisma.$transaction(async (transaction) => {
      const current = await transaction.destinationImage.findMany({
        where: { destinationId },
        select: { id: true, position: true },
      });
      this.validateExactIds(
        current.map((image) => image.id),
        input.imageIds,
        'image',
      );
      const offset = Math.max(0, ...current.map((image) => image.position)) + current.length + 1;
      await transaction.destinationImage.updateMany({
        where: { destinationId },
        data: { position: { increment: offset } },
      });
      for (const [index, id] of input.imageIds.entries()) {
        await transaction.destinationImage.update({ where: { id }, data: { position: index + 1 } });
      }
    });
    return this.getAdminById(destinationId);
  }

  private async validateHierarchy(
    type: DestinationType,
    parentId: string | null,
    selfId?: string,
  ): Promise<string | null> {
    if (type === DestinationType.COUNTRY && parentId) {
      throw new BadRequestException('Country destinations cannot have a parent.');
    }
    if (!parentId) return null;

    let cursor: string | null = parentId;
    let parentCountryCode: string | null = null;
    let directParentType: DestinationType | null = null;
    const visited = new Set<string>();
    while (cursor) {
      if (cursor === selfId || visited.has(cursor)) {
        throw new BadRequestException('Destination hierarchy cannot contain a cycle.');
      }
      if (visited.size >= 100) throw new BadRequestException('Destination hierarchy is too deep.');
      visited.add(cursor);
      const ancestor: {
        id: string;
        type: DestinationType;
        parentId: string | null;
        countryCode: string | null;
        isActive: boolean;
        archivedAt: Date | null;
      } | null = await this.prisma.destination.findUnique({
        where: { id: cursor },
        select: {
          id: true,
          type: true,
          parentId: true,
          countryCode: true,
          isActive: true,
          archivedAt: true,
        },
      });
      if (!ancestor) throw new NotFoundException('Parent destination not found.');
      if (!ancestor.isActive || ancestor.archivedAt) {
        throw new BadRequestException('A destination parent must be active and not archived.');
      }
      if (cursor === parentId) directParentType = ancestor.type;
      if (ancestor.countryCode && !parentCountryCode)
        parentCountryCode = ancestor.countryCode.trim();
      if (ancestor.type === DestinationType.COUNTRY)
        parentCountryCode = ancestor.countryCode?.trim() ?? parentCountryCode;
      cursor = ancestor.parentId;
    }
    if (directParentType === DestinationType.COUNTRY && type === DestinationType.COUNTRY) {
      throw new BadRequestException('Country destinations cannot be nested.');
    }
    if (directParentType === DestinationType.CITY || directParentType === DestinationType.OTHER) {
      throw new BadRequestException('A city or other destination cannot be a parent.');
    }
    return parentCountryCode;
  }

  private async ensureNoActiveChildren(id: string): Promise<void> {
    const activeChildren = await this.prisma.destination.count({
      where: { parentId: id, isActive: true, archivedAt: null },
    });
    if (activeChildren) {
      throw new ConflictException('Deactivate or archive child destinations first.');
    }
  }

  private async requireDestination(id: string): Promise<void> {
    const exists = await this.prisma.destination.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!exists) throw new NotFoundException('Destination not found.');
  }

  private validateExactIds(currentIds: string[], requestedIds: string[], label: string): void {
    const current = new Set(currentIds);
    if (requestedIds.length !== current.size || requestedIds.some((id) => !current.has(id))) {
      throw new BadRequestException(
        `The ${label} order must contain each existing item exactly once.`,
      );
    }
  }

  private toPublic(destination: PublicDestination) {
    return {
      id: destination.id,
      name: destination.name,
      slug: destination.slug,
      type: destination.type,
      countryCode: destination.countryCode?.trim() ?? null,
      province: destination.province,
      description: destination.description,
      isFeatured: destination.isFeatured,
      parent: destination.parent,
      images: destination.images,
    };
  }

  private toAdmin(destination: AdminDestination) {
    return {
      ...this.toPublic(destination),
      parentId: destination.parentId,
      isActive: destination.isActive,
      archivedAt: destination.archivedAt,
      children: destination.children,
      references: { packages: destination._count.packages, products: destination._count.products },
      createdAt: destination.createdAt,
      updatedAt: destination.updatedAt,
    };
  }

  private translateWriteError(error: unknown): never {
    if (isUniqueConflict(error))
      throw new ConflictException('A destination or image with these details already exists.');
    throw error;
  }
}
