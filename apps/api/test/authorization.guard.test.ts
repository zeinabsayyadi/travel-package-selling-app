import assert from 'node:assert/strict';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { test } from 'node:test';
import {
  AccessControlGuard,
  RequirePermissions,
  RequireRoles,
} from '../src/authorization/access-control.guard.js';
import type { AuthenticatedPrincipal } from '../src/users/users.service.js';

const guard = new AccessControlGuard(new Reflector());

function contextFor(
  handler: (...args: never[]) => unknown,
  user?: AuthenticatedPrincipal,
): Parameters<AccessControlGuard['canActivate']>[0] {
  return {
    getHandler: () => handler,
    getClass: () => class TestController {},
    switchToHttp: () => ({ getRequest: () => ({ user }) }),
  } as unknown as Parameters<AccessControlGuard['canActivate']>[0];
}

function principal(roles: string[], permissions: string[]): AuthenticatedPrincipal {
  return {
    id: 'user-id',
    fullName: 'Test User',
    email: null,
    phone: null,
    roles,
    permissions,
  };
}

test('permission metadata requires all permissions from the current principal', () => {
  const handler = () => undefined;
  RequirePermissions('orders.read', 'orders.manage')(handler, {} as never, undefined as never);

  assert.equal(guard.canActivate(contextFor(handler, principal(['ADMIN'], ['orders.read', 'orders.manage']))), true);
  assert.throws(
    () => guard.canActivate(contextFor(handler, principal(['CUSTOMER'], ['orders.read']))),
    ForbiddenException,
  );
  assert.throws(() => guard.canActivate(contextFor(handler)), UnauthorizedException);
});

test('role metadata accepts any listed current role', () => {
  const handler = () => undefined;
  RequireRoles('ADMIN', 'SUPPORT')(handler, {} as never, undefined as never);

  assert.equal(guard.canActivate(contextFor(handler, principal(['SUPPORT'], []))), true);
  assert.throws(
    () => guard.canActivate(contextFor(handler, principal(['CUSTOMER'], []))),
    ForbiddenException,
  );
});
