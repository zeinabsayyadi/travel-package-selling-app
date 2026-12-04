import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { PrismaService } from '../src/database/prisma.service.js';
import { configureApplication } from '../src/configure-application.js';

const runId = randomUUID();
const slugPrefix = `phase5-cart-${runId}`;
const emailPrefix = `${slugPrefix}-`;
const origin = 'http://localhost:3000';
const largePrice = 9_007_199_254_740_993n;
const updatedLargePrice = 9_007_199_254_740_995n;

process.env.JWT_ACCESS_SECRET ??= randomBytes(48).toString('base64');
process.env.JWT_ISSUER ??= 'travel-platform-test';
process.env.JWT_AUDIENCE ??= 'travel-platform-test-client';
process.env.JWT_ACCESS_TTL_SECONDS ??= '600';
process.env.AUTH_REFRESH_TTL_DAYS ??= '30';
process.env.CORS_ORIGINS ??= origin;
process.env.NODE_ENV ??= 'test';

let baseUrl: string;
let app: import('@nestjs/common').INestApplication;
let prisma: PrismaService;
let providerId: string;
let destinationId: string;
let packageProductId: string;
let secondPackageProductId: string;
let flightProductId: string;
let secondFlightProductId: string;
let accommodationProductId: string;
let secondAccommodationProductId: string;
let activityProductId: string;
let secondActivityProductId: string;
let draftProductId: string;

async function request(
  method: string,
  path: string,
  options: { body?: unknown; token?: string } = {},
): Promise<Response> {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      origin,
      ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
    },
    ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
  });
}

async function register(suffix: string): Promise<string> {
  const response = await request('POST', '/api/v1/auth/register', {
    body: {
      fullName: `Phase Five ${suffix}`,
      email: `${emailPrefix}${suffix}@example.test`,
      password: 'Cart Test Password 42!',
    },
  });
  assert.equal(response.status, 201);
  const body = (await response.json()) as { accessToken: string };
  return body.accessToken;
}

