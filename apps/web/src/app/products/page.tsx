import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, ChevronLeft, ChevronRight, SlidersHorizontal } from 'lucide-react';
import { SiteHeader } from '@/components/layout/site-header';
import { SiteFooter } from '@/components/layout/site-footer';
import { ProductCard } from '@/components/products/product-card';
import { EmptyState, ErrorState } from '@/components/ui/feedback';
import { getDestinations, getProducts, type ApiResult } from '@/lib/api/client';
import type { PageResult, Product, ProductQuery, ProductType } from '@/types/catalog';
import { formatPersianNumber } from '@/lib/format/date';
import { ProductFilters } from '@/components/products/product-filters';
import { countActiveProductFilters } from '@/lib/format/product-filters';

export const metadata: Metadata = {
  title: 'فهرست سفرها',
  description: 'جست‌وجو و مقایسهٔ بسته‌های سفر، پروازها، اقامت‌ها و تجربه‌های منتشرشده.',
  alternates: { canonical: '/products' },
};

type SearchParams = Record<string, string | string[] | undefined>;
const productTypes: ProductType[] = ['TRIP_PACKAGE', 'FLIGHT', 'ACCOMMODATION', 'ACTIVITY'];

function valueOf(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

function pageOf(value: string): number {
  if (!/^\d+$/.test(value)) return 1;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? Math.min(parsed, 1_000_000) : 1;
}

function daysOf(value: string): number | undefined {
  if (!/^\d+$/.test(value)) return undefined;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 1 && parsed <= 365 ? parsed : undefined;
}

function isCurrencyCode(value: string): boolean {
  if (!/^[A-Z]{3}$/.test(value)) return false;
  try {
    new Intl.NumberFormat('en', { style: 'currency', currency: value });
    return true;
  } catch {
    return false;
  }
}

function selectionOf<T extends string>(value: string, choices: readonly T[], fallback: T): T {
  return choices.includes(value as T) ? (value as T) : fallback;
}

function buildPaginationHref(params: SearchParams, page: number): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    const scalar = valueOf(value);
    if (scalar && key !== 'page') query.set(key, scalar);
  }
  query.set('page', String(page));
  return `/products?${query.toString()}`;
}

