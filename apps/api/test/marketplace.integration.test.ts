import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { PrismaService } from '../src/database/prisma.service.js';
import { configureApplication } from '../src/configure-application.js';

const runId = randomUUID();
const slugPrefix = `phase3-${runId}`;
const emailPrefix = `${slugPrefix}-`;

process.env.JWT_ACCESS_SECRET ??= randomBytes(48).toString('base64');
process.env.JWT_ISSUER ??= 'travel-platform-test';
process.env.JWT_AUDIENCE ??= 'travel-platform-test-client';
process.env.JWT_ACCESS_TTL_SECONDS ??= '600';
process.env.AUTH_REFRESH_TTL_DAYS ??= '30';
process.env.CORS_ORIGINS ??= 'http://localhost:3000';
process.env.NODE_ENV ??= 'test';

let baseUrl: string;
let app: import('@nestjs/common').INestApplication;
let prisma: PrismaService;

async function request(
  method: string,
  path: string,
  body?: unknown,
  accessToken?: string,
): Promise<Response> {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

async function json<T>(response: Response): Promise<T> {
  return response.json() as Promise<T>;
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
});

after(async () => {
  if (prisma) {
    const products = await prisma.product.findMany({
      where: { slug: { startsWith: slugPrefix } },
      select: { id: true },
    });
    const productIds = products.map(({ id }) => id);
    await prisma.travelPackage.deleteMany({ where: { productId: { in: productIds } } });
    await prisma.product.deleteMany({ where: { id: { in: productIds } } });
    const destinations = await prisma.destination.findMany({
      where: { slug: { startsWith: slugPrefix } },
      select: { id: true },
    });
    const destinationIds = destinations.map(({ id }) => id);
    await prisma.destination.deleteMany({ where: { parentId: { in: destinationIds } } });
    await prisma.destination.deleteMany({ where: { id: { in: destinationIds } } });
    await prisma.provider.deleteMany({ where: { slug: { startsWith: slugPrefix } } });
    await prisma.user.deleteMany({ where: { email: { startsWith: emailPrefix } } });
  }
  if (app) await app.close();
});

