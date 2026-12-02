import Link from 'next/link';
import { ArrowDownLeft, ArrowLeft, ArrowUpLeft, MapPin, Search } from 'lucide-react';
import { SiteHeader } from '@/components/layout/site-header';
import { SiteFooter } from '@/components/layout/site-footer';
import { DestinationCard } from '@/components/destinations/destination-card';
import { ProductCard } from '@/components/products/product-card';
import { EmptyState, ErrorState, InlineApiNote } from '@/components/ui/feedback';
import { SectionHeading } from '@/components/ui/section-heading';
import { getDestinations, getProducts } from '@/lib/api/client';

export const dynamic = 'force-dynamic';

const categories = [
  {
    title: 'بسته‌های سفر',
    subtitle: 'چند روز، چند تجربه',
    type: 'TRIP_PACKAGE',
    number: '۰۱',
    shape: 'category-packages',
  },
  {
    title: 'پروازها',
    subtitle: 'مسیر بعدی را پیدا کن',
    type: 'FLIGHT',
    number: '۰۲',
    shape: 'category-flights',
  },
  {
    title: 'اقامت',
    subtitle: 'جایی برای مکث',
    type: 'ACCOMMODATION',
    number: '۰۳',
    shape: 'category-stays',
  },
  {
    title: 'تجربه‌ها',
    subtitle: 'شهر را از نزدیک ببین',
    type: 'ACTIVITY',
    number: '۰۴',
    shape: 'category-activities',
  },
];

function HeroLandscape() {
  return (
    <div className="hero-art" aria-hidden="true">
      <div className="hero-art-sun" />
      <div className="hero-art-orbit orbit-one" />
      <div className="hero-art-orbit orbit-two" />
      <svg className="hero-landscape" viewBox="0 0 760 540" preserveAspectRatio="xMidYMid slice">
        <path
          d="M0 335 116 209l73 67 113-153 94 123 82-90 111 128 70-61 101 92v225H0z"
          fill="#b7c8ae"
        />
        <path
          d="m246 242 56-119 62 103-45-24-25 21-24-8-16 27zm234 4 80-91 74 105-47-24-28 18-34-22-21 22z"
          fill="#f2eee0"
        />
        <path
          d="m0 367 130-99 94 63 128-87 101 82 110-71 93 66 64-35 40 27v227H0z"
          fill="#718d75"
        />
        <path
          d="M0 440c121-92 228-87 325-37 93 48 152 33 230-18 77-50 139-52 205-32v197H0z"
          fill="#28594d"
        />
        <path
          d="M760 540H470c72-50 112-105 125-178 9-51 49-93 104-125-30 52-28 99 1 153 28 54 45 100 60 150z"
          fill="#d68b62"
        />
        <path d="M760 540H573c40-47 46-93 32-142 35 42 79 82 155 108z" fill="#e6b684" />
        <path d="M0 467c89-40 174-38 242 1 50 28 82 67 111 72H0z" fill="#214a42" />
      </svg>
      <div className="hero-art-stamp">
        <span>ایران</span>
        <MapPin size={15} />
      </div>
      <span className="hero-art-coordinate">نقشهٔ سفرهای پیش‌رو</span>
    </div>
  );
}

