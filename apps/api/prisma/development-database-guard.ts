export interface DevelopmentDatabaseEnvironment {
  NODE_ENV?: string;
  DATABASE_URL?: string;
  DEV_SEED_CONFIRM?: string;
  DEV_ADMIN_PASSWORD?: string;
  DEV_CUSTOMER_PASSWORD?: string;
  DEV_SUPERADMIN_PASSWORD?: string;
  VERCEL_ENV?: string;
  RAILWAY_ENVIRONMENT?: string;
  APP_ENV?: string;
  CI?: string;
}

export interface ProductionAdminEnvironment {
  NODE_ENV?: string;
  PRODUCTION_SUPERADMIN_EMAIL?: string;
  PRODUCTION_SUPERADMIN_PASSWORD?: string;
}

export interface DevelopmentDatabaseTarget {
  url: URL;
  databaseName: string;
}

function isLoopbackHostname(hostname: string): boolean {
  return ['localhost', '127.0.0.1', '::1'].includes(hostname.replace(/^\[|\]$/g, '').toLowerCase());
}

export function isLoopbackPostgresAddress(serverAddress: string | null): boolean {
  const address = serverAddress
    ?.split('/')[0]
    ?.replace(/^\[|\]$/g, '')
    .toLowerCase();
  return ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address ?? '');
}

export function getLocalPostgresTarget(databaseUrl: string | undefined): DevelopmentDatabaseTarget {
  if (!databaseUrl) throw new Error('DATABASE_URL is required for development database work.');

  let url: URL;
  try {
    url = new URL(databaseUrl);
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL URL.');
  }

  if (!['postgres:', 'postgresql:'].includes(url.protocol)) {
    throw new Error('Development database work requires a PostgreSQL URL.');
  }
  if (!isLoopbackHostname(url.hostname)) {
    throw new Error('Development database work is only allowed against a loopback host.');
  }

  const databaseName = decodeURIComponent(url.pathname.replace(/^\/+/, ''));
  if (!databaseName || databaseName.includes('/')) {
    throw new Error('DATABASE_URL must include one database name.');
  }
  if (/(^|[_-])(prod(?:uction)?|stage|staging|live|primary)([_-]|$)/i.test(databaseName)) {
    throw new Error('Refusing to use a production-looking database name.');
  }

  return { url, databaseName };
}

export function assertDevelopmentMarketplaceSeed(
  environment: DevelopmentDatabaseEnvironment,
): DevelopmentDatabaseTarget {
  if (environment.NODE_ENV !== 'development') {
    throw new Error('The demo marketplace seed only runs when NODE_ENV=development.');
  }
  if (environment.DEV_SEED_CONFIRM !== 'yes') {
    throw new Error('Set DEV_SEED_CONFIRM=yes to seed the development marketplace.');
  }
  for (const [name, password] of [
    ['DEV_ADMIN_PASSWORD', environment.DEV_ADMIN_PASSWORD],
    ['DEV_CUSTOMER_PASSWORD', environment.DEV_CUSTOMER_PASSWORD],
    ['DEV_SUPERADMIN_PASSWORD', environment.DEV_SUPERADMIN_PASSWORD],
  ] as const) {
    if (!password || password.length < 12) {
      throw new Error(`${name} must contain at least 12 characters.`);
    }
  }
  return getLocalPostgresTarget(environment.DATABASE_URL);
}

export function assertDevelopmentResetTarget(
  environment: DevelopmentDatabaseEnvironment,
  arguments_: string[],
): DevelopmentDatabaseTarget {
  if (environment.NODE_ENV !== 'development') {
    throw new Error('Database reset is only allowed when NODE_ENV=development.');
  }
  if (environment.CI === 'true') {
    throw new Error('Database reset is disabled in CI.');
  }
  if (
    environment.VERCEL_ENV === 'production' ||
    environment.RAILWAY_ENVIRONMENT === 'production' ||
    environment.APP_ENV === 'production'
  ) {
    throw new Error('Refusing to reset a production environment.');
  }

  const target = getLocalPostgresTarget(environment.DATABASE_URL);
  const confirmation = `--confirm-reset=${target.databaseName}`;
  const normalizedArguments = arguments_.filter((argument) => argument !== '--');
  if (normalizedArguments.length !== 1 || normalizedArguments[0] !== confirmation) {
    throw new Error(`Pass ${confirmation} to confirm the exact local database target.`);
  }
  return target;
}

export function assertProductionSuperAdmin(environment: ProductionAdminEnvironment): {
  email: string;
  password: string;
} {
  if (environment.NODE_ENV !== 'production') {
    throw new Error('Production administrator configuration requires NODE_ENV=production.');
  }

  const email = environment.PRODUCTION_SUPERADMIN_EMAIL?.trim().toLowerCase();
  const password = environment.PRODUCTION_SUPERADMIN_PASSWORD;
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('PRODUCTION_SUPERADMIN_EMAIL must be a valid configured email address.');
  }
  if (
    !password ||
    password.length < 20 ||
    !/[a-z]/.test(password) ||
    !/[A-Z]/.test(password) ||
    !/\d/.test(password) ||
    !/[^A-Za-z0-9]/.test(password) ||
    /(admin|password|123456|qwerty)/i.test(password)
  ) {
    throw new Error('PRODUCTION_SUPERADMIN_PASSWORD must be a strong, non-default secret.');
  }
  return { email, password };
}
