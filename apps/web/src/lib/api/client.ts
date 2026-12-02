import type { Destination, PageResult, Product, ProductQuery } from '../../types/catalog.js';

const apiBaseUrl = (process.env.API_BASE_URL ?? 'http://localhost:3001/api/v1').replace(/\/$/, '');

export type ApiResult<T> =
  { ok: true; data: T } | { ok: false; status: number | null; message: string };

export class PublicApiError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null) {
    super(message);
    this.status = status;
    this.name = 'PublicApiError';
  }
}

async function requestJson<T>(path: string, revalidate = 60): Promise<ApiResult<T>> {
  try {
    const response = await fetch(`${apiBaseUrl}${path}`, {
      headers: { accept: 'application/json' },
      next: { revalidate },
    });
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        message:
          response.status === 404
            ? 'موردی با این مشخصات پیدا نشد.'
            : 'دریافت اطلاعات با مشکل روبه‌رو شد.',
      };
    }
    const data: unknown = await response.json();
    if (data === null || typeof data !== 'object') {
      return { ok: false, status: response.status, message: 'پاسخ سرویس معتبر نیست.' };
    }
    return { ok: true, data: data as T };
  } catch {
    return {
      ok: false,
      status: null,
      message: 'ارتباط با سرویس برقرار نشد. کمی بعد دوباره تلاش کنید.',
    };
  }
}

function queryString(params: ProductQuery | Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params) as Array<
    [string, string | number | undefined]
  >) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const query = search.toString();
  return query ? `?${query}` : '';
}

function isPageResult<T>(
  value: unknown,
  isRow: (row: unknown) => row is T,
): value is PageResult<T> {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as { data?: unknown; pagination?: unknown };
  if (
    !Array.isArray(candidate.data) ||
    !candidate.data.every(isRow) ||
    !candidate.pagination ||
    typeof candidate.pagination !== 'object'
  ) {
    return false;
  }
  const pagination = candidate.pagination as Record<string, unknown>;
  return ['page', 'pageSize', 'total', 'pageCount'].every((key) =>
    Number.isInteger(pagination[key]),
  );
}

function isStringOrNull(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function isImage(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === 'string' &&
    typeof record.imageUrl === 'string' &&
    isStringOrNull(record.altText) &&
    isStringOrNull(record.caption) &&
    Number.isInteger(record.position) &&
    typeof record.isPrimary === 'boolean'
  );
}

function isDestinationSummary(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === 'string' &&
    typeof record.slug === 'string' &&
    typeof record.name === 'string' &&
    typeof record.type === 'string'
  );
}

function isDestination(value: unknown): value is Destination {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === 'string' &&
    typeof record.slug === 'string' &&
    typeof record.name === 'string' &&
    typeof record.type === 'string' &&
    Array.isArray(record.images) &&
    record.images.every(isImage) &&
    (record.parent === null || isDestinationSummary(record.parent)) &&
    isStringOrNull(record.description) &&
    isStringOrNull(record.countryCode) &&
    isStringOrNull(record.province) &&
    typeof record.isFeatured === 'boolean'
  );
}

function isPackageComponent(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === 'string' &&
    typeof record.title === 'string' &&
    typeof record.componentType === 'string' &&
    isStringOrNull(record.description) &&
    Number.isInteger(record.position) &&
    Number.isInteger(record.quantity) &&
    typeof record.isIncluded === 'boolean' &&
    (record.separatePriceAmount === undefined || typeof record.separatePriceAmount === 'string') &&
    (record.currencyCode === undefined || typeof record.currencyCode === 'string')
  );
}

