import { createParamDecorator, ExecutionContext, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import type { AuthenticatedPrincipal } from '../users/users.service.js';

export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedPrincipal => {
    const request = context.switchToHttp().getRequest<Request & { user?: AuthenticatedPrincipal }>();
    if (!request.user) throw new UnauthorizedException('Unauthorized');
    return request.user;
  },
);
