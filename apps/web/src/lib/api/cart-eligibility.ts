import type { Product } from '@/types/catalog';

export function cartEligibility(
  product: Product,
  now = new Date(),
): { supported: true } | { supported: false; reason: string } {
  if (product.type === 'TRIP_PACKAGE' && product.tripPackage?.durationDays) {
    return { supported: true };
  }

  if (product.type === 'FLIGHT' && product.flight?.departureAt && product.flight.arrivalAt) {
    const departureAt = new Date(product.flight.departureAt);
    const arrivalAt = new Date(product.flight.arrivalAt);
    if (
      !Number.isNaN(departureAt.getTime()) &&
      !Number.isNaN(arrivalAt.getTime()) &&
      departureAt > now &&
      arrivalAt > departureAt
    ) {
      return { supported: true };
    }
  }

  return product.type === 'ACCOMMODATION'
    ? {
        supported: false,
        reason: 'افزودن اقامتگاه فعلاً در دسترس نیست؛ تاریخ اقامت و موجودی ثبت نمی‌شود.',
      }
    : product.type === 'ACTIVITY'
      ? {
          supported: false,
          reason: 'افزودن تجربه فعلاً در دسترس نیست؛ زمان‌بندی و ظرفیت ثبت نمی‌شود.',
        }
      : {
          supported: false,
          reason: 'این پرواز زمان رفت‌وبرگشت مشخص و معتبری ندارد.',
        };
}
