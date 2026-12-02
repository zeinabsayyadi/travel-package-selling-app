import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  async getCustomerRoleId(): Promise<string> {
    const role = await this.prisma.role.findUnique({
      where: { name: 'CUSTOMER' },
      select: { id: true },
    });
    if (!role) throw new InternalServerErrorException('Registration is temporarily unavailable.');
    return role.id;
  }
}
