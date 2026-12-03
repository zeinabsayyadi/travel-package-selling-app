export interface DevelopmentSeedEnvironment {
  NODE_ENV?: string;
  DATABASE_URL?: string;
  PHASE41_DEV_SEED_CONFIRM?: string;
}

export function assertDevelopmentSeedEnvironment(environment: DevelopmentSeedEnvironment): URL {
  if (environment.NODE_ENV !== 'development') {
    throw new Error('Phase 4.1 sample data may only be seeded when NODE_ENV=development.');
  }
  if (environment.PHASE41_DEV_SEED_CONFIRM !== 'yes') {
    throw new Error('Set PHASE41_DEV_SEED_CONFIRM=yes to run the Phase 4.1 development seed.');
  }
  if (!environment.DATABASE_URL)
    throw new Error('DATABASE_URL is required for the development seed.');

  let databaseUrl: URL;
  try {
    databaseUrl = new URL(environment.DATABASE_URL);
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL URL.');
  }
  if (!['postgres:', 'postgresql:'].includes(databaseUrl.protocol)) {
    throw new Error('The Phase 4.1 development seed requires a PostgreSQL URL.');
  }
  if (!['localhost', '127.0.0.1', '::1'].includes(databaseUrl.hostname)) {
    throw new Error('The Phase 4.1 development seed only runs against a loopback database host.');
  }
  return databaseUrl;
}
