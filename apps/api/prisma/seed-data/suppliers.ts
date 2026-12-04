import type { PrismaClient, ProviderType } from '../../src/generated/prisma/client.js';

export const supplierDefinitions = [
  {
    key: 'airline',
    slug: 'demo-market-airline',
    displayName: 'هواپیمایی خیالی آسمان‌نما',
    type: 'AIRLINE',
  },
  {
    key: 'hotel',
    slug: 'demo-market-hotels',
    displayName: 'اقامتگاه‌های نمونهٔ سپیدار',
    type: 'HOTEL',
  },
  {
    key: 'tour',
    slug: 'demo-market-tours',
    displayName: 'تورهای نمایشی راه‌بلد',
    type: 'TOUR_OPERATOR',
  },
  {
    key: 'activity',
    slug: 'demo-market-experiences',
    displayName: 'تجربه‌های نمایشی هم‌سفر',
    type: 'ATTRACTION',
  },
] as const;

export async function seedSuppliers(prisma: PrismaClient): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  for (const definition of supplierDefinitions) {
    const description =
      'تأمین‌کنندهٔ خیالی برای آزمون توسعه؛ هیچ همکاری یا موجودی واقعی ادعا نمی‌شود.';
    const existing = await prisma.provider.findUnique({
      where: { slug: definition.slug },
      select: { description: true },
    });
    if (existing && !existing.description?.includes('تأمین‌کنندهٔ خیالی')) {
      throw new Error(`Refusing to overwrite non-demo supplier ${definition.slug}.`);
    }
    const provider = await prisma.provider.upsert({
      where: { slug: definition.slug },
      update: {
        displayName: definition.displayName,
        type: definition.type as ProviderType,
        description,
        administrativeNotes: 'Seed-owned demo supplier; never represents a real partner.',
        status: 'ACTIVE',
        archivedAt: null,
      },
      create: {
        displayName: definition.displayName,
        slug: definition.slug,
        type: definition.type as ProviderType,
        description,
        administrativeNotes: 'Seed-owned demo supplier; never represents a real partner.',
        status: 'ACTIVE',
      },
      select: { id: true },
    });
    ids.set(definition.key, provider.id);
  }
  return ids;
}
