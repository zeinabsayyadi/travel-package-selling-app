import { Prisma } from '../generated/prisma/client.js';

export const cartProductSelect = {
  id: true,
  title: true,
  slug: true,
  description: true,
  type: true,
  status: true,
  archivedAt: true,
  sellingPriceAmount: true,
  sellingCurrencyCode: true,
  supplierCostAmount: true,
  supplierCostCurrency: true,
  provider: {
    select: {
      id: true,
      displayName: true,
      status: true,
      archivedAt: true,
    },
  },
  images: {
    orderBy: [{ isPrimary: 'desc' }, { position: 'asc' }],
    take: 1,
    select: { imageUrl: true, altText: true },
  },
  destinations: {
    where: { destination: { isActive: true, archivedAt: null } },
    orderBy: { position: 'asc' },
    select: { destination: { select: { id: true, name: true, slug: true } } },
  },
  travelPackage: {
    select: {
      status: true,
      durationDays: true,
      includedServices: true,
      excludedServices: true,
      destinations: {
        where: { destination: { isActive: true, archivedAt: null } },
        orderBy: { position: 'asc' },
        select: { destination: { select: { id: true, name: true, slug: true } } },
      },
      itinerary: {
        orderBy: { dayNumber: 'asc' },
        select: { dayNumber: true, title: true, description: true },
      },
      components: {
        orderBy: { position: 'asc' },
        select: {
          componentType: true,
          title: true,
          description: true,
          position: true,
          quantity: true,
          isIncluded: true,
          sellingAmount: true,
          sellingCurrencyCode: true,
          providerId: true,
          provider: { select: { id: true, displayName: true } },
        },
      },
    },
  },
  flight: {
    select: {
      airline: true,
      flightNumber: true,
      originCode: true,
      destinationCode: true,
      departureAt: true,
      arrivalAt: true,
      durationMinutes: true,
      cabinClass: true,
      baggageInformation: true,
    },
  },
  accommodation: {
    select: {
      propertyName: true,
      lodgingType: true,
      starRating: true,
      guestCapacity: true,
      checkInTime: true,
      checkOutTime: true,
      amenities: true,
    },
  },
  activity: {
    select: {
      activityType: true,
      durationMinutes: true,
      meetingLocation: true,
      includedServices: true,
      excludedServices: true,
    },
  },
} satisfies Prisma.ProductSelect;

export type CartProduct = Prisma.ProductGetPayload<{ select: typeof cartProductSelect }>;

export function unavailableProductReason(product: CartProduct): string | null {
  if (
    product.status !== 'PUBLISHED' ||
    product.archivedAt ||
    product.provider.status !== 'ACTIVE' ||
    product.provider.archivedAt
  ) {
    return 'این محصول دیگر منتشرشده یا در دسترس نیست.';
  }

  if (product.type === 'TRIP_PACKAGE') {
    if (
      product.travelPackage?.status !== 'PUBLISHED' ||
      product.travelPackage.durationDays < 1 ||
      product.travelPackage.destinations.length === 0
    ) {
      return 'اطلاعات بستهٔ سفر کامل یا منتشرشده نیست.';
    }
    return null;
  }

  if (product.type === 'FLIGHT') {
    const flight = product.flight;
    if (!flight?.departureAt || !flight.arrivalAt || flight.arrivalAt <= flight.departureAt) {
      return 'این پرواز زمان رفت‌وبرگشت مشخص و معتبری ندارد.';
    }
    if (flight.departureAt <= new Date()) return 'زمان این پرواز گذشته است.';
    if (product.destinations.length === 0) return 'مقصد فعالی برای این پرواز ثبت نشده است.';
    return null;
  }

  if (product.destinations.length === 0) return 'مقصد فعالی برای این محصول ثبت نشده است.';

  if (product.type === 'ACCOMMODATION') {
    return product.accommodation?.propertyName.trim() ? null : 'اطلاعات اقامتگاه کامل نیست.';
  }
  if (product.type === 'ACTIVITY') {
    return product.activity?.activityType.trim() ? null : 'اطلاعات تجربه کامل نیست.';
  }
  return 'نوع این محصول برای ثبت سفارش پشتیبانی نمی‌شود.';
}
