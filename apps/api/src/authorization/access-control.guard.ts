import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { AuthenticatedPrincipal } from '../users/users.service.js';

const REQUIRED_ROLES = 'authorization:roles';
const REQUIRED_PERMISSIONS = 'authorization:permissions';

export const RequireRoles = (...roles: string[]) => SetMetadata(REQUIRED_ROLES, roles);
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(REQUIRED_PERMISSIONS, permissions);

type AuthenticatedRequest = Request & { user?: AuthenticatedPrincipal };

@Injectable()
export class AccessControlGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<string[]>(REQUIRED_ROLES, [
      context.getHandler(),
      context.getClass(),
    ]);
    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      REQUIRED_PERMISSIONS,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles?.length && !requiredPermissions?.length) return true;

    const user = context.switchToHttp().getRequest<AuthenticatedRequest>().user;
    if (!user) throw new UnauthorizedException('Unauthorized');

    if (requiredRoles?.length && !requiredRoles.some((role) => user.roles.includes(role))) {
      throw new ForbiddenException('Forbidden');
    }

    if (
      requiredPermissions?.length &&
      !requiredPermissions.every((permission) => user.permissions.includes(permission))
    ) {
      throw new ForbiddenException('Forbidden');
    }

    return true;
  }
}
