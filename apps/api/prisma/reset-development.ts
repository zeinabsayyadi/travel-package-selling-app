import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import { Prisma, PrismaClient } from '../src/generated/prisma/client.js';
import {
  assertDevelopmentMarketplaceSeed,
  assertDevelopmentResetTarget,
  isLoopbackPostgresAddress,
} from './development-database-guard.js';
import { demoImageSources, validateDemoImageSources } from './seed-data/images.js';
import { demoProducts, validateDemoProducts } from './seed-data/products.js';

const envFilePath = fileURLToPath(new URL('../../.env', import.meta.url));
if (existsSync(envFilePath)) loadEnvFile(envFilePath);

const target = assertDevelopmentResetTarget(process.env, process.argv.slice(2));
assertDevelopmentMarketplaceSeed({ ...process.env, DEV_SEED_CONFIRM: 'yes' });
validateDemoProducts();
validateDemoImageSources(demoImageSources, demoProducts);

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is required for the reset.');

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

try {
  const rows = await prisma.$queryRaw<
    Array<{ databaseName: string; serverAddress: string | null }>
  >(Prisma.sql`
    SELECT current_database() AS "databaseName",
           inet_server_addr()::text AS "serverAddress"
  `);
  const actual = rows[0];
  if (!actual || actual.databaseName !== target.databaseName) {
    throw new Error('Connected database does not match the explicitly confirmed target.');
  }
  if (!isLoopbackPostgresAddress(actual.serverAddress)) {
    throw new Error('Connected PostgreSQL server did not resolve to a loopback address.');
  }
} finally {
  await prisma.$disconnect();
}

const apiRoot = process.cwd();
const prismaCliPath = fileURLToPath(import.meta.resolve('prisma/build/index.js'));

function runPrisma(arguments_: string[], environment: NodeJS.ProcessEnv): void {
  const result = spawnSync(process.execPath, [prismaCliPath, ...arguments_], {
    cwd: apiRoot,
    env: environment,
    stdio: 'inherit',
    windowsHide: true,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(
      `Prisma ${arguments_.join(' ')} failed with exit code ${result.status ?? 'unknown'}.`,
    );
  }
}

console.info(`Resetting only the confirmed local development database "${target.databaseName}".`);
const seedEnvironment = {
  ...process.env,
  DEV_SEED_CONFIRM: 'yes',
  NODE_ENV: 'development',
};
runPrisma(['migrate', 'reset', '--force'], seedEnvironment);
runPrisma(['db', 'seed'], seedEnvironment);
console.info(`Local database "${target.databaseName}" was migrated and seeded.`);
