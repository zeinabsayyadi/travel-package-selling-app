import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { assertDevelopmentSeedEnvironment } from './development-seed-guard.js';

const envPath = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(envPath)) loadEnvFile(envPath);
const databaseUrl = assertDevelopmentSeedEnvironment(process.env);

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: databaseUrl.toString() }),
});
const marker = '[phase4.1-development-sample]';
const providerSlug = 'phase41-demo-provider';

const productDefinitions = [
  {
    type: 'TRIP_PACKAGE',
    slug: 'phase41-yazd-classic',
    title: 'سه روز در کوچه‌های یزد',
    description:
      'گشتی سه‌روزه میان بافت تاریخی، باغ دولت‌آباد و چشم‌انداز کویر. این داده برای توسعه است و امکان خرید واقعی ندارد.',
    price: 48_500_000n,
    destination: 'demo-yazd',
    featured: true,
    status: 'PUBLISHED',
    image: true,
    package: {
      durationDays: 3,
      includedServices: [
        'اقامت دو شب در اقامتگاه سنتی',
        'صبحانهٔ روزانه',
        'راهنمای محلی فارسی‌زبان',
      ],
      excludedServices: ['بلیط رفت‌وبرگشت تا یزد', 'هزینهٔ خرید شخصی'],
      days: [
        {
          title: 'ورود و بافت تاریخی',
          description: 'بازدید از میدان امیرچخماق و محلهٔ فهادان.',
          components: [
            { type: 'ACTIVITY', title: 'پیاده‌روی با راهنمای محلی', included: true, amount: 0n },
            { type: 'MEAL', title: 'شام در خانهٔ تاریخی', included: false, amount: 1_250_000n },
          ],
        },
        {
          title: 'باغ و معماری بادگیرها',
          description: 'بازدید از باغ دولت‌آباد و آب‌انبارهای شهر.',
          components: [
            { type: 'TRANSPORT', title: 'رفت‌وآمد شهری', included: true, amount: 0n },
            { type: 'ACTIVITY', title: 'ورودی باغ دولت‌آباد', included: false, amount: 450_000n },
          ],
        },
        {
          title: 'طلوع در کویر',
          description: 'گشت صبحگاهی و پایان برنامه پس از صبحانه.',
          components: [
            {
              type: 'ACTIVITY',
              title: 'گشت کویر با خودرو محلی',
              included: false,
              amount: 2_400_000n,
            },
          ],
        },
      ],
      components: [
        { type: 'ACCOMMODATION', title: 'دو شب اقامت در خانهٔ سنتی', included: true, amount: 0n },
      ],
    },
  },
  {
    type: 'TRIP_PACKAGE',
    slug: 'phase41-yazd-desert-sunset',
    title: 'غروب کویر و بافت یزد',
    description: 'برنامه‌ای یک‌روزه برای دیدن بافت تاریخی یزد و تماشای غروب در حاشیهٔ کویر.',
    price: 18_600_000n,
    destination: 'demo-yazd',
    featured: false,
    status: 'PUBLISHED',
    image: false,
    package: {
      durationDays: 1,
      includedServices: ['راهنمای محلی', 'رفت‌وآمد از مرکز شهر'],
      excludedServices: ['وعده‌های غذایی'],
      days: [
        {
          title: 'شهر و غروب کویر',
          description: 'بازدید از بافت خشتی و تماشای غروب در کویر.',
          components: [
            {
              type: 'FLIGHT',
              title: 'بلیط رفت‌وبرگشت تهران به یزد',
              included: false,
              amount: 13_500_000n,
            },
            { type: 'ACTIVITY', title: 'گشت پیادهٔ بافت تاریخی', included: true, amount: 0n },
            { type: 'MEAL', title: 'پذیرایی عصرانهٔ محلی', included: false, amount: 620_000n },
          ],
        },
      ],
      components: [
        { type: 'TRANSPORT', title: 'خودروی رفت‌وبرگشت شهری', included: true, amount: 0n },
      ],
    },
  },
  {
    type: 'TRIP_PACKAGE',
    slug: 'phase41-kashan-weekend',
    title: 'آخرهفتهٔ معماری در کاشان',
    description:
      'سفری دوروزه برای دیدن خانه‌های تاریخی و باغ فین، همراه با جابه‌جایی بین دیدنی‌ها.',
    price: 29_800_000n,
    destination: 'phase41-kashan',
    featured: false,
    status: 'PUBLISHED',
    image: false,
    package: {
      durationDays: 2,
      includedServices: ['یک شب اقامت', 'صبحانه'],
      excludedServices: ['ناهار و شام', 'بلیط موزه‌ها'],
      days: [
        {
          title: 'خانه‌های تاریخی',
          description: 'بازدید از خانهٔ طباطبایی‌ها و بروجردی‌ها.',
          components: [
            { type: 'ACTIVITY', title: 'راهنمای مجموعهٔ تاریخی', included: true, amount: 0n },
            { type: 'MEAL', title: 'ناهار محلی', included: false, amount: 980_000n },
          ],
        },
        {
          title: 'باغ فین و بازگشت',
          description: 'صبح در باغ فین و پایان سفر در مرکز شهر.',
          components: [
            { type: 'TRANSPORT', title: 'خودروی بین‌شهری گروه', included: true, amount: 0n },
          ],
        },
      ],
      components: [
        { type: 'ACCOMMODATION', title: 'یک شب اقامت در مهمان‌خانه', included: true, amount: 0n },
      ],
    },
  },
  {
    type: 'FLIGHT',
    slug: 'phase41-tehran-yazd',
    title: 'پرواز تهران به یزد',
    description: 'پرواز داخلی از فرودگاه مهرآباد به فرودگاه شهید صدوقی یزد.',
    price: 6_750_000n,
    destination: 'demo-yazd',
    featured: true,
    status: 'PUBLISHED',
    image: true,
    flight: {
      airline: 'هواپیمایی نمونهٔ توسعه',
      flightNumber: 'DV 214',
      originCode: 'THR',
      destinationCode: 'AZD',
      departureAt: '2027-03-20T05:30:00+03:30',
      arrivalAt: '2027-03-20T06:45:00+03:30',
      durationMinutes: 75,
      cabinClass: 'اکونومی',
      baggageInformation: 'بار مجاز ثبت‌شده: یک چمدان تا ۲۰ کیلوگرم.',
    },
  },
  {
    type: 'FLIGHT',
    slug: 'phase41-yazd-mashhad',
    title: 'پرواز یزد به مشهد',
    description: 'مسیر داخلی یزد به مشهد با زمان‌بندی ثبت‌شده برای دادهٔ توسعه.',
    price: 9_250_000n,
    destination: 'demo-yazd',
    featured: false,
    status: 'PUBLISHED',
    image: false,
    flight: {
      airline: 'هواپیمایی نمونهٔ توسعه',
      flightNumber: 'DV 328',
      originCode: 'AZD',
      destinationCode: 'MHD',
      departureAt: '2027-03-21T09:10:00+03:30',
      arrivalAt: '2027-03-21T10:45:00+03:30',
      durationMinutes: 95,
      cabinClass: 'اکونومی',
      baggageInformation: 'مقدار بار برای این نمونه در بلیط درج شده است.',
    },
  },
  {
    type: 'FLIGHT',
    slug: 'phase41-yazd-tehran',
    title: 'پرواز یزد به تهران',
    description: 'مسیر بازگشت از یزد به تهران با اطلاعات پرواز ثبت‌شده برای نمونه.',
    price: 7_150_000n,
    destination: 'demo-yazd',
    featured: false,
    status: 'PUBLISHED',
    image: false,
    flight: {
      airline: 'هواپیمایی نمونهٔ توسعه',
      flightNumber: 'DV 219',
      originCode: 'AZD',
      destinationCode: 'THR',
      departureAt: '2027-03-23T16:00:00+03:30',
      arrivalAt: '2027-03-23T17:15:00+03:30',
      durationMinutes: 75,
      cabinClass: 'اکونومی',
      baggageInformation: 'مقدار بار برای این نمونه در بلیط درج شده است.',
    },
  },
  {
    type: 'ACCOMMODATION',
    slug: 'phase41-yazd-house',
    title: 'اقامتگاه خانهٔ بادگیر',
    description: 'اقامتگاهی کوچک در بافت تاریخی یزد با حیاط مرکزی و فضای نشیمن سنتی.',
    price: 8_900_000n,
    destination: 'demo-yazd',
    featured: true,
    status: 'PUBLISHED',
    image: true,
    accommodation: {
      propertyName: 'خانهٔ بادگیر یزد',
      lodgingType: 'اقامتگاه سنتی',
      starRating: 3,
      guestCapacity: 2,
      checkInTime: '14:00',
      checkOutTime: '12:00',
      amenities: ['صبحانه', 'حیاط مرکزی', 'اینترنت بی‌سیم'],
    },
  },
  {
    type: 'ACCOMMODATION',
    slug: 'phase41-yazd-courtyard-room',
    title: 'اتاق حیاط آینه',
    description: 'اتاق چهار نفره در اقامتگاهی آرام با حیاط مرکزی در شهر یزد.',
    price: 5_750_000n,
    destination: 'demo-yazd',
    featured: false,
    status: 'PUBLISHED',
    image: false,
    accommodation: {
      propertyName: 'اقامتگاه حیاط آینه',
      lodgingType: 'اقامتگاه بوم‌گردی',
      starRating: null,
      guestCapacity: 4,
      checkInTime: '13:00',
      checkOutTime: '11:00',
      amenities: ['حیاط مرکزی', 'صبحانهٔ محلی'],
    },
  },
  {
    type: 'ACCOMMODATION',
    slug: 'phase41-kashan-garden-stay',
    title: 'اتاق حیاط نارنجستان',
    description: 'اتاق دو نفره در خانه‌ای بازسازی‌شده، نزدیک به خانه‌های تاریخی کاشان.',
    price: 6_400_000n,
    destination: 'phase41-kashan',
    featured: false,
    status: 'PUBLISHED',
    image: false,
    accommodation: {
      propertyName: 'خانهٔ نارنجستان کاشان',
      lodgingType: 'خانهٔ تاریخی',
      starRating: null,
      guestCapacity: 2,
      checkInTime: '15:00',
      checkOutTime: '11:30',
      amenities: ['صبحانهٔ محلی', 'حیاط', 'پارکینگ محدود'],
    },
  },
  {
    type: 'ACTIVITY',
    slug: 'phase41-yazd-old-town-walk',
    title: 'پیاده‌روی بافت تاریخی یزد',
    description: 'قدم‌زدن در کوچه‌های فهادان و آشنایی با معماری خشتی شهر.',
    price: 1_850_000n,
    destination: 'demo-yazd',
    featured: true,
    status: 'PUBLISHED',
    image: true,
    activity: {
      activityType: 'پیاده‌گردی شهری',
      durationMinutes: 150,
      meetingLocation: 'میدان امیرچخماق، ورودی شمالی',
      includedServices: ['راهنمای فارسی‌زبان', 'آب آشامیدنی'],
      excludedServices: ['هزینهٔ ورودی بناها'],
    },
  },
  {
    type: 'ACTIVITY',
    slug: 'phase41-yazd-stargazing',
    title: 'تماشای ستارگان کویر',
    description: 'برنامهٔ شبانهٔ رصد آسمان در سکوت حاشیهٔ کویر همراه با راهنمای محلی.',
    price: 2_250_000n,
    destination: 'demo-yazd',
    featured: false,
    status: 'PUBLISHED',
    image: false,
    activity: {
      activityType: 'رصد آسمان شب',
      durationMinutes: 180,
      meetingLocation: 'میدان ورودی روستای فهرج',
      includedServices: ['راهنمای محلی', 'چای و پذیرایی سبک'],
      excludedServices: ['رفت‌وآمد تا محل قرار'],
    },
  },
  {
    type: 'ACTIVITY',
    slug: 'phase41-kashan-cooking',
    title: 'کارگاه آشپزی کاشانی',
    description: 'آشنایی با چند غذای محلی در آشپزخانهٔ یک خانهٔ تاریخی کاشان.',
    price: 1_650_000n,
    destination: 'phase41-kashan',
    featured: false,
    status: 'PUBLISHED',
    image: false,
    activity: {
      activityType: 'کارگاه خوراک محلی',
      durationMinutes: 150,
      meetingLocation: 'خانهٔ تاریخی نزدیک بازار کاشان',
      includedServices: ['مواد اولیهٔ کارگاه', 'چشیدن غذای آماده‌شده'],
      excludedServices: ['رفت‌وآمد تا خانه'],
    },
  },
  {
    type: 'ACTIVITY',
    slug: 'phase41-kashan-finn-garden',
    title: 'بازدید راهنمایی‌شده از باغ فین',
    description: 'آشنایی با تاریخ باغ فین و مسیرهای اصلی آن همراه با راهنمای محلی.',
    price: 1_200_000n,
    destination: 'phase41-kashan',
    featured: false,
    status: 'PUBLISHED',
    image: false,
    activity: {
      activityType: 'بازدید فرهنگی',
      durationMinutes: 120,
      meetingLocation: 'ورودی اصلی باغ فین',
      includedServices: ['راهنمای محلی'],
      excludedServices: ['بلیط ورودی باغ'],
    },
  },
  {
    type: 'ACTIVITY',
    slug: 'phase41-draft-desert-walk',
    title: 'نمونهٔ پیش‌نویس گشت کویر',
    description: `این محصول عمداً منتشرنشده است. ${marker}`,
    price: 950_000n,
    destination: 'demo-yazd',
    featured: false,
    status: 'DRAFT',
    image: false,
    activity: {
      activityType: 'گشت کویری',
      durationMinutes: 90,
      meetingLocation: 'محل ملاقات در دست تکمیل',
      includedServices: [],
      excludedServices: [],
    },
  },
] as const;

