import Link from 'next/link';
import { ArrowUpLeft, MapPin } from 'lucide-react';
import type { Product, ProductType } from '@/types/catalog';
import { formatMoney } from '@/lib/format/money';
import { formatPersianNumber } from '@/lib/format/date';
import { RemoteImage } from '@/components/ui/remote-image';
import { AddToCartButton } from '@/components/cart/add-to-cart-button';

const typeNames: Record<ProductType, string> = {
  TRIP_PACKAGE: 'بستهٔ سفر',
  FLIGHT: 'پرواز',
  ACCOMMODATION: 'اقامت',
  ACTIVITY: 'تجربه',
};

export function ProductCard({ product }: { product: Product }) {
  const primaryImage = product.images.find((image) => image.isPrimary) ?? product.images[0];
  const duration = product.tripPackage?.durationDays;
  const destinationNames = product.destinations.map((destination) => destination.name).join('، ');

  return (
    <article className="product-card">
      <Link
        className="product-image-link"
        href={`/products/${encodeURIComponent(product.slug)}`}
        aria-label={`دیدن ${product.title}`}
      >
        <RemoteImage src={primaryImage?.imageUrl} alt={primaryImage?.altText || product.title} />
        <span className="product-type-badge">{typeNames[product.type]}</span>
      </Link>
      <div className="product-card-body">
        {destinationNames && (
          <p className="product-destination">
            <MapPin size={14} aria-hidden="true" />
            {destinationNames}
          </p>
        )}
        <h3>
          <Link href={`/products/${encodeURIComponent(product.slug)}`}>{product.title}</Link>
        </h3>
        {duration && <p className="product-duration">{formatPersianNumber(duration)} روز سفر</p>}
        <div className="product-card-bottom">
          <p className="product-price">
            <small>قیمت</small>
            <bdi dir="auto">{formatMoney(product.priceAmount, product.currencyCode)}</bdi>
          </p>
          <Link
            className="card-arrow"
            href={`/products/${encodeURIComponent(product.slug)}`}
            aria-label={`جزئیات ${product.title}`}
          >
            <ArrowUpLeft size={19} />
          </Link>
        </div>
        <AddToCartButton product={product} compact />
      </div>
    </article>
  );
}
