import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { PrismaService } from '../src/database/prisma.service.js';
import { configureApplication } from '../src/configure-application.js';

const runId = randomUUID();
const emailPrefix = `phase5-account-${runId}-`;
const email = `${emailPrefix}customer@example.test`;
const oldPassword = 'Original Customer Password 42!';
const newPassword = 'Updated Customer Password 43!';
const origin = 'http://localhost:3000';
const phone = `09${Math.floor(Math.random() * 1_000_000_000)
  .toString()
  .padStart(9, '0')}`;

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

async function request(
  method: string,
  path: string,
  options: { body?: unknown; token?: string; cookie?: string } = {},
): Promise<Response> {
  return fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      origin,
      ...(options.body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {}),
      ...(options.cookie ? { cookie: options.cookie } : {}),
    },
    ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
  });
}

function cookiePair(response: Response): string {
  const header = response.headers
    .getSetCookie()
    .find((value) => value.startsWith('refresh_token='));
  assert.ok(header);
  return header.split(';', 1)[0];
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
  if (prisma) await prisma.user.deleteMany({ where: { email: { startsWith: emailPrefix } } });
  if (app) await app.close();
});

test('customer profile editing, password change, and logout-all stay account-owned', async () => {
  const registration = await request('POST', '/api/v1/auth/register', {
    body: { fullName: 'Phase Five Customer', email, password: oldPassword },
  });
  assert.equal(registration.status, 201);
  const session = (await registration.json()) as { accessToken: string; user: { id: string } };
  const cookie = cookiePair(registration);

  const updatedProfile = await request('PATCH', '/api/v1/auth/me', {
    token: session.accessToken,
    body: { fullName: 'Customer Updated', phone },
  });
  assert.equal(updatedProfile.status, 200);
  const profile = (await updatedProfile.json()) as Record<string, unknown>;
  assert.equal(profile.fullName, 'Customer Updated');
  assert.equal(profile.email, email);
  assert.equal(profile.phone, `+98${phone.slice(1)}`);
  assert.equal('passwordHash' in profile, false);

  const roleInjection = await request('PATCH', '/api/v1/auth/me', {
    token: session.accessToken,
    body: { fullName: 'Customer Updated', email, phone: `+98${phone.slice(1)}`, role: 'ADMIN' },
  });
  assert.equal(roleInjection.status, 400);

  const clearContacts = await request('PATCH', '/api/v1/auth/me', {
    token: session.accessToken,
    body: { email: null, phone: null },
  });
  assert.equal(clearContacts.status, 400);

  const wrongPassword = await request('PATCH', '/api/v1/auth/password', {
    token: session.accessToken,
    body: { currentPassword: 'Incorrect Current Password', newPassword },
  });
  assert.equal(wrongPassword.status, 401);

  const passwordChange = await request('PATCH', '/api/v1/auth/password', {
    token: session.accessToken,
    cookie,
    body: { currentPassword: oldPassword, newPassword },
  });
  assert.equal(passwordChange.status, 200);
  assert.deepEqual(await passwordChange.json(), { success: true });
  assert.match(passwordChange.headers.getSetCookie().join(';'), /Expires=Thu, 01 Jan 1970/i);

  const oldRefresh = await request('POST', '/api/v1/auth/refresh', { cookie });
  assert.equal(oldRefresh.status, 401);
  const oldLogin = await request('POST', '/api/v1/auth/login', {
    body: { identifier: email, password: oldPassword },
  });
  assert.equal(oldLogin.status, 401);

  const newLogin = await request('POST', '/api/v1/auth/login', {
    body: { identifier: email, password: newPassword },
  });
  assert.equal(newLogin.status, 200);
  const newSession = (await newLogin.json()) as { accessToken: string };
  const newCookie = cookiePair(newLogin);

  const logoutAll = await request('POST', '/api/v1/auth/logout-all', {
    token: newSession.accessToken,
    cookie: newCookie,
  });
  assert.equal(logoutAll.status, 200);
  const sessions = await prisma.authSession.findMany({ where: { userId: session.user.id } });
  assert.ok(sessions.length > 0);
  assert.ok(sessions.every((row) => row.revokedAt !== null));
});
