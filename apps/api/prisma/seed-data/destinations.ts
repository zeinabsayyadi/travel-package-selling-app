import type { DestinationType, PrismaClient } from '../../src/generated/prisma/client.js';

export const destinationDefinitions = [
  { key: 'iran', slug: 'demo-market-iran', name: 'ایران', type: 'COUNTRY', countryCode: 'IR' },
  {
    key: 'turkiye',
    slug: 'demo-market-turkiye',
    name: 'ترکیه',
    type: 'COUNTRY',
    countryCode: 'TR',
  },
  {
    key: 'thailand',
    slug: 'demo-market-thailand',
    name: 'تایلند',
    type: 'COUNTRY',
    countryCode: 'TH',
  },
  {
    key: 'uae',
    slug: 'demo-market-uae',
    name: 'امارات متحدهٔ عربی',
    type: 'COUNTRY',
    countryCode: 'AE',
  },
  {
    key: 'georgia',
    slug: 'demo-market-georgia',
    name: 'گرجستان',
    type: 'COUNTRY',
    countryCode: 'GE',
  },
  {
    key: 'tehran',
    slug: 'demo-market-tehran',
    name: 'تهران',
    type: 'CITY',
    countryCode: 'IR',
    province: 'تهران',
    parentKey: 'iran',
    featured: true,
  },
  {
    key: 'shiraz',
    slug: 'demo-market-shiraz',
    name: 'شیراز',
    type: 'CITY',
    countryCode: 'IR',
    province: 'فارس',
    parentKey: 'iran',
    featured: true,
  },
  {
    key: 'kish',
    slug: 'demo-market-kish',
    name: 'کیش',
    type: 'CITY',
    countryCode: 'IR',
    province: 'هرمزگان',
    parentKey: 'iran',
    featured: true,
  },
  {
    key: 'qeshm',
    slug: 'demo-market-qeshm',
    name: 'قشم',
    type: 'CITY',
    countryCode: 'IR',
    province: 'هرمزگان',
    parentKey: 'iran',
  },
  {
    key: 'isfahan',
    slug: 'demo-market-isfahan',
    name: 'اصفهان',
    type: 'CITY',
    countryCode: 'IR',
    province: 'اصفهان',
    parentKey: 'iran',
    featured: true,
  },
  {
    key: 'yazd',
    slug: 'demo-market-yazd',
    name: 'یزد',
    type: 'CITY',
    countryCode: 'IR',
    province: 'یزد',
    parentKey: 'iran',
  },
  {
    key: 'mashhad',
    slug: 'demo-market-mashhad',
    name: 'مشهد',
    type: 'CITY',
    countryCode: 'IR',
    province: 'خراسان رضوی',
    parentKey: 'iran',
  },
  {
    key: 'istanbul',
    slug: 'demo-market-istanbul',
    name: 'استانبول',
    type: 'CITY',
    countryCode: 'TR',
    parentKey: 'turkiye',
    featured: true,
  },
  {
    key: 'izmir',
    slug: 'demo-market-izmir',
    name: 'ازمیر',
    type: 'CITY',
    countryCode: 'TR',
    parentKey: 'turkiye',
  },
  {
    key: 'cappadocia',
    slug: 'demo-market-cappadocia',
    name: 'کاپادوکیه',
    type: 'REGION',
    countryCode: 'TR',
    parentKey: 'turkiye',
    featured: true,
  },
  {
    key: 'antalya',
    slug: 'demo-market-antalya',
    name: 'آنتالیا',
    type: 'CITY',
    countryCode: 'TR',
    parentKey: 'turkiye',
  },
  {
    key: 'pattaya',
    slug: 'demo-market-pattaya',
    name: 'پاتایا',
    type: 'CITY',
    countryCode: 'TH',
    parentKey: 'thailand',
  },
  {
    key: 'bangkok',
    slug: 'demo-market-bangkok',
    name: 'بانکوک',
    type: 'CITY',
    countryCode: 'TH',
    parentKey: 'thailand',
    featured: true,
  },
  {
    key: 'phuket',
    slug: 'demo-market-phuket',
    name: 'پوکت',
    type: 'CITY',
    countryCode: 'TH',
    parentKey: 'thailand',
  },
  {
    key: 'dubai',
    slug: 'demo-market-dubai',
    name: 'دبی',
    type: 'CITY',
    countryCode: 'AE',
    parentKey: 'uae',
  },
  {
    key: 'tbilisi',
    slug: 'demo-market-tbilisi',
    name: 'تفلیس',
    type: 'CITY',
    countryCode: 'GE',
    parentKey: 'georgia',
  },
  {
    key: 'batumi',
    slug: 'demo-market-batumi',
    name: 'باتومی',
    type: 'CITY',
    countryCode: 'GE',
    parentKey: 'georgia',
  },
] as const;

export async function seedDestinations(prisma: PrismaClient): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  for (const definition of destinationDefinitions) {
    const parentKey = 'parentKey' in definition ? definition.parentKey : undefined;
    const parentId = parentKey ? ids.get(parentKey) : undefined;
    if (parentKey && !parentId) {
      throw new Error(`Missing parent destination ${parentKey}.`);
    }
    const description = `[دادهٔ نمایشی] مقصد ${definition.name} برای آزمون بازارگاه.`;
    const existing = await prisma.destination.findUnique({
      where: { slug: definition.slug },
      select: { description: true },
    });
    if (existing && !existing.description?.includes('[دادهٔ نمایشی]')) {
      throw new Error(`Refusing to overwrite non-demo destination ${definition.slug}.`);
    }
    const destination = await prisma.destination.upsert({
      where: { slug: definition.slug },
      update: {
        name: definition.name,
        type: definition.type as DestinationType,
        countryCode: definition.countryCode,
        province: 'province' in definition ? definition.province : null,
        description,
        parentId: parentId ?? null,
        isActive: true,
        isFeatured: 'featured' in definition ? definition.featured : false,
        archivedAt: null,
      },
      create: {
        name: definition.name,
        slug: definition.slug,
        type: definition.type as DestinationType,
        countryCode: definition.countryCode,
        province: 'province' in definition ? definition.province : null,
        description,
        parentId: parentId ?? null,
        isActive: true,
        isFeatured: 'featured' in definition ? definition.featured : false,
      },
      select: { id: true },
    });
    ids.set(definition.key, destination.id);
  }
  return ids;
}