export default async function HomePage() {
  const [featuredDestinationsResult, productsResult] = await Promise.all([
    getDestinations({ page: 1, pageSize: 8 }, true),
    getProducts({ page: 1, pageSize: 8 }, true),
  ]);
  const destinationsResult =
    featuredDestinationsResult.ok && featuredDestinationsResult.data.data.length
      ? featuredDestinationsResult
      : await getDestinations({ page: 1, pageSize: 8 });

  return (
    <>
      <SiteHeader />
      <main>
        <section className="home-hero container" aria-labelledby="hero-title">
          <div className="hero-copy">
            <p className="eyebrow">
              <span className="eyebrow-mark" /> مقصد بعدی‌ات را پیدا کن
            </p>
            <h1 id="hero-title">
              سفر، از یک
              <br />
              <em>جای تازه</em> شروع می‌شود.
            </h1>
            <p className="hero-description">
              مقصدها و سفرهای موجود را ببین، مقایسه کن و راه خودت را پیدا کن.
            </p>
            <form className="hero-search" action="/products" method="get" role="search">
              <label className="search-query">
                <span>دنبال چه سفری هستی؟</span>
                <input name="search" type="search" placeholder="نام مقصد یا سفر" />
              </label>
              <label className="search-destination">
                <span>نوع سفر</span>
                <select name="type" defaultValue="">
                  <option value="">همهٔ سفرها</option>
                  <option value="TRIP_PACKAGE">بستهٔ سفر</option>
                  <option value="FLIGHT">پرواز</option>
                  <option value="ACCOMMODATION">اقامت</option>
                  <option value="ACTIVITY">تجربه</option>
                </select>
              </label>
              <button type="submit" aria-label="جست‌وجوی سفر">
                <Search size={20} />
                <span>جست‌وجو</span>
              </button>
            </form>
            <div className="hero-footnote">
              <span aria-hidden="true">↙</span> فقط گزینه‌های منتشرشده در فهرست سفرها نمایش داده
              می‌شوند.
            </div>
          </div>
          <HeroLandscape />
          <div className="hero-side-note" aria-hidden="true">
            <span>راه‌سفر</span>
            <i />
          </div>
        </section>

        <section className="category-strip container" aria-label="دسته‌بندی سفرها">
          {categories.map((category) => (
            <Link
              key={category.type}
              className="category-item"
              href={`/products?type=${category.type}`}
            >
              <span className={`category-shape ${category.shape}`} aria-hidden="true">
                <i />
                <b />
              </span>
              <span className="category-number">{category.number}</span>
              <span className="category-copy">
                <strong>{category.title}</strong>
                <small>{category.subtitle}</small>
              </span>
              <ArrowUpLeft className="category-arrow" size={17} aria-hidden="true" />
            </Link>
          ))}
        </section>

        <section className="section-block destination-section">
          <div className="container">
            <SectionHeading
              eyebrow="جغرافیای سفر"
              title="مقصدهایی برای کشف"
              href="/products"
              linkText="همهٔ سفرها"
            />
            {destinationsResult.ok ? (
              destinationsResult.data.data.length ? (
                <div className="destination-grid">
                  {destinationsResult.data.data.map((destination) => (
                    <DestinationCard key={destination.id} destination={destination} />
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="مقصدی برای نمایش نیست"
                  message="هنوز مقصد شاخصی برای نمایش در این بخش منتشر نشده است."
                />
              )
            ) : (
              <ErrorState message={destinationsResult.message} />
            )}
          </div>
        </section>

        <section className="section-block product-section">
          <div className="container">
            <SectionHeading
              eyebrow="انتخاب‌های منتشرشده"
              title="سفرهای آمادهٔ دیدن"
              href="/products"
            />
            {productsResult.ok ? (
              productsResult.data.data.length ? (
                <div className="product-grid">
                  {productsResult.data.data.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="هنوز سفری منتشر نشده"
                  message="وقتی گزینه‌ای برای نمایش آماده باشد، همین‌جا می‌بینید."
                />
              )
            ) : (
              <ErrorState message={productsResult.message} />
            )}
          </div>
        </section>

        <section className="discovery-band container">
          <div className="discovery-mark" aria-hidden="true">
            <ArrowDownLeft size={24} />
          </div>
          <div>
            <p className="eyebrow">هر مسیر، یک انتخاب</p>
            <h2>از بین سفرهای موجود، راه خودت را پیدا کن.</h2>
          </div>
          <Link className="button button-light" href="/products">
            رفتن به فهرست سفرها <ArrowLeft size={17} />
          </Link>
          <span className="discovery-contour contour-a" aria-hidden="true" />
          <span className="discovery-contour contour-b" aria-hidden="true" />
        </section>
        <div className="container home-api-note">
          {(!destinationsResult.ok || !productsResult.ok) && (
            <InlineApiNote message="بخشی از اطلاعات در حال حاضر در دسترس نیست." />
          )}
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