function PageNumbers({
  page,
  pageCount,
  params,
}: {
  page: number;
  pageCount: number;
  params: SearchParams;
}) {
  if (pageCount <= 1) return null;
  const pages = Array.from({ length: Math.min(5, pageCount) }, (_, index) => {
    const first = Math.max(1, Math.min(page - 2, pageCount - 4));
    return first + index;
  }).filter((number) => number <= pageCount);

  return (
    <nav className="pagination" aria-label="صفحه‌های فهرست">
      {page > 1 ? (
        <Link
          className="pagination-arrow"
          href={buildPaginationHref(params, page - 1)}
          aria-label="صفحهٔ قبل"
        >
          <ChevronRight size={18} />
        </Link>
      ) : (
        <span className="pagination-arrow is-disabled" aria-hidden="true">
          <ChevronRight size={18} />
        </span>
      )}
      {pages.map((number) =>
        number === page ? (
          <span className="pagination-number is-current" aria-current="page" key={number}>
            {formatPersianNumber(number)}
          </span>
        ) : (
          <Link
            className="pagination-number"
            href={buildPaginationHref(params, number)}
            key={number}
          >
            {formatPersianNumber(number)}
          </Link>
        ),
      )}
      {page < pageCount ? (
        <Link
          className="pagination-arrow"
          href={buildPaginationHref(params, page + 1)}
          aria-label="صفحهٔ بعد"
        >
          <ChevronLeft size={18} />
        </Link>
      ) : (
        <span className="pagination-arrow is-disabled" aria-hidden="true">
          <ChevronLeft size={18} />
        </span>
      )}
    </nav>
  );
}

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const typeValue = valueOf(params.type);
  const type = productTypes.includes(typeValue as ProductType)
    ? (typeValue as ProductType)
    : undefined;
  const sortBy = selectionOf(
    valueOf(params.sortBy),
    ['createdAt', 'title', 'price'] as const,
    'createdAt',
  );
  const sortOrder = selectionOf(valueOf(params.sortOrder), ['asc', 'desc'] as const, 'desc');
  const page = pageOf(valueOf(params.page));
  const currencyCode = valueOf(params.currencyCode).trim().toUpperCase();
  const minPrice = valueOf(params.minPrice).trim();
  const maxPrice = valueOf(params.maxPrice).trim();
  const minDurationInput = valueOf(params.minDurationDays).trim();
  const maxDurationInput = valueOf(params.maxDurationDays).trim();
  const minDurationDays = daysOf(minDurationInput);
  const maxDurationDays = daysOf(maxDurationInput);
  const priceRequiresCurrency = Boolean(minPrice || maxPrice || sortBy === 'price');
  const invalidCurrency = Boolean(currencyCode) && !isCurrencyCode(currencyCode);
  const invalidMinPrice = Boolean(minPrice) && !/^\d{1,19}$/.test(minPrice);
  const invalidMaxPrice = Boolean(maxPrice) && !/^\d{1,19}$/.test(maxPrice);
  const invalidMinDuration = Boolean(minDurationInput) && minDurationDays === undefined;
  const invalidMaxDuration = Boolean(maxDurationInput) && maxDurationDays === undefined;
  const invalidPriceRange =
    /^\d{1,19}$/.test(minPrice) &&
    /^\d{1,19}$/.test(maxPrice) &&
    BigInt(minPrice) > BigInt(maxPrice);
  const invalidDurationRange =
    minDurationDays !== undefined &&
    maxDurationDays !== undefined &&
    minDurationDays > maxDurationDays;
  const filterError =
    priceRequiresCurrency && !currencyCode
      ? 'برای فیلتر یا مرتب‌سازی بر اساس قیمت، کد ارز را وارد کنید.'
      : invalidCurrency
        ? 'کد ارز باید یک کد سه‌حرفی معتبر باشد.'
        : invalidMinPrice || invalidMaxPrice
          ? 'محدودهٔ قیمت باید عدد صحیح و حداکثر ۱۹ رقم باشد.'
          : invalidPriceRange
            ? 'حداقل قیمت نمی‌تواند بیشتر از حداکثر قیمت باشد.'
            : invalidMinDuration || invalidMaxDuration
              ? 'مدت سفر باید عددی بین ۱ تا ۳۶۵ روز باشد.'
              : invalidDurationRange
                ? 'حداقل مدت نمی‌تواند بیشتر از حداکثر مدت باشد.'
                : null;
  const query: ProductQuery = {
    page,
    pageSize: 12,
    search: valueOf(params.search).trim() || undefined,
    type,
    destinationId: valueOf(params.destinationId) || undefined,
    minPrice: minPrice || undefined,
    maxPrice: maxPrice || undefined,
    currencyCode: currencyCode || undefined,
    minDurationDays,
    maxDurationDays,
    sortBy,
    sortOrder,
  };

  const [productsResult, destinationsResult] = await Promise.all([
    filterError ? Promise.resolve<ApiResult<PageResult<Product>> | null>(null) : getProducts(query),
    getDestinations({ page: 1, pageSize: 100 }),
  ]);
  const destinationName = destinationsResult.ok
    ? destinationsResult.data.data.find((item) => item.id === valueOf(params.destinationId))?.name
    : undefined;
  const activeFilters = [
    valueOf(params.search).trim() ? `جست‌وجو: ${valueOf(params.search).trim()}` : null,
    type
      ? `نوع: ${
          { TRIP_PACKAGE: 'بستهٔ سفر', FLIGHT: 'پرواز', ACCOMMODATION: 'اقامت', ACTIVITY: 'تجربه' }[
            type
          ]
        }`
      : null,
    valueOf(params.destinationId)
      ? `مقصد: ${destinationName ?? valueOf(params.destinationId)}`
      : null,
    minPrice || maxPrice
      ? `قیمت ${minPrice || 'بدون حداقل'} تا ${maxPrice || 'بدون حداکثر'} ${currencyCode}`
      : null,
    minDurationDays || maxDurationDays
      ? `مدت ${minDurationDays ?? 'بدون حداقل'} تا ${maxDurationDays ?? 'بدون حداکثر'} روز`
      : null,
  ].filter((item): item is string => item !== null);
  const pageTitle =
    type === 'TRIP_PACKAGE'
      ? 'بسته‌های سفر'
      : type === 'FLIGHT'
        ? 'پروازها'
        : type === 'ACCOMMODATION'
          ? 'اقامت‌ها'
          : type === 'ACTIVITY'
            ? 'تجربه‌ها'
            : 'همهٔ سفرها';

  return (
    <>
      <SiteHeader />
      <main className="page-main container">
        <div className="breadcrumb">
          <Link href="/">خانه</Link>
          <span aria-hidden="true">/</span>
          <span>{pageTitle}</span>
        </div>
        <div className="catalog-heading">
          <div>
            <p className="eyebrow">برای مسیر بعدی</p>
            <h1>{pageTitle}</h1>
            <p>گزینه‌های منتشرشده را جست‌وجو و با هم مقایسه کنید.</p>
          </div>
          <span className="catalog-heading-icon" aria-hidden="true">
            <SlidersHorizontal size={27} />
          </span>
        </div>

        <div className="catalog-layout">
          <ProductFilters
            activeFilters={activeFilters}
            activeFilterCount={countActiveProductFilters({
              search: valueOf(params.search),
              type,
              destinationId: valueOf(params.destinationId),
              minPrice,
              maxPrice,
              minDurationDays,
              maxDurationDays,
            })}
          >
            <form action="/products" method="get" className="filter-form">
              <label className="field-label">
                جست‌وجو
                <input
                  name="search"
                  type="search"
                  defaultValue={valueOf(params.search)}
                  placeholder="نام سفر یا مقصد"
                />
              </label>
              <label className="field-label">
                نوع سفر
                <select name="type" defaultValue={type ?? ''}>
                  <option value="">همهٔ انواع</option>
                  <option value="TRIP_PACKAGE">بستهٔ سفر</option>
                  <option value="FLIGHT">پرواز</option>
                  <option value="ACCOMMODATION">اقامت</option>
                  <option value="ACTIVITY">تجربه</option>
                </select>
              </label>
              <label className="field-label">
                مقصد
                <select name="destinationId" defaultValue={valueOf(params.destinationId)}>
                  <option value="">همهٔ مقصدها</option>
                  {destinationsResult.ok &&
                    destinationsResult.data.data.map((destination) => (
                      <option key={destination.id} value={destination.id}>
                        {destination.name}
                      </option>
                    ))}
                </select>
              </label>
              <div className="field-group-label">محدودهٔ قیمت</div>
              <label className="field-label">
                از
                <input
                  name="minPrice"
                  inputMode="numeric"
                  pattern="[0-9]{1,19}"
                  maxLength={19}
                  defaultValue={minPrice}
                  placeholder="مثلاً ۲۰۰۰۰۰۰۰"
                  dir="ltr"
                />
              </label>
              <label className="field-label">
                تا
                <input
                  name="maxPrice"
                  inputMode="numeric"
                  pattern="[0-9]{1,19}"
                  maxLength={19}
                  defaultValue={maxPrice}
                  placeholder="مثلاً ۸۰۰۰۰۰۰۰"
                  dir="ltr"
                />
              </label>
              <label className="field-label">
                واحد قیمت
                <input
                  name="currencyCode"
                  type="text"
                  dir="ltr"
                  minLength={3}
                  maxLength={3}
                  pattern="[A-Za-z]{3}"
                  defaultValue={currencyCode}
                  placeholder="TOM"
                  aria-describedby="currency-hint"
                  required={priceRequiresCurrency}
                />
                <small className="field-hint" id="currency-hint">
                  کد سه‌حرفی ارز، مثل TOM یا USD
                </small>
              </label>
              <div className="field-group-label">مدت بستهٔ سفر (روز)</div>
              <div className="inline-fields">
                <label className="field-label">
                  از
                  <input
                    name="minDurationDays"
                    type="number"
                    min="1"
                    max="365"
                    defaultValue={valueOf(params.minDurationDays)}
                    dir="ltr"
                  />
                </label>
                <label className="field-label">
                  تا
                  <input
                    name="maxDurationDays"
                    type="number"
                    min="1"
                    max="365"
                    defaultValue={valueOf(params.maxDurationDays)}
                    dir="ltr"
                  />
                </label>
              </div>
              <label className="field-label">
                مرتب‌سازی
                <select name="sortBy" defaultValue={sortBy}>
                  <option value="createdAt">جدیدترین</option>
                  <option value="title">عنوان</option>
                  <option value="price">قیمت (با انتخاب واحد)</option>
                </select>
              </label>
              <label className="field-label">
                ترتیب
                <select name="sortOrder" defaultValue={sortOrder}>
                  <option value="desc">نزولی</option>
                  <option value="asc">صعودی</option>
                </select>
              </label>
              <button className="button button-primary filter-submit" type="submit">
                اعمال فیلترها <ArrowLeft size={16} />
              </button>
              <Link className="filter-reset" href="/products">
                پاک‌کردن فیلترها
              </Link>
            </form>
          </ProductFilters>

          <section className="catalog-results" aria-live="polite">
            <div className="results-toolbar">
              {productsResult?.ok ? (
                <p>{formatPersianNumber(productsResult.data.pagination.total)} نتیجه</p>
              ) : (
                <p>نتایج سفرها</p>
              )}
              {destinationsResult.ok && (
                <span>
                  {formatPersianNumber(destinationsResult.data.data.length)} مقصد در فهرست انتخاب
                </span>
              )}
            </div>
            {filterError ? (
              <div className="feedback-card error-card">
                <span className="feedback-icon">
                  <SlidersHorizontal size={22} />
                </span>
                <h2>فیلترها را بررسی کنید</h2>
                <p>{filterError}</p>
              </div>
            ) : productsResult && productsResult.ok ? (
              productsResult.data.data.length ? (
                <>
                  <div className="product-grid">
                    {productsResult.data.data.map((product) => (
                      <ProductCard key={product.id} product={product} />
                    ))}
                  </div>
                  <PageNumbers
                    page={productsResult.data.pagination.page}
                    pageCount={productsResult.data.pagination.pageCount}
                    params={params}
                  />
                </>
              ) : (
                <EmptyState
                  title="سفری با این مشخصات پیدا نشد"
                  message="فیلترها را تغییر دهید یا دوباره همهٔ سفرهای منتشرشده را ببینید."
                />
              )
            ) : (
              <ErrorState
                message={
                  productsResult?.ok === false ? productsResult.message : 'نتایج در دسترس نیستند.'
                }
                retryHref="/products"
              />
            )}
          </section>
        </div>
        <div className="catalog-back">
          <Link className="text-link" href="/">
            <ArrowLeft size={16} /> بازگشت به صفحهٔ اصلی
          </Link>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
