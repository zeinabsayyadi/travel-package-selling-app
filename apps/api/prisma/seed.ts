import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import {
  assertDevelopmentMarketplaceSeed,
  assertProductionSuperAdmin,
} from './development-database-guard.js';
import { seedAuthorization } from './seed-data/authorization.js';
import { destinationDefinitions, seedDestinations } from './seed-data/destinations.js';
import {
  demoImageSources,
  demoImageSourceMap,
  validateDemoImageSources,
} from './seed-data/images.js';
import {
  demoProductCounts,
  demoProducts,
  seedProducts,
  validateDemoProducts,
} from './seed-data/products.js';
import { seedSuppliers, supplierDefinitions } from './seed-data/suppliers.js';
import { seedDevelopmentUsers, seedProductionSuperAdmin } from './seed-data/users.js';

const isProduction = process.env.NODE_ENV === 'production';
const developmentTarget = isProduction ? null : assertDevelopmentMarketplaceSeed(process.env);
const productionAdmin = isProduction ? assertProductionSuperAdmin(process.env) : null;
const connectionString = process.env.DATABASE_URL;

if (!connectionString) throw new Error('DATABASE_URL is required to seed the database.');
if (!isProduction && !developmentTarget)
  throw new Error('Development seed target validation failed.');
if (!isProduction) {
  validateDemoProducts();
  validateDemoImageSources(demoImageSources, demoProducts);
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

async function seedDevelopmentMarketplace(): Promise<void> {
  await seedAuthorization(prisma);
  await seedDevelopmentUsers(prisma, process.env);
  const destinations = await seedDestinations(prisma);
  const suppliers = await seedSuppliers(prisma);
  await seedProducts(prisma, suppliers, destinations, demoImageSourceMap);
  console.info(
    `Development marketplace seed completed: ${destinationDefinitions.length} destinations, ${supplierDefinitions.length} suppliers, ${demoImageSources.length} licensed product images, and ${demoProducts.length} products (${Object.entries(demoProductCounts).join(', ')}).`,
  );
}

async function seedProductionAdministrator(): Promise<void> {
  if (!productionAdmin) throw new Error('Production administrator configuration is missing.');
  await seedAuthorization(prisma);
  await seedProductionSuperAdmin(prisma, productionAdmin.email, productionAdmin.password);
  console.info('Production authorization and configured superadministrator seed completed.');
}

try {
  if (isProduction) await seedProductionAdministrator();
  else await seedDevelopmentMarketplace();
} finally {
  await prisma.$disconnect();
}
