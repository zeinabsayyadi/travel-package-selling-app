import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../database/prisma.service.js';
import { normalizeEmail, normalizeIranianPhone } from '../auth/identity.js';
import type { UpdateProfileDto } from './dto/update-profile.dto.js';

export interface AuthenticatedPrincipal {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  roles: string[];
  permissions: string[];
}

export interface PublicUser {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  roles: string[];
  permissions: string[];
  createdAt: Date;
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async findAuthenticatedPrincipal(userId: string): Promise<AuthenticatedPrincipal | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        status: true,
        roles: {
          select: {
            role: {
              select: {
                name: true,
                permissions: {
                  select: { permission: { select: { key: true } } },
                },
              },
            },
          },
        },
      },
    });

    if (!user || user.status !== 'ACTIVE') return null;

    const roleNames = user.roles.map(({ role }) => role.name);
    const permissions = new Set(
      user.roles.flatMap(({ role }) => role.permissions.map(({ permission }) => permission.key)),
    );

    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      roles: roleNames,
      permissions: [...permissions],
    };
  }

  async getPublicUser(userId: string): Promise<PublicUser | null> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        status: true,
        createdAt: true,
        roles: {
          select: {
            role: {
              select: {
                name: true,
                permissions: { select: { permission: { select: { key: true } } } },
              },
            },
          },
        },
      },
    });

    if (!user || user.status !== 'ACTIVE') return null;

    return {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      roles: user.roles.map(({ role }) => role.name),
      permissions: [
        ...new Set(
          user.roles.flatMap(({ role }) =>
            role.permissions.map(({ permission }) => permission.key),
          ),
        ),
      ],
      createdAt: user.createdAt,
    };
  }

  async updateProfile(userId: string, input: UpdateProfileDto): Promise<PublicUser> {
    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { email: true, phone: true },
    });
    if (!existing) throw new NotFoundException('User not found.');

    const email =
      input.email === undefined
        ? existing.email
        : input.email === null
          ? null
          : normalizeEmail(input.email);
    let phone = existing.phone;
    if (input.phone !== undefined) {
      phone = input.phone === null ? null : normalizeIranianPhone(input.phone);
      if (input.phone !== null && !phone) {
        throw new BadRequestException('Provide a valid Iranian mobile number.');
      }
    }
    if (!email && !phone) {
      throw new BadRequestException('Keep at least one email address or Iranian mobile number.');
    }

    try {
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          ...(input.fullName !== undefined ? { fullName: input.fullName.trim() } : {}),
          ...(input.email !== undefined ? { email } : {}),
          ...(input.phone !== undefined ? { phone } : {}),
        },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Unable to update profile with the provided details.');
      }
      throw error;
    }

    const updated = await this.getPublicUser(userId);
    if (!updated) throw new NotFoundException('User not found.');
    return updated;
  }
}
