import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { SiteHeader } from '@/components/layout/site-header';
import { SiteFooter } from '@/components/layout/site-footer';
import { ErrorState } from '@/components/ui/feedback';
import { ProductDetail } from '@/components/products/product-detail';
import { getProduct } from '@/lib/api/client';

type RouteParams = { slug: string };

export async function generateMetadata({
  params,
}: {
  params: Promise<RouteParams>;
}): Promise<Metadata> {
  const { slug } = await params;
  const result = await getProduct(slug);
  if (!result.ok) return { title: 'سفر پیدا نشد | راه‌سفر' };
  const product = result.data;
  const image = product.images.find((item) => item.isPrimary) ?? product.images[0];
  return {
    title: product.title,
    description:
      product.description ||
      `${product.title}، ${product.destinations[0]?.name ? `در ${product.destinations[0].name}` : 'در راه‌سفر'}.`,
    alternates: { canonical: `/products/${encodeURIComponent(product.slug)}` },
    openGraph: {
      title: `${product.title} | راه‌سفر`,
      description: product.description || `جزئیات ${product.title}`,
      images: image?.imageUrl ? [image.imageUrl] : undefined,
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<RouteParams> }) {
  const { slug } = await params;
  const result = await getProduct(slug);
  if (!result.ok && result.status === 404) notFound();

  return (
    <>
      <SiteHeader />
      <main className="page-main container">
        {result.ok ? (
          <ProductDetail product={result.data} />
        ) : (
          <ErrorState
            message={result.message}
            retryHref={`/products/${encodeURIComponent(slug)}`}
          />
        )}
      </main>
      <SiteFooter />
    </>
  );
}
