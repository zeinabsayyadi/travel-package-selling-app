import assert from 'node:assert/strict';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { test } from 'node:test';
import {
  AccessControlGuard,
  RequirePermissions,
  RequireRoles,
} from '../src/authorization/access-control.guard.js';
import { BookingsController } from '../src/bookings/bookings.controller.js';
import { AdminBookingsController } from '../src/bookings/admin-bookings.controller.js';
import { CartController } from '../src/cart/cart.controller.js';
import { CheckoutController } from '../src/checkout/checkout.controller.js';
import { AdminOrdersController } from '../src/orders/admin-orders.controller.js';
import { AdminDashboardController } from '../src/admin-dashboard/admin-dashboard.controller.js';
import type { AuthenticatedPrincipal } from '../src/users/users.service.js';

const guard = new AccessControlGuard(new Reflector());

function contextFor(
  handler: (...args: never[]) => unknown,
  user?: AuthenticatedPrincipal,
  controller: object = class TestController {},
): Parameters<AccessControlGuard['canActivate']>[0] {
  return {
    getHandler: () => handler,
    getClass: () => controller,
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

  assert.equal(
    guard.canActivate(contextFor(handler, principal(['ADMIN'], ['orders.read', 'orders.manage']))),
    true,
  );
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

test('booking coordination endpoints require current bookings permissions', () => {
  const list = AdminBookingsController.prototype.list;
  const transition = AdminBookingsController.prototype.transition;

  for (const role of ['ADMIN', 'SUPER_ADMIN']) {
    assert.equal(
      guard.canActivate(
        contextFor(list, principal([role], ['bookings.read']), AdminBookingsController),
      ),
      true,
    );
    assert.equal(
      guard.canActivate(
        contextFor(transition, principal([role], ['bookings.manage']), AdminBookingsController),
      ),
      true,
    );
  }
  assert.throws(
    () =>
      guard.canActivate(
        contextFor(list, principal(['CUSTOMER'], ['bookings.read']), AdminBookingsController),
      ),
    ForbiddenException,
  );
  assert.deepEqual(Reflect.getMetadata('authorization:roles', AdminBookingsController), [
    'ADMIN',
    'SUPER_ADMIN',
  ]);
  assert.throws(
    () =>
      guard.canActivate(
        contextFor(transition, principal(['CUSTOMER'], []), AdminBookingsController),
      ),
    ForbiddenException,
  );
  assert.throws(() => guard.canActivate(contextFor(transition)), UnauthorizedException);
});

test('order administration endpoints enforce distinct permissions', () => {
  const permissions = [
    [AdminOrdersController.prototype.list, 'orders.read'],
    [AdminOrdersController.prototype.get, 'orders.read'],
    [AdminOrdersController.prototype.changeStatus, 'orders.status.manage'],
    [AdminOrdersController.prototype.notes, 'orders.notes.manage'],
    [AdminOrdersController.prototype.addNote, 'orders.notes.manage'],
    [AdminOrdersController.prototype.cancellationQueue, 'orders.cancellations.read'],
    [AdminOrdersController.prototype.decideCancellation, 'orders.cancellations.decide'],
  ] as const;

  for (const [handler, permission] of permissions) {
    for (const role of ['ADMIN', 'SUPER_ADMIN']) {
      assert.equal(
        guard.canActivate(
          contextFor(handler, principal([role], [permission]), AdminOrdersController),
        ),
        true,
      );
    }
    assert.throws(
      () =>
        guard.canActivate(
          contextFor(handler, principal(['CUSTOMER'], [permission]), AdminOrdersController),
        ),
      ForbiddenException,
    );
  }
  assert.throws(
    () =>
      guard.canActivate(
        contextFor(
          AdminOrdersController.prototype.changeStatus,
          principal(['ADMIN'], ['orders.read']),
          AdminOrdersController,
        ),
      ),
    ForbiddenException,
  );
});

test('dashboard overview requires the admin role and dashboard permission', () => {
  const overview = AdminDashboardController.prototype.overview;
  assert.equal(
    guard.canActivate(
      contextFor(overview, principal(['ADMIN'], ['dashboard.read']), AdminDashboardController),
    ),
    true,
  );
  assert.equal(
    guard.canActivate(
      contextFor(
        overview,
        principal(['SUPER_ADMIN'], ['dashboard.read']),
        AdminDashboardController,
      ),
    ),
    true,
  );
  assert.throws(
    () =>
      guard.canActivate(
        contextFor(overview, principal(['ADMIN'], ['orders.read']), AdminDashboardController),
      ),
    ForbiddenException,
  );
  assert.throws(
    () =>
      guard.canActivate(
        contextFor(overview, principal(['CUSTOMER'], ['dashboard.read']), AdminDashboardController),
      ),
    ForbiddenException,
  );
  assert.throws(
    () => guard.canActivate(contextFor(overview, undefined, AdminDashboardController)),
    UnauthorizedException,
  );
});

test('customer account endpoints allow all roles while management endpoints remain restricted', () => {
  const accountRoles = ['CUSTOMER', 'ADMIN', 'SUPER_ADMIN'];
  assert.deepEqual(Reflect.getMetadata('authorization:roles', CheckoutController), accountRoles);
  assert.deepEqual(Reflect.getMetadata('authorization:roles', CartController), accountRoles);
  assert.deepEqual(Reflect.getMetadata('authorization:roles', BookingsController), accountRoles);
  assert.deepEqual(Reflect.getMetadata('authorization:roles', AdminOrdersController), [
    'ADMIN',
    'SUPER_ADMIN',
  ]);
  assert.deepEqual(Reflect.getMetadata('authorization:roles', AdminDashboardController), [
    'ADMIN',
    'SUPER_ADMIN',
  ]);
});