test('destination, supplier, product and trip-package APIs preserve RBAC and privacy', async () => {
  const { JwtService: JwtServiceToken } = await import('@nestjs/jwt');
  const jwt = app.get(JwtServiceToken);
  const admin = await prisma.user.create({
    data: {
      fullName: 'Phase 3 Test Admin',
      email: `${emailPrefix}admin@example.test`,
      roles: { create: { role: { connect: { name: 'ADMIN' } } } },
    },
    select: { id: true },
  });
  const customer = await prisma.user.create({
    data: {
      fullName: 'Phase 3 Test Customer',
      email: `${emailPrefix}customer@example.test`,
      roles: { create: { role: { connect: { name: 'CUSTOMER' } } } },
    },
    select: { id: true },
  });
  const [adminToken, customerToken] = await Promise.all([
    jwt.signAsync({}, { subject: admin.id, jwtid: randomUUID() }),
    jwt.signAsync({}, { subject: customer.id, jwtid: randomUUID() }),
  ]);

  assert.equal((await request('GET', '/api/v1/admin/products')).status, 401);
  assert.equal((await request('POST', '/api/v1/admin/suppliers', {}, customerToken)).status, 403);

  const unauthenticatedDashboard = await request('GET', '/api/v1/admin/dashboard/overview');
  assert.equal(unauthenticatedDashboard.status, 401);
  const customerDashboard = await request(
    'GET',
    '/api/v1/admin/dashboard/overview',
    undefined,
    customerToken,
  );
  assert.equal(customerDashboard.status, 403);
  const dashboardResponse = await request(
    'GET',
    '/api/v1/admin/dashboard/overview',
    undefined,
    adminToken,
  );
  assert.equal(dashboardResponse.status, 200);
  const dashboard = await json<{
    stats: {
      customerCount: number;
      totalProducts: number;
      totalOrders: number;
      pendingPaymentOrders: number;
      paidOrders: number;
      pendingBookingConfirmations: number;
    };
    revenueByCurrency: Array<{ currencyCode: string; amount: string }>;
    recentOrders: Array<Record<string, unknown>>;
    recentCustomers: Array<Record<string, unknown>>;
  }>(dashboardResponse);
  assert.equal(typeof dashboard.stats.customerCount, 'number');
  assert.equal(typeof dashboard.stats.totalProducts, 'number');
  assert.equal(typeof dashboard.stats.totalOrders, 'number');
  assert.ok(
    dashboard.revenueByCurrency.every(
      ({ currencyCode, amount }) => /^[A-Z]{3}$/.test(currencyCode) && /^\d+$/.test(amount),
    ),
  );
  assert.ok(
    dashboard.recentOrders.every(
      (order) =>
        !('supplierCostAmount' in order) &&
        !('supplierReference' in order) &&
        !('providerRef' in order),
    ),
  );
  assert.ok(
    dashboard.recentCustomers.every((customer) => !('email' in customer) && !('phone' in customer)),
  );

  const countryResponse = await request(
    'POST',
    '/api/v1/admin/destinations',
    {
      name: 'کشور آزمایشی',
      slug: `${slugPrefix}-country`,
      type: 'COUNTRY',
      countryCode: 'IR',
    },
    adminToken,
  );
  assert.equal(countryResponse.status, 201);
  const country = await json<{ id: string }>(countryResponse);

  const destinationResponse = await request(
    'POST',
    '/api/v1/admin/destinations',
    {
      name: 'شهر آزمایشی',
      slug: `${slugPrefix}-city`,
      type: 'CITY',
      countryCode: 'IR',
      parentId: country.id,
      isFeatured: true,
    },
    adminToken,
  );
  assert.equal(destinationResponse.status, 201);
  const destination = await json<{ id: string; countryCode: string; parentId: string }>(
    destinationResponse,
  );
  assert.equal(destination.countryCode, 'IR');
  assert.equal(destination.parentId, country.id);

  const publicDestination = await request('GET', `/api/v1/destinations/${slugPrefix}-city`);
  assert.equal(publicDestination.status, 200);
  assert.equal((await json<{ parent: { id: string } }>(publicDestination)).parent.id, country.id);
  const featuredDestinations = await request(
    'GET',
    '/api/v1/destinations/featured?page=1&pageSize=20',
  );
  assert.ok(
    (await json<{ data: Array<{ id: string }> }>(featuredDestinations)).data.some(
      (item) => item.id === destination.id,
    ),
  );

  const circularHierarchy = await request(
    'PATCH',
    `/api/v1/admin/destinations/${country.id}`,
    {
      parentId: destination.id,
    },
    adminToken,
  );
  assert.equal(circularHierarchy.status, 400);
  const parentArchive = await request(
    'PATCH',
    `/api/v1/admin/destinations/${country.id}/status`,
    {
      action: 'ARCHIVE',
    },
    adminToken,
  );
  assert.equal(parentArchive.status, 409);

  const supplierResponse = await request(
    'POST',
    '/api/v1/admin/suppliers',
    {
      displayName: 'تأمین‌کننده آزمایشی',
      slug: `${slugPrefix}-supplier`,
      type: 'TOUR_OPERATOR',
      contactEmail: 'private-contact@example.test',
      contactPhone: '+982112345678',
      address: 'Private supplier address',
      administrativeNotes: 'Private supplier note',
    },
    adminToken,
  );
  assert.equal(supplierResponse.status, 201);
  const supplier = await json<{ id: string; status: string; contact: { email: string } }>(
    supplierResponse,
  );
  assert.equal(supplier.status, 'PENDING');
  assert.equal(supplier.contact.email, 'private-contact@example.test');

  const draftBeforeActivation = await request(
    'POST',
    '/api/v1/admin/products',
    {
      providerId: supplier.id,
      type: 'ACTIVITY',
      title: 'فعالیت آزمایشی',
      slug: `${slugPrefix}-activity`,
      sellingPriceAmount: '9007199254740993123',
      sellingCurrencyCode: 'TOM',
      destinationIds: [destination.id],
      activity: { activityType: 'Walking tour', durationMinutes: 90 },
    },
    adminToken,
  );
  assert.equal(draftBeforeActivation.status, 400);

  const activateSupplier = await request(
    'PATCH',
    `/api/v1/admin/suppliers/${supplier.id}/status`,
    {
      action: 'ACTIVATE',
    },
    adminToken,
  );
  assert.equal(activateSupplier.status, 200);

  const activityResponse = await request(
    'POST',
    '/api/v1/admin/products',
    {
      providerId: supplier.id,
      type: 'ACTIVITY',
      title: 'فعالیت آزمایشی',
      slug: `${slugPrefix}-activity`,
      description: 'توضیحات فارسی برای فعالیت آزمایشی',
      sellingPriceAmount: '9007199254740993123',
      sellingCurrencyCode: 'TOM',
      supplierCostAmount: '7000',
      supplierCostCurrency: 'USD',
      destinationIds: [destination.id],
      isFeatured: true,
      activity: {
        activityType: 'Walking tour',
        durationMinutes: 90,
        meetingLocation: 'میدان اصلی',
        includedServices: ['راهنما'],
        excludedServices: ['ناهار'],
      },
    },
    adminToken,
  );
  assert.equal(activityResponse.status, 201);
  const activity = await json<{ id: string; status: string; supplierCostAmount: string }>(
    activityResponse,
  );
  assert.equal(activity.status, 'DRAFT');
  assert.equal(activity.supplierCostAmount, '7000');
  assert.equal((await request('GET', `/api/v1/products/${slugPrefix}-activity`)).status, 404);

  const customerPublish = await request(
    'POST',
    `/api/v1/admin/products/${activity.id}/publish`,
    undefined,
    customerToken,
  );
  assert.equal(customerPublish.status, 403);
  const publishActivity = await request(
    'POST',
    `/api/v1/admin/products/${activity.id}/publish`,
    undefined,
    adminToken,
  );
  assert.equal(publishActivity.status, 200);

  const imageRejected = await request(
    'POST',
    `/api/v1/admin/products/${activity.id}/images`,
    {
      imageUrl: 'http://127.0.0.1/private.jpg',
      altText: 'تصویر فعالیت',
      isPrimary: true,
    },
    adminToken,
  );
  assert.equal(imageRejected.status, 400);
  const imageResponse = await request(
    'POST',
    `/api/v1/admin/products/${activity.id}/images`,
    {
      imageUrl: 'https://images.example.test/activity.jpg',
      altText: 'تصویر فعالیت آزمایشی',
      isPrimary: true,
    },
    adminToken,
  );
  assert.equal(imageResponse.status, 201);

  const publicActivityResponse = await request('GET', `/api/v1/products/${slugPrefix}-activity`);
  assert.equal(publicActivityResponse.status, 200);
  const publicActivity = await json<
    Record<string, unknown> & {
      priceAmount: string;
      currencyCode: string;
      images: Array<{ imageUrl: string }>;
      destinations: Array<{ id: string }>;
      activity: { durationMinutes: number };
    }
  >(publicActivityResponse);
  assert.equal(publicActivity.priceAmount, '9007199254740993123');
  assert.equal(publicActivity.currencyCode, 'TOM');
  assert.equal(publicActivity.activity.durationMinutes, 90);
  assert.equal(publicActivity.images.length, 1);
  assert.equal(publicActivity.destinations[0].id, destination.id);
  assert.equal('supplierCostAmount' in publicActivity, false);
  assert.equal('provider' in publicActivity, false);
  assert.equal('contact' in publicActivity, false);

  const filterPath = `/api/v1/products?destinationId=${destination.id}&minPrice=9007199254740993123&maxPrice=9007199254740993123&currencyCode=TOM&type=ACTIVITY`;
  const filtered = await request('GET', filterPath);
  assert.equal(filtered.status, 200);
  assert.equal((await json<{ data: Array<{ id: string }> }>(filtered)).data[0]?.id, activity.id);
  assert.equal((await request('GET', '/api/v1/products?sortBy=price')).status, 400);

  const destinationProducts = await request(
    'GET',
    `/api/v1/destinations/${slugPrefix}-city/products`,
  );
  assert.ok(
    (await json<{ data: Array<{ id: string }> }>(destinationProducts)).data.some(
      (item) => item.id === activity.id,
    ),
  );

  const flightInvalid = await request(
    'POST',
    '/api/v1/admin/products',
    {
      providerId: supplier.id,
      type: 'FLIGHT',
      title: 'پرواز نامعتبر',
      slug: `${slugPrefix}-bad-flight`,
      sellingPriceAmount: '1',
      sellingCurrencyCode: 'TOM',
      destinationIds: [destination.id],
      flight: {
        airline: 'Airline',
        originCode: 'IKA',
        destinationCode: 'IKA',
      },
    },
    adminToken,
  );
  assert.equal(flightInvalid.status, 400);

  const accommodationResponse = await request(
    'POST',
    '/api/v1/admin/products',
    {
      providerId: supplier.id,
      type: 'ACCOMMODATION',
      title: 'اقامتگاه آزمایشی',
      slug: `${slugPrefix}-accommodation`,
      sellingPriceAmount: '500000',
      sellingCurrencyCode: 'TOM',
      destinationIds: [destination.id],
      accommodation: {
        propertyName: 'اقامتگاه نمونه',
        starRating: 4,
        guestCapacity: 3,
        amenities: ['Wi-Fi'],
      },
    },
    adminToken,
  );
  assert.equal(accommodationResponse.status, 201);

  const flightResponse = await request(
    'POST',
    '/api/v1/admin/products',
    {
      providerId: supplier.id,
      type: 'FLIGHT',
      title: 'پرواز آزمایشی',
      slug: `${slugPrefix}-flight`,
      sellingPriceAmount: '1200000',
      sellingCurrencyCode: 'TOM',
      destinationIds: [destination.id],
      flight: {
        airline: 'Airline',
        flightNumber: 'AB123',
        originCode: 'IKA',
        destinationCode: 'MHD',
        departureAt: '2027-01-01T08:00:00Z',
        arrivalAt: '2027-01-01T09:30:00Z',
        durationMinutes: 90,
        baggageInformation: 'One checked bag',
      },
    },
    adminToken,
  );
  assert.equal(flightResponse.status, 201);

  const packageResponse = await request(
    'POST',
    '/api/v1/admin/products',
    {
      providerId: supplier.id,
      type: 'TRIP_PACKAGE',
      title: 'بسته آزمایشی',
      slug: `${slugPrefix}-package`,
      description: 'بستهٔ نمونه بدون ادعای موجودی زنده',
      sellingPriceAmount: '1800000',
      sellingCurrencyCode: 'TOM',
      destinationIds: [destination.id],
      tripPackage: { durationDays: 2, includedServices: ['راهنما'], excludedServices: ['ناهار'] },
    },
    adminToken,
  );
  assert.equal(packageResponse.status, 201);
  const tripPackage = await json<{ id: string }>(packageResponse);

  const dayOneResponse = await request(
    'POST',
    `/api/v1/admin/products/${tripPackage.id}/package/itinerary`,
    {
      title: 'روز اول',
      description: 'برنامه روز اول',
    },
    adminToken,
  );
  assert.equal(dayOneResponse.status, 201);
  const dayOne = await json<{ id: string; dayNumber: number }>(dayOneResponse);
  const dayTwoResponse = await request(
    'POST',
    `/api/v1/admin/products/${tripPackage.id}/package/itinerary`,
    {
      title: 'روز دوم',
    },
    adminToken,
  );
  assert.equal(dayTwoResponse.status, 201);
  const dayTwo = await json<{ id: string; dayNumber: number }>(dayTwoResponse);
  assert.deepEqual([dayOne.dayNumber, dayTwo.dayNumber], [1, 2]);

  const secondPackageResponse = await request(
    'POST',
    '/api/v1/admin/products',
    {
      providerId: supplier.id,
      type: 'TRIP_PACKAGE',
      title: 'بسته دوم آزمایشی',
      slug: `${slugPrefix}-package-two`,
      sellingPriceAmount: '1000',
      sellingCurrencyCode: 'TOM',
      destinationIds: [destination.id],
      tripPackage: { durationDays: 1 },
    },
    adminToken,
  );
  assert.equal(secondPackageResponse.status, 201);
  const secondPackage = await json<{ id: string }>(secondPackageResponse);
  const foreignDayResponse = await request(
    'POST',
    `/api/v1/admin/products/${secondPackage.id}/package/itinerary`,
    {
      title: 'روز بسته دوم',
    },
    adminToken,
  );
  assert.equal(foreignDayResponse.status, 201);
  const foreignDay = await json<{ id: string }>(foreignDayResponse);

  const invalidAssociation = await request(
    'POST',
    `/api/v1/admin/products/${tripPackage.id}/package/components`,
    {
      componentType: 'MEAL',
      title: 'وعدهٔ نامعتبر',
      isIncluded: true,
      itineraryDayId: foreignDay.id,
    },
    adminToken,
  );
  assert.equal(invalidAssociation.status, 400);

  const includedComponentResponse = await request(
    'POST',
    `/api/v1/admin/products/${tripPackage.id}/package/components`,
    {
      componentType: 'FLIGHT',
      title: 'پرواز شامل بسته',
      providerId: supplier.id,
      quantity: 1,
      isIncluded: true,
      itineraryDayId: dayOne.id,
      supplierCostAmount: '450000',
      supplierCurrencyCode: 'TOM',
      administrativeNotes: 'هزینه داخلی',
    },
    adminToken,
  );
  assert.equal(includedComponentResponse.status, 201);
  const includedComponent = await json<{ id: string; position: number; sellingAmount: string }>(
    includedComponentResponse,
  );
  assert.equal(includedComponent.sellingAmount, '0');

  const separateComponentResponse = await request(
    'POST',
    `/api/v1/admin/products/${tripPackage.id}/package/components`,
    {
      componentType: 'ACTIVITY',
      title: 'فعالیت با قیمت جداگانه',
      isIncluded: false,
      separatePriceAmount: '125000',
      separatePriceCurrency: 'TOM',
      itineraryDayId: dayTwo.id,
      supplierCostAmount: '90000',
      supplierCurrencyCode: 'TOM',
      administrativeNotes: 'یادداشت خصوصی',
    },
    adminToken,
  );
  assert.equal(separateComponentResponse.status, 201);
  const separateComponent = await json<{ id: string; position: number }>(separateComponentResponse);

  const reorderedComponentsResponse = await request(
    'PATCH',
    `/api/v1/admin/products/${tripPackage.id}/package/components/reorder`,
    {
      itemIds: [separateComponent.id, includedComponent.id],
    },
    adminToken,
  );
  assert.equal(reorderedComponentsResponse.status, 200);
  const reorderedComponents = await json<Array<{ id: string; position: number }>>(
    reorderedComponentsResponse,
  );
  assert.deepEqual(
    reorderedComponents.map(({ id, position }) => [id, position]),
    [
      [separateComponent.id, 1],
      [includedComponent.id, 2],
    ],
  );

  const reorderedDaysResponse = await request(
    'PATCH',
    `/api/v1/admin/products/${tripPackage.id}/package/itinerary/reorder`,
    {
      itemIds: [dayTwo.id, dayOne.id],
    },
    adminToken,
  );
  assert.equal(reorderedDaysResponse.status, 200);
  assert.deepEqual(
    (await json<Array<{ id: string; dayNumber: number }>>(reorderedDaysResponse)).map((day) => [
      day.id,
      day.dayNumber,
    ]),
    [
      [dayTwo.id, 1],
      [dayOne.id, 2],
    ],
  );

  const publishPackage = await request(
    'POST',
    `/api/v1/admin/products/${tripPackage.id}/publish`,
    undefined,
    adminToken,
  );
  assert.equal(publishPackage.status, 200);
  const publicPackageResponse = await request('GET', `/api/v1/products/${slugPrefix}-package`);
  assert.equal(publicPackageResponse.status, 200);
  const publicPackage = await json<{
    tripPackage: {
      itinerary: Array<{
        dayNumber: number;
        title: string;
        components: Array<Record<string, unknown>>;
      }>;
      unassignedComponents: Array<Record<string, unknown>>;
    };
  }>(publicPackageResponse);
  assert.equal(publicPackage.tripPackage.itinerary[0].title, 'روز دوم');
  assert.equal(publicPackage.tripPackage.itinerary[0].components[0].isIncluded, false);
  assert.equal(publicPackage.tripPackage.itinerary[0].components[0].separatePriceAmount, '125000');
  assert.equal('supplierCostAmount' in publicPackage.tripPackage.itinerary[0].components[0], false);
  assert.equal(
    'administrativeNotes' in publicPackage.tripPackage.itinerary[0].components[0],
    false,
  );
  assert.equal(publicPackage.tripPackage.itinerary[1].components[0].isIncluded, true);
  assert.equal('providerId' in publicPackage.tripPackage.itinerary[1].components[0], false);

  const supplierArchive = await request(
    'PATCH',
    `/api/v1/admin/suppliers/${supplier.id}/status`,
    {
      action: 'ARCHIVE',
    },
    adminToken,
  );
  assert.equal(supplierArchive.status, 200);
  assert.equal((await request('GET', `/api/v1/products/${slugPrefix}-package`)).status, 404);

  const productArchive = await request(
    'POST',
    `/api/v1/admin/products/${activity.id}/archive`,
    undefined,
    adminToken,
  );
  assert.equal(productArchive.status, 200);
  assert.equal((await request('GET', `/api/v1/products/${slugPrefix}-activity`)).status, 404);

  const swagger = await request('GET', '/api/docs-json');
  assert.equal(swagger.status, 200);
  const swaggerDocument = await json<{ paths: Record<string, unknown> }>(swagger);
  assert.ok('/api/v1/products' in swaggerDocument.paths);
  assert.ok('/api/v1/admin/products/{id}/publish' in swaggerDocument.paths);
});
