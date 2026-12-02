import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, MapPin } from 'lucide-react';
import { SiteHeader } from '@/components/layout/site-header';
import { SiteFooter } from '@/components/layout/site-footer';
import { ProductCard } from '@/components/products/product-card';
import { EmptyState, ErrorState } from '@/components/ui/feedback';
import { RemoteImage } from '@/components/ui/remote-image';
import { SectionHeading } from '@/components/ui/section-heading';
import { getDestination, getProductsAtDestination } from '@/lib/api/client';
import { formatPersianNumber } from '@/lib/format/date';

type RouteParams = { slug: string };
type SearchParams = Record<string, string | string[] | undefined>;

function valueOf(value: string | string[] | undefined): string {
  return Array.isArray(value) ? (value[0] ?? '') : (value ?? '');
}

export async function generateMetadata({
  params,
}: {
  params: Promise<RouteParams>;
}): Promise<Metadata> {
  const { slug } = await params;
  const result = await getDestination(slug);
  if (!result.ok) return { title: 'مقصد پیدا نشد | راه‌سفر' };
  const destination = result.data;
  return {
    title: `${destination.name} | مقصدها`,
    description: destination.description || `دیدن سفرهای منتشرشده به ${destination.name}.`,
    alternates: { canonical: `/destinations/${encodeURIComponent(destination.slug)}` },
    openGraph: {
      title: `${destination.name} | راه‌سفر`,
      description: destination.description || `سفرهای منتشرشده به ${destination.name}`,
      images: destination.images[0]?.imageUrl ? [destination.images[0].imageUrl] : undefined,
    },
  };
}

export default async function DestinationPage({
  params,
  searchParams,
}: {
  params: Promise<RouteParams>;
  searchParams: Promise<SearchParams>;
}) {
  const [{ slug }, queryParams] = await Promise.all([params, searchParams]);
  const pageValue = Number.parseInt(valueOf(queryParams.page), 10);
  const page =
    Number.isSafeInteger(pageValue) && pageValue > 0 ? Math.min(pageValue, 1_000_000) : 1;
  const search = valueOf(queryParams.search).trim();
  const [destinationResult, productsResult] = await Promise.all([
    getDestination(slug),
    getProductsAtDestination(slug, { page, pageSize: 12, search: search || undefined }),
  ]);
  if (!destinationResult.ok && destinationResult.status === 404) notFound();
  if (!destinationResult.ok) {
    return (
      <>
        <SiteHeader />
        <main className="page-main container">
          <ErrorState
            message={destinationResult.message}
            retryHref={`/destinations/${encodeURIComponent(slug)}`}
          />
        </main>
        <SiteFooter />
      </>
    );
  }

  const destination = destinationResult.data;
  const image = destination.images.find((item) => item.isPrimary) ?? destination.images[0];
  const parentHref = destination.parent
    ? `/destinations/${encodeURIComponent(destination.parent.slug)}`
    : '/products';

  return (
    <>
      <SiteHeader />
      <main className="page-main container destination-page">
        <div className="breadcrumb">
          <Link href="/">خانه</Link>
          <span aria-hidden="true">/</span>
          <Link href={parentHref}>{destination.parent?.name ?? 'مقصدها'}</Link>
          <span aria-hidden="true">/</span>
          <span>{destination.name}</span>
        </div>
        <header className="destination-hero">
          <div className="destination-hero-image">
            <RemoteImage src={image?.imageUrl} alt={image?.altText || destination.name} priority />
          </div>
          <div className="destination-hero-copy">
            <p className="eyebrow">
              <MapPin size={15} /> مقصد سفر
            </p>
            <h1>{destination.name}</h1>
            {destination.parent && <p className="destination-parent">{destination.parent.name}</p>}
            {destination.description && (
              <p className="destination-description">{destination.description}</p>
            )}
            {destination.province && (
              <span className="destination-meta">{destination.province}</span>
            )}
          </div>
        </header>

        <section className="section-block destination-products">
          <SectionHeading
            eyebrow="آنچه در این مقصد منتشر شده"
            title={`سفرهای ${destination.name}`}
            href={`/products?search=${encodeURIComponent(destination.name)}`}
            linkText="جست‌وجوی سفرها"
          />
          <form
            className="destination-search"
            action={`/destinations/${encodeURIComponent(destination.slug)}`}
            method="get"
            role="search"
          >
            <label htmlFor="destination-product-search">جست‌وجو میان سفرهای این مقصد</label>
            <input
              id="destination-product-search"
              type="search"
              name="search"
              defaultValue={search}
              placeholder="نام سفر"
            />
            <button className="button button-primary" type="submit">
              جست‌وجو
            </button>
          </form>
          {productsResult.ok ? (
            productsResult.data.data.length ? (
              <>
                <div className="product-grid">
                  {productsResult.data.data.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>
                {productsResult.data.pagination.pageCount > 1 && (
                  <nav className="destination-pagination" aria-label="صفحه‌های محصولات مقصد">
                    {page > 1 && (
                      <Link
                        className="button button-secondary"
                        href={`/destinations/${encodeURIComponent(destination.slug)}?${new URLSearchParams({ ...(search ? { search } : {}), page: String(page - 1) })}`}
                      >
                        قبلی
                      </Link>
                    )}
                    <span>
                      {formatPersianNumber(page)} از{' '}
                      {formatPersianNumber(productsResult.data.pagination.pageCount)}
                    </span>
                    {page < productsResult.data.pagination.pageCount && (
                      <Link
                        className="button button-secondary"
                        href={`/destinations/${encodeURIComponent(destination.slug)}?${new URLSearchParams({ ...(search ? { search } : {}), page: String(page + 1) })}`}
                      >
                        بعدی
                      </Link>
                    )}
                  </nav>
                )}
                <Link
                  className="button button-secondary destination-more"
                  href={`/products?destinationId=${encodeURIComponent(destination.id)}`}
                >
                  دیدن فهرست کامل در جست‌وجو <ArrowLeft size={16} />
                </Link>
              </>
            ) : (
              <EmptyState
                title="هنوز سفری برای این مقصد منتشر نشده"
                message="وقتی محصولی برای این مقصد در دسترس باشد، اینجا نمایش داده می‌شود."
              />
            )
          ) : (
            <ErrorState
              message={productsResult.message}
              retryHref={`/destinations/${encodeURIComponent(slug)}`}
            />
          )}
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
