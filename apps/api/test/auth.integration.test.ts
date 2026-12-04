import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';
import { PrismaService } from '../src/database/prisma.service.js';
import { configureApplication } from '../src/configure-application.js';

const testRun = randomUUID();
const emailPrefix = `phase2-auth-${testRun}-`;
const email = `${emailPrefix}customer@example.test`;
const password = 'Correct Horse Battery 42!';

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

function cookiePair(response: Response): string {
  const header = response.headers
    .getSetCookie()
    .find((value) => value.startsWith('refresh_token='));
  assert.ok(header, 'refresh cookie should be set');
  return header.split(';', 1)[0];
}

async function post(
  path: string,
  body?: unknown,
  cookie?: string,
  origin = 'http://localhost:3000',
): Promise<Response> {
  return fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: {
      origin,
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(cookie ? { cookie } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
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
    await prisma.user.deleteMany({ where: { email: { startsWith: emailPrefix } } });
  }
  if (app) await app.close();
});

test('registration, login, refresh rotation, logout, disabled accounts, and RBAC', async () => {
  const injectedRole = await post('/api/v1/auth/register', {
    fullName: 'Phase Two Customer',
    email,
    password,
    role: 'ADMIN',
  });
  assert.equal(injectedRole.status, 400);

  const registration = await post('/api/v1/auth/register', {
    fullName: ' Phase Two Customer ',
    email: ` ${email.toUpperCase()} `,
    phone: '۰۹۱۲۳۴۵۶۷۸۹',
    password,
  });
  assert.equal(registration.status, 201);
  const registrationBody = await registration.json();
  assert.equal(registrationBody.user.email, email);
  assert.equal(registrationBody.user.phone, '+989123456789');
  assert.deepEqual(registrationBody.user.roles, ['CUSTOMER']);
  assert.deepEqual(registrationBody.user.permissions, ['products.read']);
  assert.equal('passwordHash' in registrationBody.user, false);
  assert.equal('refreshToken' in registrationBody, false);

  const registrationCookie = cookiePair(registration);
  assert.match(registrationCookie, /^refresh_token=[A-Za-z0-9_-]+$/);
  const registrationCookieHeader = registration.headers
    .getSetCookie()
    .find((value) => value.startsWith('refresh_token='));
  assert.ok(registrationCookieHeader);
  assert.match(registrationCookieHeader, /HttpOnly/i);
  assert.match(registrationCookieHeader, /SameSite=Lax/i);
  assert.match(registrationCookieHeader, /Path=\/api\/v1\/auth/i);

  const user = await prisma.user.findUniqueOrThrow({
    where: { email },
    select: {
      id: true,
      passwordHash: true,
      roles: {
        select: {
          role: {
            select: {
              name: true,
              permissions: { select: { permission: { select: { key: true } } } },
            },
          },
        },
      },
    },
  });
  assert.ok(user.passwordHash?.startsWith('$argon2id$'));
  assert.notEqual(user.passwordHash, password);
  assert.deepEqual(
    user.roles.map(({ role }) => role.name),
    ['CUSTOMER'],
  );
  assert.deepEqual(
    user.roles.flatMap(({ role }) => role.permissions.map(({ permission }) => permission.key)),
    ['products.read'],
  );

  const registrationRefreshToken = registrationCookie.split('=', 2)[1];
  const storedSession = await prisma.authSession.findUniqueOrThrow({
    where: {
      tokenHash: createHash('sha256').update(registrationRefreshToken).digest('hex'),
    },
  });
  assert.notEqual(storedSession.tokenHash, registrationRefreshToken);

  const claims = JSON.parse(
    Buffer.from(registrationBody.accessToken.split('.')[1], 'base64url').toString('utf8'),
  ) as Record<string, unknown>;
  assert.equal(claims.sub, user.id);
  assert.equal(typeof claims.jti, 'string');
  assert.equal(claims.iss, process.env.JWT_ISSUER);
  assert.equal(claims.aud, process.env.JWT_AUDIENCE);
  assert.equal('email' in claims, false);
  assert.equal('roles' in claims, false);
  assert.equal('passwordHash' in claims, false);

  const me = await fetch(`${baseUrl}/api/v1/auth/me`, {
    headers: { authorization: `Bearer ${registrationBody.accessToken}` },
  });
  assert.equal(me.status, 200);
  assert.deepEqual((await me.json()).roles, ['CUSTOMER']);

  const duplicate = await post('/api/v1/auth/register', {
    fullName: 'Other Name',
    email,
    password,
  });
  assert.equal(duplicate.status, 409);
  assert.equal((await duplicate.json()).message, 'Unable to register with the provided details.');

  const missingAccount = await post('/api/v1/auth/login', {
    identifier: 'not-an-account@example.test',
    password,
  });
  const wrongPassword = await post('/api/v1/auth/login', {
    identifier: '۰۹۱۲۳۴۵۶۷۸۹',
    password: 'Definitely Wrong Password 123!',
  });
  assert.equal(missingAccount.status, 401);
  assert.equal(wrongPassword.status, 401);
  assert.deepEqual(await missingAccount.json(), await wrongPassword.json());

  const [refreshA, refreshB] = await Promise.all([
    post('/api/v1/auth/refresh', undefined, registrationCookie),
    post('/api/v1/auth/refresh', undefined, registrationCookie),
  ]);
  const statuses = [refreshA.status, refreshB.status].sort();
  assert.deepEqual(statuses, [200, 401]);
  const successfulRefresh = refreshA.status === 200 ? refreshA : refreshB;
  const rotatedCookie = cookiePair(successfulRefresh);
  const familyId = storedSession.familyId;
  const familyRows = await prisma.authSession.findMany({ where: { familyId } });
  assert.ok(familyRows.length >= 2);
  assert.ok(familyRows.every((session) => session.revokedAt !== null));
  const revokedRefresh = await post('/api/v1/auth/refresh', undefined, rotatedCookie);
  assert.equal(revokedRefresh.status, 401);

  const login = await post('/api/v1/auth/login', {
    identifier: '۰۹۱۲۳۴۵۶۷۸۹',
    password,
  });
  assert.equal(login.status, 200);
  const loginBody = await login.json();
  const loginCookie = cookiePair(login);

  const csrfLogout = await post(
    '/api/v1/auth/logout',
    undefined,
    loginCookie,
    'https://attacker.example',
  );
  assert.equal(csrfLogout.status, 403);

  const logout = await post('/api/v1/auth/logout', undefined, loginCookie);
  assert.equal(logout.status, 200);
  assert.equal((await logout.json()).success, true);
  const refreshAfterLogout = await post('/api/v1/auth/refresh', undefined, loginCookie);
  assert.equal(refreshAfterLogout.status, 401);

  const accessAfterLogout = await fetch(`${baseUrl}/api/v1/auth/me`, {
    headers: { authorization: `Bearer ${loginBody.accessToken}` },
  });
  assert.equal(accessAfterLogout.status, 200);

  await prisma.user.update({ where: { id: user.id }, data: { status: 'DISABLED' } });
  const disabledMe = await fetch(`${baseUrl}/api/v1/auth/me`, {
    headers: { authorization: `Bearer ${registrationBody.accessToken}` },
  });
  assert.equal(disabledMe.status, 401);
  const disabledLogin = await post('/api/v1/auth/login', {
    identifier: email,
    password,
  });
  assert.equal(disabledLogin.status, 401);

  const adminRole = await prisma.role.findUniqueOrThrow({
    where: { name: 'ADMIN' },
    select: { permissions: { select: { permission: { select: { key: true } } } } },
  });
  assert.ok(adminRole.permissions.some(({ permission }) => permission.key === 'users.manage'));
});