function isProductTypeDetails(type: string, value: Record<string, unknown>): boolean {
  if (type === 'FLIGHT') {
    if (!value.flight || typeof value.flight !== 'object') return false;
    const flight = value.flight as Record<string, unknown>;
    return (
      typeof flight.airline === 'string' &&
      typeof flight.originCode === 'string' &&
      typeof flight.destinationCode === 'string'
    );
  }
  if (type === 'ACCOMMODATION') {
    if (!value.accommodation || typeof value.accommodation !== 'object') return false;
    const accommodation = value.accommodation as Record<string, unknown>;
    return typeof accommodation.propertyName === 'string' && isStringArray(accommodation.amenities);
  }
  if (type === 'ACTIVITY') {
    if (!value.activity || typeof value.activity !== 'object') return false;
    const activity = value.activity as Record<string, unknown>;
    return (
      typeof activity.activityType === 'string' &&
      isStringArray(activity.includedServices) &&
      isStringArray(activity.excludedServices)
    );
  }
  if (type === 'TRIP_PACKAGE') {
    if (!value.tripPackage || typeof value.tripPackage !== 'object') return false;
    const trip = value.tripPackage as Record<string, unknown>;
    return (
      Number.isInteger(trip.durationDays) &&
      isStringArray(trip.includedServices) &&
      isStringArray(trip.excludedServices) &&
      Array.isArray(trip.itinerary) &&
      trip.itinerary.every(
        (day) =>
          day &&
          typeof day === 'object' &&
          Number.isInteger((day as Record<string, unknown>).dayNumber) &&
          typeof (day as Record<string, unknown>).title === 'string' &&
          isStringOrNull((day as Record<string, unknown>).description) &&
          Array.isArray((day as Record<string, unknown>).components) &&
          ((day as Record<string, unknown>).components as unknown[]).every(isPackageComponent),
      ) &&
      Array.isArray(trip.unassignedComponents) &&
      trip.unassignedComponents.every(isPackageComponent)
    );
  }
  return false;
}

function isProduct(value: unknown): value is Product {
  if (!value || typeof value !== 'object') return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.id === 'string' &&
    typeof record.slug === 'string' &&
    typeof record.title === 'string' &&
    typeof record.priceAmount === 'string' &&
    typeof record.currencyCode === 'string' &&
    ['TRIP_PACKAGE', 'FLIGHT', 'ACCOMMODATION', 'ACTIVITY'].includes(String(record.type)) &&
    typeof record.isFeatured === 'boolean' &&
    typeof record.createdAt === 'string' &&
    isStringOrNull(record.description) &&
    Array.isArray(record.images) &&
    record.images.every(isImage) &&
    Array.isArray(record.destinations) &&
    record.destinations.every(isDestinationSummary) &&
    isProductTypeDetails(String(record.type), record)
  );
}

export async function getDestinations(
  params: Record<string, string | number | undefined> = {},
  featured = false,
): Promise<ApiResult<PageResult<Destination>>> {
  const result = await requestJson<unknown>(
    `/destinations${featured ? '/featured' : ''}${queryString(params)}`,
  );
  if (!result.ok) return result;
  return isPageResult<Destination>(result.data, isDestination)
    ? { ok: true, data: result.data }
    : { ok: false, status: null, message: 'ساختار فهرست مقصدها قابل خواندن نیست.' };
}

export async function getDestination(slug: string): Promise<ApiResult<Destination>> {
  const result = await requestJson<unknown>(`/destinations/${encodeURIComponent(slug)}`);
  if (!result.ok) return result;
  if (!isDestination(result.data)) {
    return { ok: false, status: null, message: 'ساختار اطلاعات مقصد قابل خواندن نیست.' };
  }
  return { ok: true, data: result.data };
}

export async function getProducts(
  query: ProductQuery = {},
  featured = false,
): Promise<ApiResult<PageResult<Product>>> {
  const result = await requestJson<unknown>(
    `/products${featured ? '/featured' : ''}${queryString(query)}`,
  );
  if (!result.ok) return result;
  return isPageResult<Product>(result.data, isProduct)
    ? { ok: true, data: result.data }
    : { ok: false, status: null, message: 'ساختار فهرست محصولات قابل خواندن نیست.' };
}

export async function getProductsAtDestination(
  slug: string,
  query: ProductQuery = {},
): Promise<ApiResult<PageResult<Product>>> {
  const result = await requestJson<unknown>(
    `/destinations/${encodeURIComponent(slug)}/products${queryString(query)}`,
  );
  if (!result.ok) return result;
  return isPageResult<Product>(result.data, isProduct)
    ? { ok: true, data: result.data }
    : { ok: false, status: null, message: 'ساختار فهرست محصولات مقصد قابل خواندن نیست.' };
}

export async function getProduct(slug: string): Promise<ApiResult<Product>> {
  const result = await requestJson<unknown>(`/products/${encodeURIComponent(slug)}`);
  if (!result.ok) return result;
  if (!isProduct(result.data)) {
    return { ok: false, status: null, message: 'ساختار اطلاعات محصول قابل خواندن نیست.' };
  }
  return { ok: true, data: result.data };
}

export function unwrap<T>(result: ApiResult<T>): T {
  if (!result.ok) throw new PublicApiError(result.message, result.status);
  return result.data;
}
