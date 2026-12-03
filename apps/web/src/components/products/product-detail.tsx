import Link from 'next/link';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUpLeft,
  BedDouble,
  Clock3,
  Luggage,
  MapPin,
  Plane,
  Users,
} from 'lucide-react';
import type { Product, ProductType } from '@/types/catalog';
import { formatMoney } from '@/lib/format/money';
import { formatJalaliDateTime, formatPersianNumber } from '@/lib/format/date';
import { ProductGallery } from '@/components/products/product-gallery';
import { AddToCartButton } from '@/components/cart/add-to-cart-button';

const productTypeName: Record<ProductType, string> = {
  TRIP_PACKAGE: 'بستهٔ سفر',
  FLIGHT: 'پرواز',
  ACCOMMODATION: 'اقامت',
  ACTIVITY: 'تجربهٔ سفر',
};

function DetailList({
  title,
  items,
  excluded = false,
}: {
  title: string;
  items: string[];
  excluded?: boolean;
}) {
  if (!items.length) return null;
  return (
    <div className={`detail-list${excluded ? ' is-excluded' : ''}`}>
      <h3>{title}</h3>
      <ul>
        {items.map((item, index) => (
          <li key={`${item}-${index}`}>
            <span aria-hidden="true">{excluded ? '−' : '＋'}</span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function ProductTypeDetails({ product }: { product: Product }) {
  if (product.type === 'TRIP_PACKAGE' && product.tripPackage) {
    const trip = product.tripPackage;
    return (
      <section className="detail-section" aria-labelledby="itinerary-title">
        <div className="detail-section-heading">
          <span className="eyebrow">برنامهٔ سفر</span>
          <h2 id="itinerary-title">روزهای پیش‌رو</h2>
        </div>
        {trip.itinerary.length ? (
          <div className="itinerary-list">
            {trip.itinerary.map((day) => (
              <article className="itinerary-day" key={day.dayNumber}>
                <div className="itinerary-day-number">
                  <small>روز</small>
                  <strong>{formatPersianNumber(day.dayNumber)}</strong>
                </div>
                <div className="itinerary-day-content">
                  <h3>{day.title}</h3>
                  {day.description && <p>{day.description}</p>}
                  {day.components.length > 0 && (
                    <ul className="component-list">
                      {day.components.map((component) => (
                        <li key={component.id}>
                          <span>{component.title}</span>
                          {component.isIncluded ? (
                            <small>در بسته</small>
                          ) : component.separatePriceAmount && component.currencyCode ? (
                            <small>
                              {formatMoney(component.separatePriceAmount, component.currencyCode)}
                            </small>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="detail-empty">برنامهٔ روزانه‌ای برای این بسته ثبت نشده است.</p>
        )}
        {trip.unassignedComponents.length > 0 && (
          <div className="unassigned-components">
            <h3>بخش‌های دیگر بسته</h3>
            <ul className="component-list">
              {trip.unassignedComponents.map((component) => (
                <li key={component.id}>
                  <span>{component.title}</span>
                  {component.isIncluded ? (
                    <small>در بسته</small>
                  ) : component.separatePriceAmount && component.currencyCode ? (
                    <small>
                      {formatMoney(component.separatePriceAmount, component.currencyCode)}
                    </small>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="service-columns">
          <DetailList title="شامل سفر" items={trip.includedServices} />
          <DetailList title="شامل نمی‌شود" items={trip.excludedServices} excluded />
        </div>
      </section>
    );
  }

  if (product.type === 'FLIGHT' && product.flight) {
    const flight = product.flight;
    return (
      <section className="detail-section" aria-labelledby="flight-title">
        <div className="detail-section-heading">
          <span className="eyebrow">اطلاعات پرواز</span>
          <h2 id="flight-title">جزئیات مسیر</h2>
        </div>
        <div className="flight-route">
          <div className="flight-endpoint">
            <small>مبدأ</small>
            <bdi dir="ltr">{flight.originCode}</bdi>
            {flight.departureAt && <span>{formatJalaliDateTime(flight.departureAt)}</span>}
          </div>
          <div className="flight-route-line">
            <Plane size={20} aria-hidden="true" />
            <i />
          </div>
          <div className="flight-endpoint">
            <small>مقصد</small>
            <bdi dir="ltr">{flight.destinationCode}</bdi>
            {flight.arrivalAt && <span>{formatJalaliDateTime(flight.arrivalAt)}</span>}
          </div>
        </div>
        <div className="detail-facts">
          <div>
            <Plane size={17} />
            <span>شرکت هواپیمایی</span>
            <strong>{flight.airline}</strong>
          </div>
          {flight.flightNumber && (
            <div>
              <span className="fact-symbol">#</span>
              <span>شمارهٔ پرواز</span>
              <strong>
                <bdi dir="ltr">{flight.flightNumber}</bdi>
              </strong>
            </div>
          )}
          {flight.durationMinutes && (
            <div>
              <Clock3 size={17} />
              <span>مدت پرواز</span>
              <strong>
                {formatPersianNumber(Math.floor(flight.durationMinutes / 60))} ساعت
                {flight.durationMinutes % 60
                  ? ` و ${formatPersianNumber(flight.durationMinutes % 60)} دقیقه`
                  : ''}
              </strong>
            </div>
          )}
          {flight.cabinClass && (
            <div>
              <Luggage size={17} />
              <span>کلاس پرواز</span>
              <strong>{flight.cabinClass}</strong>
            </div>
          )}
        </div>
        {flight.baggageInformation && (
          <p className="detail-note">
            <Luggage size={17} />
            {flight.baggageInformation}
          </p>
        )}
      </section>
    );
  }

  if (product.type === 'ACCOMMODATION' && product.accommodation) {
    const stay = product.accommodation;
    return (
      <section className="detail-section" aria-labelledby="stay-title">
        <div className="detail-section-heading">
          <span className="eyebrow">جزئیات اقامت</span>
          <h2 id="stay-title">{stay.propertyName}</h2>
        </div>
        <div className="detail-facts">
          {stay.lodgingType && (
            <div>
              <BedDouble size={17} />
              <span>نوع اقامت</span>
              <strong>{stay.lodgingType}</strong>
            </div>
          )}
          {stay.guestCapacity && (
            <div>
              <Users size={17} />
              <span>ظرفیت مهمان</span>
              <strong>{formatPersianNumber(stay.guestCapacity)} نفر</strong>
            </div>
          )}
          {stay.checkInTime && (
            <div>
              <Clock3 size={17} />
              <span>ورود</span>
              <strong>
                <bdi dir="ltr">{stay.checkInTime}</bdi>
              </strong>
            </div>
          )}
          {stay.checkOutTime && (
            <div>
              <Clock3 size={17} />
              <span>خروج</span>
              <strong>
                <bdi dir="ltr">{stay.checkOutTime}</bdi>
              </strong>
            </div>
          )}
        </div>
        {stay.amenities.length > 0 && (
          <div className="amenity-list">
            <h3>امکانات ثبت‌شده</h3>
            <ul>
              {stay.amenities.map((amenity) => (
                <li key={amenity}>{amenity}</li>
              ))}
            </ul>
          </div>
        )}
        {stay.starRating && (
          <p className="detail-note">ردهٔ ثبت‌شده: {formatPersianNumber(stay.starRating)} ستاره</p>
        )}
      </section>
    );
  }

  if (product.type === 'ACTIVITY' && product.activity) {
    const activity = product.activity;
    return (
      <section className="detail-section" aria-labelledby="activity-title">
        <div className="detail-section-heading">
          <span className="eyebrow">جزئیات تجربه</span>
          <h2 id="activity-title">{activity.activityType}</h2>
        </div>
        {activity.durationMinutes && (
          <p className="detail-note">
            <Clock3 size={17} />
            مدت تجربه: {formatPersianNumber(activity.durationMinutes)} دقیقه
          </p>
        )}
        {activity.meetingLocation && (
          <p className="detail-note">
            <MapPin size={17} />
            محل قرار: {activity.meetingLocation}
          </p>
        )}
        <div className="service-columns">
          <DetailList title="شامل تجربه" items={activity.includedServices} />
          <DetailList title="شامل نمی‌شود" items={activity.excludedServices} excluded />
        </div>
      </section>
    );
  }

  return (
    <section className="detail-section">
      <p className="detail-empty">اطلاعات تکمیلی این محصول ثبت نشده است.</p>
    </section>
  );
}

export function ProductDetail({ product }: { product: Product }) {
  const primaryImage = product.images.find((image) => image.isPrimary) ?? product.images[0];
  const duration = product.tripPackage?.durationDays;

  return (
    <>
      <div className="breadcrumb">
        <Link href="/">خانه</Link>
        <span aria-hidden="true">/</span>
        <Link href={`/products?type=${product.type}`}>{productTypeName[product.type]}</Link>
        <span aria-hidden="true">/</span>
        <span>{product.title}</span>
      </div>
      <article className="product-detail">
        <div className="product-detail-top">
          <ProductGallery images={product.images} title={product.title} />
          <div className="product-detail-summary">
            <span className="product-type-label">{productTypeName[product.type]}</span>
            <h1>{product.title}</h1>
            {product.destinations.length > 0 && (
              <div className="detail-destination-list" aria-label="مقصدهای این سفر">
                {product.destinations.map((destination) => (
                  <Link
                    className="detail-destination-link"
                    key={destination.id}
                    href={`/destinations/${encodeURIComponent(destination.slug)}`}
                  >
                    <MapPin size={16} />
                    {destination.name}
                    {destination.province ? `، ${destination.province}` : ''}
                  </Link>
                ))}
              </div>
            )}
            {duration && (
              <p className="detail-duration">
                <Clock3 size={16} />
                {formatPersianNumber(duration)} روز
              </p>
            )}
            {product.description && (
              <p className="product-detail-description">{product.description}</p>
            )}
            <div className="detail-price-box">
              <span>قیمت ثبت‌شده</span>
              <strong>
                <bdi dir="auto">{formatMoney(product.priceAmount, product.currencyCode)}</bdi>
              </strong>
              <small>قیمت مطابق اطلاعات منتشرشدهٔ محصول است.</small>
            </div>
            <AddToCartButton product={product} />
            <Link className="button button-primary detail-back-link" href="/products">
              بازگشت به فهرست سفرها <ArrowLeft size={17} />
            </Link>
          </div>
        </div>
        <ProductTypeDetails product={product} />
        {primaryImage?.caption && (
          <p className="detail-gallery-caption">
            <ArrowDown size={15} />
            {primaryImage.caption}
          </p>
        )}
        <div className="detail-end-link">
          <Link className="text-link" href="/products">
            <ArrowUpLeft size={17} /> دیدن گزینه‌های دیگر
          </Link>
        </div>
      </article>
    </>
  );
}
