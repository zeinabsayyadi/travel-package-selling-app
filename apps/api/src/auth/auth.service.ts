import { createHash, randomBytes, randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import argon2 from 'argon2';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../database/prisma.service.js';
import { RolesService } from '../roles/roles.service.js';
import { UsersService, type PublicUser } from '../users/users.service.js';
import { normalizeEmail, normalizeIranianPhone, normalizeLoginIdentifier } from './identity.js';
import type { LoginDto } from './dto/login.dto.js';
import type { RegisterDto } from './dto/register.dto.js';
import type { ChangePasswordDto } from './dto/change-password.dto.js';

export interface AuthResult {
  accessToken: string;
  expiresIn: number;
  refreshToken: string;
  user: PublicUser;
}

type RotationResult = { kind: 'success'; userId: string } | { kind: 'invalid' };

function hashRefreshToken(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

@Injectable()
export class AuthService implements OnModuleInit {
  private dummyPasswordHash = '';
  private readonly accessTtlSeconds: number;
  private readonly refreshTtlDays: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly usersService: UsersService,
    private readonly rolesService: RolesService,
  ) {
    this.accessTtlSeconds = this.config.getOrThrow<number>('JWT_ACCESS_TTL_SECONDS');
    this.refreshTtlDays = this.config.getOrThrow<number>('AUTH_REFRESH_TTL_DAYS');
  }

  async onModuleInit(): Promise<void> {
    this.dummyPasswordHash = await argon2.hash(randomBytes(32).toString('hex'), {
      type: argon2.argon2id,
    });
  }

  async register(input: RegisterDto): Promise<AuthResult> {
    const email = input.email ? normalizeEmail(input.email) : null;
    let phone: string | null = null;
    if (input.phone) {
      phone = normalizeIranianPhone(input.phone);
      if (!phone) throw new BadRequestException('Provide a valid Iranian mobile number.');
    }
    if (!email && !phone) {
      throw new BadRequestException('Provide an email address or Iranian mobile number.');
    }

    const duplicate = await this.prisma.user.findFirst({
      where: {
        OR: [...(email ? [{ email }] : []), ...(phone ? [{ phone }] : [])],
      },
      select: { id: true },
    });
    if (duplicate) throw new ConflictException('Unable to register with the provided details.');

    const passwordHash = await argon2.hash(input.password, { type: argon2.argon2id });
    const customerRoleId = await this.rolesService.getCustomerRoleId();
    const refreshToken = this.newRefreshToken();
    const familyId = randomUUID();
    const expiresAt = this.refreshExpiry();

    let userId: string;
    try {
      const user = await this.prisma.$transaction(async (transaction) => {
        const created = await transaction.user.create({
          data: {
            fullName: input.fullName.trim(),
            email,
            phone,
            passwordHash,
            roles: { create: { roleId: customerRoleId } },
          },
          select: { id: true },
        });
        await transaction.authSession.create({
          data: {
            familyId,
            userId: created.id,
            tokenHash: hashRefreshToken(refreshToken),
            expiresAt,
          },
        });
        return created;
      });
      userId = user.id;
    } catch (error) {
      if (isUniqueConstraintError(error)) {
        throw new ConflictException('Unable to register with the provided details.');
      }
      throw error;
    }

    return this.issueCredentials(userId, refreshToken);
  }

  async login(input: LoginDto): Promise<AuthResult> {
    const identifier = normalizeLoginIdentifier(input.identifier);
    const user = identifier
      ? await this.prisma.user.findFirst({
          where:
            identifier.kind === 'email' ? { email: identifier.value } : { phone: identifier.value },
          select: { id: true, passwordHash: true, status: true },
        })
      : null;

    const candidateHash = user?.passwordHash || this.dummyPasswordHash;
    let passwordMatches = false;
    try {
      passwordMatches = await argon2.verify(candidateHash, input.password);
    } catch {
      passwordMatches = false;
    }

    if (!user || !passwordMatches || user.status !== 'ACTIVE' || !user.passwordHash) {
      throw new UnauthorizedException('Invalid credentials.');
    }

    const refreshToken = this.newRefreshToken();
    await this.prisma.authSession.create({
      data: {
        familyId: randomUUID(),
        userId: user.id,
        tokenHash: hashRefreshToken(refreshToken),
        expiresAt: this.refreshExpiry(),
      },
    });
    return this.issueCredentials(user.id, refreshToken);
  }

  async rotateRefreshToken(rawToken: string | undefined): Promise<AuthResult> {
    if (!rawToken || rawToken.length > 128) {
      throw new UnauthorizedException('Invalid refresh token.');
    }

    const now = new Date();
    const previousHash = hashRefreshToken(rawToken);
    const nextRefreshToken = this.newRefreshToken();
    const result = await this.prisma.$transaction(async (transaction): Promise<RotationResult> => {
      const session = await transaction.authSession.findUnique({
        where: { tokenHash: previousHash },
        include: { user: { select: { status: true } } },
      });
      if (!session) return { kind: 'invalid' };

      if (session.rotatedAt || session.revokedAt) {
        await this.revokeFamily(transaction, session.familyId, now);
        return { kind: 'invalid' };
      }
      if (session.expiresAt <= now || session.user.status !== 'ACTIVE') {
        await this.revokeFamily(transaction, session.familyId, now);
        return { kind: 'invalid' };
      }

      const claimed = await transaction.authSession.updateMany({
        where: {
          id: session.id,
          tokenHash: previousHash,
          rotatedAt: null,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: { rotatedAt: now },
      });
      if (claimed.count !== 1) {
        await this.revokeFamily(transaction, session.familyId, now);
        return { kind: 'invalid' };
      }

      await transaction.authSession.create({
        data: {
          familyId: session.familyId,
          userId: session.userId,
          tokenHash: hashRefreshToken(nextRefreshToken),
          expiresAt: this.refreshExpiry(now),
        },
      });
      return { kind: 'success', userId: session.userId };
    });

    if (result.kind !== 'success') {
      throw new UnauthorizedException('Invalid refresh token.');
    }

    return this.issueCredentials(result.userId, nextRefreshToken);
  }

  async logout(rawToken: string | undefined): Promise<void> {
    if (!rawToken || rawToken.length > 128) return;
    const session = await this.prisma.authSession.findUnique({
      where: { tokenHash: hashRefreshToken(rawToken) },
      select: { familyId: true },
    });
    if (!session) return;
    await this.prisma.authSession.updateMany({
      where: { familyId: session.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async logoutAll(userId: string): Promise<void> {
    await this.prisma.authSession.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async changePassword(userId: string, input: ChangePasswordDto): Promise<void> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { passwordHash: true, status: true },
    });
    if (!user || user.status !== 'ACTIVE' || !user.passwordHash) {
      throw new UnauthorizedException('Current password is incorrect.');
    }

    let matches = false;
    try {
      matches = await argon2.verify(user.passwordHash, input.currentPassword);
    } catch {
      matches = false;
    }
    if (!matches) throw new UnauthorizedException('Current password is incorrect.');
    if (input.currentPassword === input.newPassword) {
      throw new BadRequestException('Choose a password different from the current password.');
    }

    const passwordHash = await argon2.hash(input.newPassword, { type: argon2.argon2id });
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
      this.prisma.authSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);
  }

  private async issueCredentials(userId: string, refreshToken: string): Promise<AuthResult> {
    const user = await this.usersService.getPublicUser(userId);
    if (!user) throw new UnauthorizedException('Invalid credentials.');

    const accessToken = await this.jwtService.signAsync(
      {},
      {
        subject: userId,
        jwtid: randomUUID(),
      },
    );
    return {
      accessToken,
      expiresIn: this.accessTtlSeconds,
      refreshToken,
      user,
    };
  }

  private newRefreshToken(): string {
    return randomBytes(32).toString('base64url');
  }

  private refreshExpiry(from = new Date()): Date {
    return new Date(from.getTime() + this.refreshTtlDays * 24 * 60 * 60 * 1000);
  }

  private async revokeFamily(
    transaction: Prisma.TransactionClient,
    familyId: string,
    at: Date,
  ): Promise<void> {
    await transaction.authSession.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: at },
    });
  }
}
