import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { UsersService, type AuthenticatedPrincipal } from '../users/users.service.js';

type AuthenticatedRequest = Request & { user?: AuthenticatedPrincipal };

@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly usersService: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    const match = typeof authorization === 'string'
      ? /^Bearer ([A-Za-z0-9._~-]+)$/.exec(authorization)
      : null;
    if (!match) throw new UnauthorizedException('Unauthorized');

    try {
      const payload = await this.jwtService.verifyAsync<Record<string, unknown>>(match[1]);
      if (
        typeof payload.sub !== 'string' ||
        typeof payload.jti !== 'string' ||
        !payload.jti
      ) {
        throw new UnauthorizedException('Unauthorized');
      }

      const user = await this.usersService.findAuthenticatedPrincipal(payload.sub);
      if (!user) throw new UnauthorizedException('Unauthorized');
      request.user = user;
      return true;
    } catch {
      throw new UnauthorizedException('Unauthorized');
    }
  }
}