async function seed(): Promise<void> {
  const iran = await prisma.destination.findUnique({
    where: { slug: 'demo-iran' },
    select: { id: true },
  });
  const yazd = await prisma.destination.findUnique({
    where: { slug: 'demo-yazd' },
    select: { id: true },
  });
  if (!iran || !yazd)
    throw new Error(
      'Run the existing development seed first; demo-iran and demo-yazd are required.',
    );

  const existingKashan = await prisma.destination.findUnique({
    where: { slug: 'phase41-kashan' },
    select: { description: true },
  });
  if (existingKashan && !existingKashan.description?.includes(marker))
    throw new Error('Refusing to update a destination without the Phase 4.1 sample marker.');
  const kashan = await prisma.destination.upsert({
    where: { slug: 'phase41-kashan' },
    update: {
      name: 'کاشان (نمونهٔ توسعه)',
      description: `مقصد نمونهٔ Phase 4.1. ${marker}`,
      isActive: true,
      archivedAt: null,
    },
    create: {
      name: 'کاشان (نمونهٔ توسعه)',
      slug: 'phase41-kashan',
      type: 'CITY',
      countryCode: 'IR',
      province: 'اصفهان',
      description: `مقصد نمونهٔ Phase 4.1. ${marker}`,
      parentId: iran.id,
    },
  });
  const providerExisting = await prisma.provider.findUnique({
    where: { slug: providerSlug },
    select: { id: true, administrativeNotes: true },
  });
  if (providerExisting && !providerExisting.administrativeNotes?.includes(marker))
    throw new Error('Refusing to update a provider without the Phase 4.1 sample marker.');
  const provider = await prisma.provider.upsert({
    where: { slug: providerSlug },
    update: {
      displayName: 'تأمین‌کنندهٔ نمونهٔ توسعه',
      type: 'TOUR_OPERATOR',
      status: 'ACTIVE',
      administrativeNotes: marker,
      archivedAt: null,
    },
    create: {
      displayName: 'تأمین‌کنندهٔ نمونهٔ توسعه',
      slug: providerSlug,
      type: 'TOUR_OPERATOR',
      status: 'ACTIVE',
      administrativeNotes: marker,
    },
  });
  const destinations = new Map([
    ['demo-yazd', yazd.id],
    ['phase41-kashan', kashan.id],
  ]);

  for (const definition of productDefinitions) {
    const existing = await prisma.product.findUnique({
      where: { slug: definition.slug },
      select: { providerId: true, description: true },
    });
    if (
      existing &&
      (existing.providerId !== provider.id || !existing.description?.includes(marker))
    ) {
      throw new Error(
        `Refusing to update product ${definition.slug} without the Phase 4.1 sample marker.`,
      );
    }
    const product = await prisma.product.upsert({
      where: { slug: definition.slug },
      update: {
        type: definition.type,
        title: definition.title,
        description: `${definition.description} ${marker}`,
        status: definition.status,
        isFeatured: definition.featured,
        sellingPriceAmount: definition.price,
        sellingCurrencyCode: 'TOM',
        archivedAt: null,
      },
      create: {
        providerId: provider.id,
        type: definition.type,
        title: definition.title,
        slug: definition.slug,
        description: `${definition.description} ${marker}`,
        status: definition.status,
        isFeatured: definition.featured,
        sellingPriceAmount: definition.price,
        sellingCurrencyCode: 'TOM',
      },
    });

    await prisma.productDestination.deleteMany({ where: { productId: product.id } });
    await prisma.productDestination.create({
      data: {
        productId: product.id,
        destinationId: destinations.get(definition.destination)!,
        position: 1,
      },
    });
    await prisma.productImage.deleteMany({ where: { productId: product.id } });
    if (definition.image) {
      await prisma.productImage.create({
        data: {
          productId: product.id,
          imageUrl:
            'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=80',
          altText: `چشم‌انداز سفر ${definition.title}`,
          caption: 'تصویر نمونه برای توسعه',
          position: 1,
          isPrimary: true,
        },
      });
    }

    if ('flight' in definition) {
      await prisma.flightDetails.upsert({
        where: { productId: product.id },
        update: definition.flight,
        create: { productId: product.id, ...definition.flight },
      });
    }
    if ('accommodation' in definition) {
      const accommodation = {
        ...definition.accommodation,
        amenities: [...definition.accommodation.amenities],
      };
      await prisma.accommodationDetails.upsert({
        where: { productId: product.id },
        update: accommodation,
        create: { productId: product.id, ...accommodation },
      });
    }
    if ('activity' in definition) {
      const activity = {
        ...definition.activity,
        includedServices: [...definition.activity.includedServices],
        excludedServices: [...definition.activity.excludedServices],
      };
      await prisma.activityDetails.upsert({
        where: { productId: product.id },
        update: activity,
        create: { productId: product.id, ...activity },
      });
    }
    if ('package' in definition) {
      const packageDefinition = definition.package;
      const existingPackage = await prisma.travelPackage.findUnique({
        where: {
          providerId_slug: { providerId: provider.id, slug: definition.slug },
        },
        select: { description: true, productId: true },
      });
      if (
        existingPackage &&
        (!existingPackage.description?.includes(marker) || existingPackage.productId !== product.id)
      ) {
        throw new Error(
          `Refusing to update package ${definition.slug} without its Phase 4.1 sample marker and product link.`,
        );
      }
      const travelPackage = await prisma.travelPackage.upsert({
        where: { providerId_slug: { providerId: provider.id, slug: definition.slug } },
        update: {
          title: definition.title,
          description: `${definition.description} ${marker}`,
          durationDays: packageDefinition.durationDays,
          includedServices: [...packageDefinition.includedServices],
          excludedServices: [...packageDefinition.excludedServices],
          priceAmount: definition.price,
          currencyCode: 'TOM',
          status: definition.status,
          productId: product.id,
        },
        create: {
          providerId: provider.id,
          title: definition.title,
          slug: definition.slug,
          description: `${definition.description} ${marker}`,
          durationDays: packageDefinition.durationDays,
          includedServices: [...packageDefinition.includedServices],
          excludedServices: [...packageDefinition.excludedServices],
          priceAmount: definition.price,
          currencyCode: 'TOM',
          status: definition.status,
          productId: product.id,
        },
      });
      await prisma.packageDestination.deleteMany({ where: { packageId: travelPackage.id } });
      await prisma.packageDestination.create({
        data: {
          packageId: travelPackage.id,
          destinationId: destinations.get(definition.destination)!,
          position: 1,
        },
      });
      await prisma.packageComponent.deleteMany({ where: { packageId: travelPackage.id } });
      await prisma.itineraryDay.deleteMany({ where: { packageId: travelPackage.id } });
      for (const [index, day] of packageDefinition.days.entries()) {
        const itineraryDay = await prisma.itineraryDay.create({
          data: {
            packageId: travelPackage.id,
            dayNumber: index + 1,
            title: day.title,
            description: day.description,
          },
        });
        for (const component of day.components) {
          await prisma.packageComponent.create({
            data: {
              packageId: travelPackage.id,
              componentType: component.type,
              title: component.title,
              position:
                (await prisma.packageComponent.count({ where: { packageId: travelPackage.id } })) +
                1,
              quantity: 1,
              isIncluded: component.included,
              sellingAmount: component.amount,
              sellingCurrencyCode: 'TOM',
              itineraryDayId: itineraryDay.id,
            },
          });
        }
      }
      for (const component of packageDefinition.components) {
        await prisma.packageComponent.create({
          data: {
            packageId: travelPackage.id,
            componentType: component.type,
            title: component.title,
            position:
              (await prisma.packageComponent.count({ where: { packageId: travelPackage.id } })) + 1,
            quantity: 1,
            isIncluded: component.included,
            sellingAmount: component.amount,
            sellingCurrencyCode: 'TOM',
          },
        });
      }
    }
  }
  console.info(
    `Phase 4.1 development catalogue seeded idempotently (${productDefinitions.length} products).`,
  );
}

try {
  await seed();
} finally {
  await prisma.$disconnect();
}