before(async () => {
  const { NestFactory } = await import('@nestjs/core');
  const { AppModule } = await import('../src/app.module.js');
  app = await NestFactory.create(AppModule, { logger: false });
  configureApplication(app);
  prisma = app.get(PrismaService);
  await app.listen(0, '127.0.0.1');
  const address = app.getHttpServer().address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}`;

  const provider = await prisma.provider.create({
    data: {
      displayName: 'Phase Five Cart Test Provider',
      slug: `${slugPrefix}-provider`,
      type: 'TOUR_OPERATOR',
      status: 'ACTIVE',
    },
    select: { id: true },
  });
  providerId = provider.id;
  const destination = await prisma.destination.create({
    data: {
      name: 'مقصد آزمایشی سبد',
      slug: `${slugPrefix}-destination`,
      type: 'CITY',
      countryCode: 'IR',
    },
    select: { id: true },
  });
  destinationId = destination.id;

  const packageProduct = await prisma.product.create({
    data: {
      providerId,
      type: 'TRIP_PACKAGE',
      title: 'بستهٔ آزمایشی قیمت بزرگ',
      slug: `${slugPrefix}-package`,
      status: 'PUBLISHED',
      supplierCostAmount: 123456n,
      supplierCostCurrency: 'USD',
      sellingPriceAmount: largePrice,
      sellingCurrencyCode: 'TOM',
      destinations: { create: { destinationId, position: 1 } },
    },
    select: { id: true },
  });
  packageProductId = packageProduct.id;
  const trip = await prisma.travelPackage.create({
    data: {
      providerId,
      productId: packageProductId,
      title: 'بستهٔ آزمایشی قیمت بزرگ',
      slug: `${slugPrefix}-package`,
      durationDays: 2,
      priceAmount: largePrice,
      currencyCode: 'TOM',
      status: 'PUBLISHED',
      destinations: { create: { destinationId, position: 1 } },
    },
    select: { id: true },
  });
  void trip;

  const secondPackage = await prisma.product.create({
    data: {
      providerId,
      type: 'TRIP_PACKAGE',
      title: 'بستهٔ آزمایشی دوم',
      slug: `${slugPrefix}-package-second`,
      status: 'PUBLISHED',
      sellingPriceAmount: 50000n,
      sellingCurrencyCode: 'TOM',
      destinations: { create: { destinationId, position: 1 } },
    },
    select: { id: true },
  });
  secondPackageProductId = secondPackage.id;
  await prisma.travelPackage.create({
    data: {
      providerId,
      productId: secondPackageProductId,
      title: 'بستهٔ آزمایشی دوم',
      slug: `${slugPrefix}-package-second`,
      durationDays: 3,
      priceAmount: 50000n,
      currencyCode: 'TOM',
      status: 'PUBLISHED',
      destinations: { create: { destinationId, position: 1 } },
    },
  });

  const future = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const arrival = new Date(future.getTime() + 90 * 60 * 1000);
  const flightProduct = await prisma.product.create({
    data: {
      providerId,
      type: 'FLIGHT',
      title: 'پرواز آزمایشی زمان‌دار',
      slug: `${slugPrefix}-flight`,
      status: 'PUBLISHED',
      sellingPriceAmount: 12345n,
      sellingCurrencyCode: 'USD',
      destinations: { create: { destinationId, position: 1 } },
      flight: {
        create: {
          airline: 'Cart Test Airline',
          originCode: 'THR',
          destinationCode: 'AZD',
          departureAt: future,
          arrivalAt: arrival,
          durationMinutes: 90,
        },
      },
    },
    select: { id: true },
  });
  flightProductId = flightProduct.id;
  const secondFuture = new Date(Date.now() + 40 * 24 * 60 * 60 * 1000);
  const secondFlight = await prisma.product.create({
    data: {
      providerId,
      type: 'FLIGHT',
      title: 'پرواز آزمایشی دوم',
      slug: `${slugPrefix}-flight-second`,
      status: 'PUBLISHED',
      sellingPriceAmount: 14000n,
      sellingCurrencyCode: 'USD',
      destinations: { create: { destinationId, position: 1 } },
      flight: {
        create: {
          airline: 'Second Cart Test Airline',
          originCode: 'THR',
          destinationCode: 'KIH',
          departureAt: secondFuture,
          arrivalAt: new Date(secondFuture.getTime() + 90 * 60 * 1000),
          durationMinutes: 90,
        },
      },
    },
    select: { id: true },
  });
  secondFlightProductId = secondFlight.id;

  const accommodation = await prisma.product.create({
    data: {
      providerId,
      type: 'ACCOMMODATION',
      title: 'اقامتگاه بدون تاریخ',
      slug: `${slugPrefix}-accommodation`,
      status: 'PUBLISHED',
      sellingPriceAmount: 10000n,
      sellingCurrencyCode: 'TOM',
      destinations: { create: { destinationId, position: 1 } },
      accommodation: { create: { propertyName: 'اقامتگاه آزمایشی' } },
    },
    select: { id: true },
  });
  accommodationProductId = accommodation.id;
  const secondAccommodation = await prisma.product.create({
    data: {
      providerId,
      type: 'ACCOMMODATION',
      title: 'اقامتگاه دوم بدون تاریخ',
      slug: `${slugPrefix}-accommodation-second`,
      status: 'PUBLISHED',
      sellingPriceAmount: 12000n,
      sellingCurrencyCode: 'TOM',
      destinations: { create: { destinationId, position: 1 } },
      accommodation: { create: { propertyName: 'اقامتگاه آزمایشی دوم' } },
    },
    select: { id: true },
  });
  secondAccommodationProductId = secondAccommodation.id;

  const activity = await prisma.product.create({
    data: {
      providerId,
      type: 'ACTIVITY',
      title: 'تجربه بدون زمان‌بندی',
      slug: `${slugPrefix}-activity`,
      status: 'PUBLISHED',
      sellingPriceAmount: 5000n,
      sellingCurrencyCode: 'TOM',
      destinations: { create: { destinationId, position: 1 } },
      activity: { create: { activityType: 'بازدید آزمایشی' } },
    },
    select: { id: true },
  });
  activityProductId = activity.id;
  const secondActivity = await prisma.product.create({
    data: {
      providerId,
      type: 'ACTIVITY',
      title: 'تجربهٔ آزمایشی دوم',
      slug: `${slugPrefix}-activity-second`,
      status: 'PUBLISHED',
      sellingPriceAmount: 6000n,
      sellingCurrencyCode: 'TOM',
      destinations: { create: { destinationId, position: 1 } },
      activity: { create: { activityType: 'بازدید آزمایشی دوم' } },
    },
    select: { id: true },
  });
  secondActivityProductId = secondActivity.id;

  const draft = await prisma.product.create({
    data: {
      providerId,
      type: 'TRIP_PACKAGE',
      title: 'بستهٔ منتشرنشده',
      slug: `${slugPrefix}-draft`,
      status: 'DRAFT',
      sellingPriceAmount: 1000n,
      sellingCurrencyCode: 'TOM',
      destinations: { create: { destinationId, position: 1 } },
    },
    select: { id: true },
  });
  draftProductId = draft.id;
  await prisma.travelPackage.create({
    data: {
      providerId,
      productId: draftProductId,
      title: 'بستهٔ منتشرنشده',
      slug: `${slugPrefix}-draft`,
      durationDays: 1,
      priceAmount: 1000n,
      currencyCode: 'TOM',
      status: 'DRAFT',
      destinations: { create: { destinationId, position: 1 } },
    },
  });
});

after(async () => {
  if (prisma) {
    const userIds = await prisma.user.findMany({
      where: { email: { startsWith: emailPrefix } },
      select: { id: true },
    });
    await prisma.user.deleteMany({ where: { id: { in: userIds.map(({ id }) => id) } } });
    const productIds = [
      packageProductId,
      secondPackageProductId,
      flightProductId,
      secondFlightProductId,
      accommodationProductId,
      secondAccommodationProductId,
      activityProductId,
      secondActivityProductId,
      draftProductId,
    ].filter(Boolean);
    await prisma.travelPackage.deleteMany({ where: { productId: { in: productIds } } });
    await prisma.product.deleteMany({ where: { id: { in: productIds } } });
    if (destinationId) await prisma.destination.deleteMany({ where: { id: destinationId } });
    if (providerId) await prisma.provider.deleteMany({ where: { id: providerId } });
    await prisma.$disconnect();
  }
  if (app) await app.close();
});

test('cart enforces ownership, publication, supported configuration, and exact current prices', async () => {
  const unauthenticated = await request('GET', '/api/v1/cart');
  assert.equal(unauthenticated.status, 401);
  const unauthenticatedOrders = await request('GET', '/api/v1/checkout/orders/me');
  assert.equal(unauthenticatedOrders.status, 401);
  const unauthenticatedOrderDetails = await request(
    'GET',
    '/api/v1/checkout/orders/00000000-0000-4000-8000-000000000000',
  );
  assert.equal(unauthenticatedOrderDetails.status, 401);
  const customerToken = await register('customer');
  const otherCustomerToken = await register('other');

  const initial = await request('GET', '/api/v1/cart', { token: customerToken });
  assert.equal(initial.status, 200);
  assert.deepEqual(((await initial.json()) as { items: unknown[] }).items, []);

  const clientPrice = await request('POST', '/api/v1/cart/items', {
    token: customerToken,
    body: { productId: packageProductId, quantity: 1, priceAmount: '1' },
  });
  assert.equal(clientPrice.status, 400);

  const invalidQuantity = await request('POST', '/api/v1/cart/items', {
    token: customerToken,
    body: { productId: packageProductId, quantity: 100 },
  });
  assert.equal(invalidQuantity.status, 400);

  for (const productId of [draftProductId]) {
    const unsupported = await request('POST', '/api/v1/cart/items', {
      token: customerToken,
      body: { productId, quantity: 1 },
    });
    assert.equal(unsupported.status, 400);
  }

  const firstAdd = await request('POST', '/api/v1/cart/items', {
    token: customerToken,
    body: { productId: packageProductId, quantity: 2 },
  });
  assert.equal(firstAdd.status, 201);
  const firstCart = (await firstAdd.json()) as {
    itemCount: number;
    items: Array<{
      id: string;
      productId: string;
      quantity: number;
      available: boolean;
      unavailableReason: string | null;
      unitPriceAmount: string | null;
      lineTotalAmount: string | null;
      currencyCode: string | null;
    }>;
    subtotals: Array<{ currencyCode: string; amount: string }>;
  };
  const packageItem = firstCart.items[0];
  assert.equal(packageItem.unitPriceAmount, largePrice.toString());
  assert.equal(packageItem.lineTotalAmount, (largePrice * 2n).toString());
  assert.equal(packageItem.currencyCode, 'TOM');
  assert.equal(firstCart.subtotals[0].amount, (largePrice * 2n).toString());
  assert.equal(JSON.stringify(firstCart).includes('supplierCost'), false);

  const addedAgain = await request('POST', '/api/v1/cart/items', {
    token: customerToken,
    body: { productId: packageProductId, quantity: 1 },
  });
  const incremented = (await addedAgain.json()) as typeof firstCart;
  assert.equal(incremented.items[0].quantity, 3);

  await prisma.product.update({
    where: { id: packageProductId },
    data: { sellingPriceAmount: updatedLargePrice },
  });
  const repricedResponse = await request('GET', '/api/v1/cart', { token: customerToken });
  const repriced = (await repricedResponse.json()) as typeof firstCart;
  assert.equal(repriced.items[0].unitPriceAmount, updatedLargePrice.toString());
  assert.equal(repriced.items[0].lineTotalAmount, (updatedLargePrice * 3n).toString());

  const flightAdd = await request('POST', '/api/v1/cart/items', {
    token: customerToken,
    body: { productId: flightProductId, quantity: 2 },
  });
  assert.equal(flightAdd.status, 201);
  const mixed = (await flightAdd.json()) as typeof firstCart;
  assert.deepEqual(mixed.subtotals.map(({ currencyCode }) => currencyCode).sort(), ['TOM', 'USD']);
  assert.equal(mixed.subtotals.find(({ currencyCode }) => currencyCode === 'USD')?.amount, '24690');

  const packageItemId = mixed.items.find(({ productId }) => productId === packageProductId)!.id;
  const otherCustomerCart = await request('GET', '/api/v1/cart', { token: otherCustomerToken });
  assert.deepEqual(((await otherCustomerCart.json()) as { items: unknown[] }).items, []);
  assert.equal(
    (
      await request('PATCH', `/api/v1/cart/items/${packageItemId}`, {
        token: otherCustomerToken,
        body: { quantity: 4 },
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await request('DELETE', `/api/v1/cart/items/${packageItemId}`, {
        token: otherCustomerToken,
      })
    ).status,
    404,
  );

  const invalidUpdate = await request('PATCH', `/api/v1/cart/items/${packageItemId}`, {
    token: customerToken,
    body: { quantity: 0 },
  });
  assert.equal(invalidUpdate.status, 400);

  await prisma.product.update({ where: { id: packageProductId }, data: { status: 'DRAFT' } });
  const staleResponse = await request('GET', '/api/v1/cart', { token: customerToken });
  const staleCart = (await staleResponse.json()) as typeof firstCart & {
    items: Array<
      (typeof firstCart.items)[number] & { available: boolean; unavailableReason: string | null }
    >;
  };
  const staleItem = staleCart.items.find(({ productId }) => productId === packageProductId)!;
  assert.equal(staleItem.available, false);
  assert.equal(staleItem.unitPriceAmount, null);
  assert.ok(staleItem.unavailableReason);
  assert.equal(staleCart.items.length, 2);

  const remove = await request('DELETE', `/api/v1/cart/items/${packageItemId}`, {
    token: customerToken,
  });
  assert.equal(remove.status, 200);
  const clear = await request('DELETE', '/api/v1/cart/items', { token: customerToken });
  assert.equal(clear.status, 200);
  const empty = await request('GET', '/api/v1/cart', { token: customerToken });
  const emptyBody = (await empty.json()) as { items: unknown[]; itemCount: number };
  assert.deepEqual(emptyBody.items, []);
  assert.equal(emptyBody.itemCount, 0);

  for (const productId of [
    accommodationProductId,
    secondAccommodationProductId,
    activityProductId,
    secondActivityProductId,
    secondPackageProductId,
    secondFlightProductId,
  ]) {
    const added = await request('POST', '/api/v1/cart/items', {
      token: customerToken,
      body: { productId, quantity: 2 },
    });
    assert.equal(added.status, 201);
    const addedCart = (await added.json()) as {
      items: Array<{ productId: string; available: boolean; quantity: number }>;
    };
    const addedItem = addedCart.items.find((item) => item.productId === productId);
    assert.equal(addedItem?.available, true);
    assert.equal(addedItem?.quantity, 2);
  }
});
