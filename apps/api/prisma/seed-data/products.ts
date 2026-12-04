import {
  PackageComponentType,
  ProductType,
  type PrismaClient,
} from '../../src/generated/prisma/client.js';
import type { DemoImageSource } from './images.js';

const demoMarker = '[دادهٔ نمایشی]';

interface ItinerarySeed {
  title: string;
  description: string;
}

interface PackageSeed {
  durationDays: number;
  includedServices: string[];
  excludedServices: string[];
  itinerary: ItinerarySeed[];
  optionalExperience: string;
}

interface BaseProductSeed {
  slug: string;
  title: string;
  description: string;
  price: bigint;
  supplierCost: bigint;
  providerKey: 'airline' | 'hotel' | 'tour' | 'activity';
  destinationKeys: string[];
  featured: boolean;
}

interface PackageProductSeed extends BaseProductSeed {
  type: 'TRIP_PACKAGE';
  providerKey: 'tour';
  package: PackageSeed;
}

interface FlightProductSeed extends BaseProductSeed {
  type: 'FLIGHT';
  providerKey: 'airline';
  flight: {
    airline: string;
    flightNumber: string;
    originCode: string;
    destinationCode: string;
    departureAt: string;
    arrivalAt: string;
    durationMinutes: number;
    cabinClass: string;
    baggageInformation: string;
  };
}

interface AccommodationProductSeed extends BaseProductSeed {
  type: 'ACCOMMODATION';
  providerKey: 'hotel';
  accommodation: {
    propertyName: string;
    lodgingType: string;
    starRating: number;
    guestCapacity: number;
    checkInTime: string;
    checkOutTime: string;
    amenities: string[];
  };
}

interface ActivityProductSeed extends BaseProductSeed {
  type: 'ACTIVITY';
  providerKey: 'tour' | 'activity';
  activity: {
    activityType: string;
    durationMinutes: number;
    meetingLocation: string;
    includedServices: string[];
    excludedServices: string[];
  };
}

interface PackageComponentSeedRow {
  componentType: PackageComponentType;
  title: string;
  description?: string;
  providerKey: 'airline' | 'hotel' | 'tour' | 'activity';
  isIncluded: boolean;
  supplierCostAmount: bigint;
  sellingAmount: bigint;
  itineraryDayId: string;
}

type DemoProductSeed =
  PackageProductSeed | FlightProductSeed | AccommodationProductSeed | ActivityProductSeed;

const itinerary = (title: string, description: string): ItinerarySeed => ({ title, description });

export const demoProducts: DemoProductSeed[] = [
  {
    type: 'TRIP_PACKAGE',
    slug: 'demo-package-tehran-kish',
    title: 'سه روز آفتاب و ساحل کیش',
    description:
      'پیشنهاد نمایشی سفر تهران به کیش برای سه روز و دو شب. قیمت پایهٔ نمونه ۵۲٬۰۰۰٬۰۰۰ تومان است و قیمت فروش نمونه با تخفیف ۱۰٪، ۴۶٬۸۰۰٬۰۰۰ تومان ثبت شده است. این قیمت و برنامه صرفاً برای آزمون فنی‌اند؛ پیش از خرید باید خدمات و ظرفیت تأیید شوند.',
    price: 46_800_000n,
    supplierCost: 37_000_000n,
    providerKey: 'tour',
    destinationKeys: ['tehran', 'kish'],
    featured: true,
    package: {
      durationDays: 3,
      includedServices: ['دو شب اقامت نمایشی', 'ترانسفرهای برنامه', 'صبحانهٔ روزانه'],
      excludedServices: ['بلیط پرواز', 'ورزش‌های آبی اختیاری'],
      itinerary: [
        itinerary('ورود به کیش', 'پرواز نمونه از تهران، ترانسفر و استقرار در اقامتگاه.'),
        itinerary(
          'ساحل و گشت جزیره',
          'گشت ساحلی، بازدید از اسکله و زمان آزاد برای تجربه‌های اختیاری.',
        ),
        itinerary('پایان سفر', 'تحویل اتاق، ترانسفر فرودگاهی و بازگشت نمایشی به تهران.'),
      ],
      optionalExperience: 'تجربهٔ ورزش‌های آبی کنار ساحل',
    },
  },
  {
    type: 'TRIP_PACKAGE',
    slug: 'demo-package-shiraz-istanbul-izmir',
    title: 'هفت روز میان استانبول و ازمیر',
    description:
      'برنامهٔ نمایشی هفت‌روزه از شیراز به استانبول و ازمیر، با شش شب اقامت، گردش شهری و جابه‌جایی بین مقصدها. پروازها، زمان‌بندی و ظرفیت واقعی نیستند و باید جداگانه تأیید شوند.',
    price: 128_000_000n,
    supplierCost: 96_000_000n,
    providerKey: 'tour',
    destinationKeys: ['shiraz', 'istanbul', 'izmir'],
    featured: true,
    package: {
      durationDays: 7,
      includedServices: ['شش شب اقامت نمایشی', 'ترانسفرهای برنامه', 'صبحانه'],
      excludedServices: ['هزینهٔ ویزا و مدارک سفر', 'ورودی بعضی جاذبه‌ها'],
      itinerary: [
        itinerary('حرکت از شیراز', 'پرواز نمایشی و ورود به استانبول.'),
        itinerary('شهر قدیم استانبول', 'گشت نمونه در محله‌های تاریخی و بازار سرپوشیده.'),
        itinerary('تنگهٔ بسفر', 'بازدید از ساحل و کشتی‌گردی نمایشی در تنگه.'),
        itinerary('حرکت به ازمیر', 'جابه‌جایی بین‌شهری و آشنایی با مرکز ازمیر.'),
        itinerary('ازمیر و ساحل', 'گشت ساحلی و بازدید از میدان‌ها و بازار محلی.'),
        itinerary('روز آزاد', 'زمان آزاد برای تجربه‌های اختیاری و خرید.'),
        itinerary('بازگشت', 'ترانسفر فرودگاهی و پایان برنامهٔ نمایشی.'),
      ],
      optionalExperience: 'تور اختیاری راهنمای محلی در ازمیر',
    },
  },
  {
    type: 'TRIP_PACKAGE',
    slug: 'demo-package-tehran-pattaya',
    title: 'هشت روز در ساحل پاتایا',
    description:
      'بستهٔ نمایشی هشت‌روزه از تهران به پاتایا با هفت شب اقامت، گشت ساحلی و گردش شهری. هیچ پرواز، اتاق یا ظرفیت واقعی در این داده تضمین نشده است.',
    price: 176_000_000n,
    supplierCost: 132_000_000n,
    providerKey: 'tour',
    destinationKeys: ['tehran', 'bangkok', 'pattaya'],
    featured: true,
    package: {
      durationDays: 8,
      includedServices: ['هفت شب اقامت نمایشی', 'ترانسفرهای برنامه', 'صبحانه'],
      excludedServices: ['ورودی جاذبه‌ها', 'برنامهٔ دریایی اختیاری'],
      itinerary: [
        itinerary('حرکت از تهران', 'پرواز نمونه به بانکوک و ترانسفر زمینی به پاتایا.'),
        itinerary('آشنایی با پاتایا', 'گشت معرفی شهر و ساحل اصلی.'),
        itinerary('ساحل و بازار', 'زمان آزاد در ساحل و بازارهای محلی.'),
        itinerary('جزیره‌های اطراف', 'برنامهٔ دریایی اختیاری؛ نیازمند تأیید عملیاتی.'),
        itinerary('فرهنگ و شهر', 'بازدید نمایشی از بناها و محله‌های شهری.'),
        itinerary('روز آزاد', 'زمان آزاد برای استراحت و فعالیت‌های انتخابی.'),
        itinerary('بازگشت به بانکوک', 'انتقال زمینی و اقامت شب آخر در بانکوک.'),
        itinerary('پایان سفر', 'ترانسفر فرودگاهی و بازگشت نمایشی به تهران.'),
      ],
      optionalExperience: 'گشت دریایی اختیاری به جزیره‌های اطراف پاتایا',
    },
  },
  {
    type: 'TRIP_PACKAGE',
    slug: 'demo-package-tehran-cappadocia',
    title: 'پنج روز در چشم‌انداز کاپادوکیه',
    description:
      'برنامهٔ نمایشی پنج‌روزه از تهران به کاپادوکیه با چهار شب اقامت، مسیرهای دیدنی و تجربهٔ طلوع. پرواز و بالن‌سواری این فهرست واقعی یا رزروشده نیست.',
    price: 112_000_000n,
    supplierCost: 83_000_000n,
    providerKey: 'tour',
    destinationKeys: ['tehran', 'cappadocia'],
    featured: true,
    package: {
      durationDays: 5,
      includedServices: ['چهار شب اقامت نمایشی', 'ترانسفرهای داخل برنامه', 'صبحانه'],
      excludedServices: ['پرواز بالن اختیاری', 'ورودی برخی موزه‌ها'],
      itinerary: [
        itinerary('ورود به منطقه', 'ترانسفر نمونه از فرودگاه و استقرار در اقامتگاه.'),
        itinerary('دره‌های کاپادوکیه', 'گشت راهنمایی‌شده در مسیرهای سنگی و روستاهای منطقه.'),
        itinerary('طلوع و شهر زیرزمینی', 'مشاهدهٔ طلوع و بازدید از یک محوطهٔ تاریخی.'),
        itinerary('کارگاه و بازار', 'آشنایی نمایشی با صنایع‌دستی و بازار محلی.'),
        itinerary('بازگشت', 'ترانسفر فرودگاهی و پایان سفر.'),
      ],
      optionalExperience: 'پرواز بالن در صورت تأیید جداگانهٔ اپراتور',
    },
  },
  {
    type: 'TRIP_PACKAGE',
    slug: 'demo-package-shiraz-qeshm',
    title: 'چهار روز در جزیرهٔ قشم',
    description:
      'سفر نمایشی چهارروزه از شیراز به قشم با سه شب اقامت، گشت جنگل حرا و دیدار از ساحل‌های جزیره. اجرای تور قایق و ظرفیت آن نیازمند تأیید است.',
    price: 58_000_000n,
    supplierCost: 42_000_000n,
    providerKey: 'tour',
    destinationKeys: ['shiraz', 'qeshm'],
    featured: false,
    package: {
      durationDays: 4,
      includedServices: ['سه شب اقامت نمایشی', 'ترانسفرهای برنامه', 'صبحانه'],
      excludedServices: ['قایق‌سواری اختیاری', 'وعده‌های خارج از برنامه'],
      itinerary: [
        itinerary('ورود به قشم', 'ترانسفر نمونه به محل اقامت و آشنایی با شهر.'),
        itinerary('جنگل حرا', 'گشت ساحلی و مشاهدهٔ جنگل‌های مانگرو از مسیرهای مجاز.'),
        itinerary('ساحل و روستاها', 'بازدید نمایشی از روستاها و چشم‌اندازهای جزیره.'),
        itinerary('پایان سفر', 'تحویل اتاق، ترانسفر و بازگشت به شیراز.'),
      ],
      optionalExperience: 'قایق‌سواری در جنگل حرا با تأیید اپراتور',
    },
  },
  {
    type: 'TRIP_PACKAGE',
    slug: 'demo-package-tehran-yazd',
    title: 'سه روز در بافت تاریخی یزد',
    description:
      'برنامهٔ نمایشی سه‌روزه از تهران به یزد با دو شب اقامت، دیدار از بافت خشتی و باغ‌های تاریخی. جزئیات رفت‌وآمد و ورودی‌ها برای فروش واقعی باید تأیید شوند.',
    price: 42_000_000n,
    supplierCost: 30_000_000n,
    providerKey: 'tour',
    destinationKeys: ['tehran', 'yazd'],
    featured: false,
    package: {
      durationDays: 3,
      includedServices: ['دو شب اقامت نمایشی', 'ترانسفرهای برنامه', 'صبحانه'],
      excludedServices: ['بلیط بین‌شهری', 'ورودی جاذبه‌ها'],
      itinerary: [
        itinerary('ورود به یزد', 'ترانسفر نمونه و پیاده‌روی کوتاه در محلهٔ فهادان.'),
        itinerary('معماری و باغ', 'دیدار از بادگیرها، آب‌انبارها و باغ دولت‌آباد.'),
        itinerary('پایان برنامه', 'زمان آزاد، تحویل اقامتگاه و بازگشت به تهران.'),
      ],
      optionalExperience: 'گشت اختیاری کویر با وسیلهٔ نقلیهٔ مجاز',
    },
  },
  {
    type: 'TRIP_PACKAGE',
    slug: 'demo-package-tehran-istanbul',
    title: 'شش روز در استانبول',
    description:
      'برنامهٔ نمایشی شش‌روزه از تهران به استانبول با پنج شب اقامت، گردش در شهر قدیم و بازدید از دو سوی بسفر. پرواز و اقامت واقعی در این رکورد عرضه نمی‌شود.',
    price: 98_000_000n,
    supplierCost: 72_000_000n,
    providerKey: 'tour',
    destinationKeys: ['tehran', 'istanbul'],
    featured: true,
    package: {
      durationDays: 6,
      includedServices: ['پنج شب اقامت نمایشی', 'ترانسفرهای برنامه', 'صبحانه'],
      excludedServices: ['بلیط پرواز', 'کشتی‌گردی اختیاری'],
      itinerary: [
        itinerary('ورود به استانبول', 'ترانسفر نمونه و استقرار در محل اقامت.'),
        itinerary('شهر تاریخی', 'گشت نمایشی در میدان‌های تاریخی و بازارها.'),
        itinerary('دو سوی بسفر', 'بازدید از محله‌های اروپایی و آسیایی.'),
        itinerary('موزه و بازار', 'زمان برنامه‌ریزی‌شده برای موزه و بازار محلی.'),
        itinerary('روز آزاد', 'زمان آزاد برای انتخاب برنامه‌های اختیاری.'),
        itinerary('بازگشت', 'ترانسفر فرودگاهی و پایان برنامهٔ نمایشی.'),
      ],
      optionalExperience: 'کشتی‌گردی اختیاری در بسفر',
    },
  },
  {
    type: 'TRIP_PACKAGE',
    slug: 'demo-package-isfahan-georgia',
    title: 'هفت روز از اصفهان تا تفلیس و باتومی',
    description:
      'بستهٔ نمایشی هفت‌روزه برای اصفهان، تفلیس و باتومی با شش شب اقامت، گشت شهری و جابه‌جایی زمینی. مسیر، پرواز و ظرفیت واقعی نیست و باید بررسی شود.',
    price: 134_000_000n,
    supplierCost: 99_000_000n,
    providerKey: 'tour',
    destinationKeys: ['isfahan', 'tbilisi', 'batumi'],
    featured: false,
    package: {
      durationDays: 7,
      includedServices: ['شش شب اقامت نمایشی', 'ترانسفرهای برنامه', 'صبحانه'],
      excludedServices: ['مدارک سفر', 'ورودی جاذبه‌ها و برنامهٔ دریایی'],
      itinerary: [
        itinerary('حرکت از اصفهان', 'مسیر نمونه به تفلیس و استقرار در اقامتگاه.'),
        itinerary('تفلیس قدیم', 'گشت نمایشی در بافت تاریخی و میدان‌های شهر.'),
        itinerary('موزه و محله‌ها', 'بازدید برنامه‌ریزی‌شده از محله‌های مرکزی تفلیس.'),
        itinerary('حرکت به باتومی', 'جابه‌جایی زمینی نمایشی میان دو شهر.'),
        itinerary('باتومی و ساحل', 'گشت در بلوار ساحلی و مرکز شهر.'),
        itinerary('روز آزاد', 'زمان آزاد برای تجربه‌های اختیاری و استراحت.'),
        itinerary('پایان سفر', 'ترانسفر نمونه و بازگشت به اصفهان.'),
      ],
      optionalExperience: 'گشت اختیاری ساحلی در باتومی',
    },
  },
  {
    type: 'FLIGHT',
    slug: 'demo-flight-tehran-istanbul',
    title: 'پرواز نمایشی تهران به استانبول',
    description:
      'نمونهٔ بلیط یک‌طرفهٔ تهران به استانبول برای آزمون فیلترها و جزئیات پرواز. ساعت، شماره و مسیر صرفاً دادهٔ نمایشی‌اند و هیچ موجودی واقعی یا پرواز تأییدشده‌ای وجود ندارد.',
    price: 28_000_000n,
    supplierCost: 22_000_000n,
    providerKey: 'airline',
    destinationKeys: ['istanbul'],
    featured: true,
    flight: {
      airline: 'هواپیمایی خیالی آسمان‌نما',
      flightNumber: 'DM-101',
      originCode: 'IKA',
      destinationCode: 'IST',
      departureAt: '2027-03-10T05:30:00+03:30',
      arrivalAt: '2027-03-10T08:20:00+03:00',
      durationMinutes: 200,
      cabinClass: 'اکونومی',
      baggageInformation: 'بار مجاز در دادهٔ نمایشی درج شده؛ پیش از خرید باید تأیید شود.',
    },
  },
  {
    type: 'FLIGHT',
    slug: 'demo-flight-tehran-antalya',
    title: 'پرواز نمایشی تهران به آنتالیا',
    description:
      'نمونهٔ بلیط یک‌طرفه از تهران به آنتالیا. اطلاعات مسیر و زمان‌بندی برای توسعه ساخته شده و پرواز یا ظرفیت واقعی را نشان نمی‌دهد.',
    price: 31_000_000n,
    supplierCost: 24_000_000n,
    providerKey: 'airline',
    destinationKeys: ['antalya'],
    featured: false,
    flight: {
      airline: 'هواپیمایی خیالی آسمان‌نما',
      flightNumber: 'DM-102',
      originCode: 'IKA',
      destinationCode: 'AYT',
      departureAt: '2027-03-11T06:10:00+03:30',
      arrivalAt: '2027-03-11T09:05:00+03:00',
      durationMinutes: 205,
      cabinClass: 'اکونومی',
      baggageInformation: 'اطلاعات بار صرفاً نمونه است و نیاز به تأیید دارد.',
    },
  },
  {
    type: 'FLIGHT',
    slug: 'demo-flight-tehran-dubai',
    title: 'پرواز نمایشی تهران به دبی',
    description:
      'نمونهٔ یک‌طرفهٔ پرواز تهران به دبی برای بررسی صفحهٔ جزئیات. این زمان‌بندی، شمارهٔ پرواز و ظرفیت واقعی نیست.',
    price: 24_000_000n,
    supplierCost: 18_000_000n,
    providerKey: 'airline',
    destinationKeys: ['dubai'],
    featured: false,
    flight: {
      airline: 'هواپیمایی خیالی آسمان‌نما',
      flightNumber: 'DM-103',
      originCode: 'IKA',
      destinationCode: 'DXB',
      departureAt: '2027-03-12T08:00:00+03:30',
      arrivalAt: '2027-03-12T10:00:00+04:00',
      durationMinutes: 150,
      cabinClass: 'اکونومی',
      baggageInformation: 'بار همراه در این رکورد فقط برای نمایش رابط کاربری درج شده است.',
    },
  },
  {
    type: 'FLIGHT',
    slug: 'demo-flight-shiraz-tehran',
    title: 'پرواز نمایشی شیراز به تهران',
    description:
      'نمونهٔ یک‌طرفهٔ پرواز داخلی شیراز به تهران. این محصول هیچ بلیط واقعی یا تأییدیهٔ ایرلاین ندارد.',
    price: 8_500_000n,
    supplierCost: 6_400_000n,
    providerKey: 'airline',
    destinationKeys: ['tehran'],
    featured: false,
    flight: {
      airline: 'هواپیمایی خیالی آسمان‌نما',
      flightNumber: 'DM-104',
      originCode: 'SYZ',
      destinationCode: 'IKA',
      departureAt: '2027-03-13T07:20:00+03:30',
      arrivalAt: '2027-03-13T08:50:00+03:30',
      durationMinutes: 90,
      cabinClass: 'اکونومی',
      baggageInformation: 'اطلاعات بار نمونه است؛ پیش از فروش باید جایگزین شود.',
    },
  },
  {
    type: 'FLIGHT',
    slug: 'demo-flight-tehran-kish',
    title: 'پرواز نمایشی تهران به کیش',
    description:
      'نمونهٔ یک‌طرفهٔ پرواز از تهران به کیش. ساعت و شماره برای نمایش اطلاعات پرواز هستند و موجودی زنده نیستند.',
    price: 12_500_000n,
    supplierCost: 9_000_000n,
    providerKey: 'airline',
    destinationKeys: ['kish'],
    featured: true,
    flight: {
      airline: 'هواپیمایی خیالی آسمان‌نما',
      flightNumber: 'DM-105',
      originCode: 'IKA',
      destinationCode: 'KIH',
      departureAt: '2027-03-14T09:00:00+03:30',
      arrivalAt: '2027-03-14T11:00:00+03:30',
      durationMinutes: 120,
      cabinClass: 'اکونومی',
      baggageInformation: 'بار مجاز نمونه؛ نیازمند تأیید عملیاتی.',
    },
  },
  {
    type: 'FLIGHT',
    slug: 'demo-flight-tehran-bangkok',
    title: 'پرواز نمایشی تهران به بانکوک',
    description:
      'نمونهٔ یک‌طرفهٔ مسیر تهران به بانکوک برای آزمون رابط پرواز. برنامه و صندلی‌ها واقعی نیستند و رزرو انجام نمی‌شود.',
    price: 46_000_000n,
    supplierCost: 35_000_000n,
    providerKey: 'airline',
    destinationKeys: ['bangkok'],
    featured: false,
    flight: {
      airline: 'هواپیمایی خیالی آسمان‌نما',
      flightNumber: 'DM-106',
      originCode: 'IKA',
      destinationCode: 'BKK',
      departureAt: '2027-03-15T10:00:00+03:30',
      arrivalAt: '2027-03-15T20:30:00+07:00',
      durationMinutes: 420,
      cabinClass: 'اکونومی',
      baggageInformation: 'مدل بار در این نمونه قطعی نیست و باید با ارائه‌دهنده هماهنگ شود.',
    },
  },
  {
    type: 'FLIGHT',
    slug: 'demo-flight-istanbul-izmir',
    title: 'پرواز نمایشی استانبول به ازمیر',
    description:
      'نمونهٔ یک‌طرفهٔ پرواز داخلی استانبول به ازمیر. این رکورد برای توسعه است و به معنای موجودی یا پرواز تأییدشده نیست.',
    price: 6_800_000n,
    supplierCost: 5_200_000n,
    providerKey: 'airline',
    destinationKeys: ['izmir'],
    featured: false,
    flight: {
      airline: 'هواپیمایی خیالی آسمان‌نما',
      flightNumber: 'DM-107',
      originCode: 'IST',
      destinationCode: 'ADB',
      departureAt: '2027-03-16T13:15:00+03:00',
      arrivalAt: '2027-03-16T14:20:00+03:00',
      durationMinutes: 65,
      cabinClass: 'اکونومی',
      baggageInformation: 'جزئیات بار نمونه است؛ برای سفر واقعی باید استعلام شود.',
    },
  },
  {
    type: 'ACCOMMODATION',
    slug: 'demo-hotel-kish',
    title: 'هتل ساحلی نمایشی کیش',
    description:
      'اقامتگاه خیالی و نمایشی در جزیرهٔ کیش با اتاق دونفره و دسترسی تصویری به ساحل. این نام نشانی از هتل واقعی یا همکاری تجاری نیست؛ تاریخ و ظرفیت نیازمند تأییدند.',
    price: 18_500_000n,
    supplierCost: 13_500_000n,
    providerKey: 'hotel',
    destinationKeys: ['kish'],
    featured: true,
    accommodation: {
      propertyName: 'هتل خیالی آبی‌دریا',
      lodgingType: 'هتل ساحلی نمایشی',
      starRating: 4,
      guestCapacity: 2,
      checkInTime: '14:00',
      checkOutTime: '12:00',
      amenities: ['اتاق دونفره', 'صبحانهٔ نمایشی', 'اینترنت بی‌سیم', 'نمای ساحلی نمونه'],
    },
  },
  {
    type: 'ACCOMMODATION',
    slug: 'demo-hotel-istanbul',
    title: 'بوتیک‌هتل خیالی در استانبول',
    description:
      'نمونهٔ اقامتگاه بوتیک در استانبول با اتاق دونفره و خدمات نمایشی. نام و امکانات متعلق به یک کسب‌وکار واقعی نیستند و موجودی واقعی ادعا نمی‌شود.',
    price: 22_000_000n,
    supplierCost: 16_000_000n,
    providerKey: 'hotel',
    destinationKeys: ['istanbul'],
    featured: false,
    accommodation: {
      propertyName: 'بوتیک‌هتل خیالی نارین',
      lodgingType: 'بوتیک‌هتل نمایشی',
      starRating: 4,
      guestCapacity: 2,
      checkInTime: '15:00',
      checkOutTime: '11:00',
      amenities: ['اتاق دونفره', 'صبحانه', 'اینترنت بی‌سیم', 'پذیرش نمونه'],
    },
  },
  {
    type: 'ACCOMMODATION',
    slug: 'demo-hotel-cappadocia',
    title: 'اقامتگاه غاری خیالی کاپادوکیه',
    description:
      'نمونهٔ اقامتگاه غاری در کاپادوکیه با اتاق دونفره و فضای سنگی الهام‌گرفته از معماری منطقه. محل و ظرفیت واقعی تأیید نشده‌اند.',
    price: 27_000_000n,
    supplierCost: 19_000_000n,
    providerKey: 'hotel',
    destinationKeys: ['cappadocia'],
    featured: true,
    accommodation: {
      propertyName: 'خانهٔ غاری خیالی بادصبا',
      lodgingType: 'اقامتگاه غاری نمایشی',
      starRating: 4,
      guestCapacity: 2,
      checkInTime: '14:00',
      checkOutTime: '11:00',
      amenities: ['اتاق غاری دونفره', 'صبحانه', 'تراس نمونه', 'اینترنت بی‌سیم'],
    },
  },
  {
    type: 'ACCOMMODATION',
    slug: 'demo-hotel-pattaya',
    title: 'ریزورت ساحلی خیالی پاتایا',
    description:
      'نمونهٔ ریزورت خیالی کنار ساحل پاتایا برای آزمایش جزئیات اقامتگاه. هیچ اتاق یا رزرو واقعی در دسترس نیست.',
    price: 24_500_000n,
    supplierCost: 18_000_000n,
    providerKey: 'hotel',
    destinationKeys: ['pattaya'],
    featured: false,
    accommodation: {
      propertyName: 'ریزورت خیالی نارنج‌دریا',
      lodgingType: 'ریزورت ساحلی نمایشی',
      starRating: 4,
      guestCapacity: 3,
      checkInTime: '15:00',
      checkOutTime: '11:00',
      amenities: ['اتاق سه‌نفره', 'استخر نمایشی', 'صبحانه', 'اینترنت بی‌سیم'],
    },
  },
  {
    type: 'ACCOMMODATION',
    slug: 'demo-hotel-yazd',
    title: 'خانهٔ سنتی خیالی در یزد',
    description:
      'اقامتگاه نمایشی با حیاط مرکزی و اتاق دونفره با الهام از معماری سنتی یزد. این رکورد به ملک یا تأمین‌کنندهٔ واقعی مربوط نیست.',
    price: 9_800_000n,
    supplierCost: 7_000_000n,
    providerKey: 'hotel',
    destinationKeys: ['yazd'],
    featured: false,
    accommodation: {
      propertyName: 'خانهٔ خیالی بادگیر',
      lodgingType: 'اقامتگاه سنتی نمایشی',
      starRating: 3,
      guestCapacity: 2,
      checkInTime: '14:00',
      checkOutTime: '12:00',
      amenities: ['اتاق دونفره', 'حیاط مرکزی', 'صبحانهٔ محلی', 'فضای نشیمن'],
    },
  },
  {
    type: 'ACCOMMODATION',
    slug: 'demo-hotel-izmir',
    title: 'هتل ساحلی خیالی ازمیر',
    description:
      'نمونهٔ هتل ساحلی خیالی در ازمیر با اتاق دونفره و امکانات نمایشی. تاریخ، موقعیت دقیق و ظرفیت باید پیش از هر رزرو تأیید شوند.',
    price: 20_500_000n,
    supplierCost: 15_000_000n,
    providerKey: 'hotel',
    destinationKeys: ['izmir'],
    featured: false,
    accommodation: {
      propertyName: 'هتل خیالی ساحل آفتاب',
      lodgingType: 'هتل ساحلی نمایشی',
      starRating: 4,
      guestCapacity: 2,
      checkInTime: '14:00',
      checkOutTime: '12:00',
      amenities: ['اتاق دونفره', 'صبحانه', 'تراس نمایشی', 'اینترنت بی‌سیم'],
    },
  },
  {
    type: 'ACTIVITY',
    slug: 'demo-activity-persepolis',
    title: 'تور راهنمایی‌شدهٔ تخت جمشید',
    description:
      'تور فرهنگی نمایشی برای بازدید از محوطهٔ تخت جمشید با توضیحات راهنما. زمان اجرا، ظرفیت و مجوز ورود باید پیش از خرید تأیید شوند.',
    price: 3_200_000n,
    supplierCost: 2_000_000n,
    providerKey: 'tour',
    destinationKeys: ['shiraz'],
    featured: true,
    activity: {
      activityType: 'تور راهنمای فرهنگی',
      durationMinutes: 240,
      meetingLocation: 'نقطهٔ ملاقات نمایشی در شیراز؛ نشانی دقیق نیازمند تأیید است.',
      includedServices: ['راهنمای فارسی‌زبان نمایشی', 'توضیحات تاریخی'],
      excludedServices: ['بلیط ورودی', 'رفت‌وآمد بین‌شهری'],
    },
  },
  {
    type: 'ACTIVITY',
    slug: 'demo-activity-tehran-sightseeing',
    title: 'گشت شهری نمایشی تهران',
    description:
      'تور شهری نمایشی برای دیدن چند چشم‌انداز و بنای شاخص تهران. مسیر، ساعت اجرا و ظرفیت با راهنمای واقعی هماهنگ نشده‌اند.',
    price: 2_400_000n,
    supplierCost: 1_500_000n,
    providerKey: 'tour',
    destinationKeys: ['tehran'],
    featured: true,
    activity: {
      activityType: 'تور راهنمای شهری',
      durationMinutes: 180,
      meetingLocation: 'میدان شهری نمونه در تهران؛ محل نهایی باید تأیید شود.',
      includedServices: ['راهنمای فارسی‌زبان نمایشی', 'مسیر پیاده‌روی نمونه'],
      excludedServices: ['حمل‌ونقل اختصاصی', 'ورودی موزه‌ها'],
    },
  },
  {
    type: 'ACTIVITY',
    slug: 'demo-activity-bosphorus-cruise',
    title: 'تجربهٔ کشتی‌گردی نمایشی در بسفر',
    description:
      'تجربهٔ فردی و نمایشی تماشای دو سوی تنگهٔ بسفر از روی آب. حرکت کشتی، بلیت و ظرفیت در این داده تأیید نشده‌اند.',
    price: 1_800_000n,
    supplierCost: 1_100_000n,
    providerKey: 'activity',
    destinationKeys: ['istanbul'],
    featured: true,
    activity: {
      activityType: 'تجربهٔ گردش دریایی',
      durationMinutes: 120,
      meetingLocation: 'اسکلهٔ نمونه در استانبول؛ محل دقیق و ساعت نیازمند تأیید است.',
      includedServices: ['راهنمای مسیر نمایشی'],
      excludedServices: ['بلیت کشتی', 'وعدهٔ غذایی'],
    },
  },
  {
    type: 'ACTIVITY',
    slug: 'demo-activity-cappadocia-sunrise',
    title: 'تماشای طلوع در کاپادوکیه',
    description:
      'تجربهٔ فردی و نمایشی تماشای طلوع و چشم‌انداز بالن‌ها در کاپادوکیه. بالن‌سواری یا پرواز در این محصول ارائه یا تضمین نمی‌شود.',
    price: 2_700_000n,
    supplierCost: 1_700_000n,
    providerKey: 'activity',
    destinationKeys: ['cappadocia'],
    featured: false,
    activity: {
      activityType: 'تجربهٔ تماشای طلوع',
      durationMinutes: 150,
      meetingLocation: 'محل دید عمومی در کاپادوکیه؛ زمان و نقطهٔ ملاقات باید تأیید شود.',
      includedServices: ['راهنمای مسیر نمایشی'],
      excludedServices: ['پرواز بالن', 'ترانسفر اختصاصی'],
    },
  },
  {
    type: 'ACTIVITY',
    slug: 'demo-activity-kish-watersports',
    title: 'تجربهٔ ورزش‌های آبی کیش',
    description:
      'تجربهٔ فردی و نمایشی برای آشنایی با ورزش‌های آبی در کیش. تجهیزات، شرایط جوی، ایمنی، زمان و ظرفیت نیازمند تأیید ارائه‌دهنده‌اند.',
    price: 3_500_000n,
    supplierCost: 2_300_000n,
    providerKey: 'activity',
    destinationKeys: ['kish'],
    featured: false,
    activity: {
      activityType: 'تجربهٔ فردی ورزش‌های آبی',
      durationMinutes: 90,
      meetingLocation: 'ساحل نمونه در کیش؛ محل دقیق باید با اپراتور هماهنگ شود.',
      includedServices: ['توضیحات ایمنی نمایشی'],
      excludedServices: ['اجارهٔ تجهیزات', 'بیمهٔ فعالیت'],
    },
  },
  {
    type: 'ACTIVITY',
    slug: 'demo-activity-pattaya-island',
    title: 'گشت دریایی نمایشی پاتایا',
    description:
      'تور نمایشی نیم‌روزه برای دیدن جزیره‌های اطراف پاتایا. حرکت قایق، وضعیت دریا و ظرفیت واقعی نیست و هماهنگی عملیاتی لازم است.',
    price: 4_200_000n,
    supplierCost: 2_800_000n,
    providerKey: 'tour',
    destinationKeys: ['pattaya'],
    featured: false,
    activity: {
      activityType: 'تور راهنمای دریایی',
      durationMinutes: 240,
      meetingLocation: 'اسکلهٔ نمونه در پاتایا؛ نقطهٔ ملاقات باید تأیید شود.',
      includedServices: ['راهنمای مسیر نمایشی'],
      excludedServices: ['اجارهٔ قایق', 'وعدهٔ غذایی'],
    },
  },
  {
    type: 'ACTIVITY',
    slug: 'demo-activity-shiraz-walk',
    title: 'پیاده‌روی فرهنگی در شیراز',
    description:
      'تور راهنمایی‌شدهٔ نمایشی در بازار و بافت تاریخی شیراز، با توقف‌هایی برای آشنایی با معماری و فرهنگ محلی. برنامه و ظرفیت باید تأیید شوند.',
    price: 1_900_000n,
    supplierCost: 1_200_000n,
    providerKey: 'tour',
    destinationKeys: ['shiraz'],
    featured: false,
    activity: {
      activityType: 'تور راهنمای پیاده‌گردی فرهنگی',
      durationMinutes: 150,
      meetingLocation: 'ورودی نمونهٔ بازار وکیل؛ محل نهایی نیازمند تأیید است.',
      includedServices: ['راهنمای فارسی‌زبان نمایشی'],
      excludedServices: ['خرید شخصی', 'ورودی بناها'],
    },
  },
  {
    type: 'ACTIVITY',
    slug: 'demo-activity-qeshm-mangrove',
    title: 'قایق‌گردی نمایشی جنگل حرا',
    description:
      'تور نمایشی برای آشنایی با جنگل‌های حرا در قشم. مسیر قایق، شرایط جزرومد، مجوز، ساعت حرکت و ظرفیت باید از اپراتور تأیید شوند.',
    price: 2_600_000n,
    supplierCost: 1_700_000n,
    providerKey: 'tour',
    destinationKeys: ['qeshm'],
    featured: false,
    activity: {
      activityType: 'تور راهنمای طبیعت‌گردی',
      durationMinutes: 180,
      meetingLocation: 'اسکلهٔ نمونه در قشم؛ نقطهٔ حرکت نیازمند هماهنگی است.',
      includedServices: ['راهنمای مسیر نمایشی'],
      excludedServices: ['قایق اختصاصی', 'وعدهٔ غذایی'],
    },
  },
  {
    type: 'ACTIVITY',
    slug: 'demo-activity-istanbul-cooking',
    title: 'کارگاه نمایشی آشپزی ترکی در استانبول',
    description:
      'تجربهٔ فردی نمایشی برای آشنایی با خوراک ترکی و روش آماده‌سازی یک غذای محلی. آشپز، محل اجرا، تاریخ و ظرفیت هنوز تأیید عملیاتی نشده‌اند.',
    price: 3_100_000n,
    supplierCost: 2_000_000n,
    providerKey: 'activity',
    destinationKeys: ['istanbul'],
    featured: true,
    activity: {
      activityType: 'تجربهٔ فردی کارگاه آشپزی',
      durationMinutes: 180,
      meetingLocation: 'آشپزخانهٔ آموزشی نمونه در استانبول؛ نشانی نیازمند تأیید است.',
      includedServices: ['مواد اولیهٔ نمایشی', 'آشنایی با خوراک محلی'],
      excludedServices: ['رفت‌وآمد', 'وعدهٔ اضافه'],
    },
  },
];

export function validateDemoProducts(): void {
  const expected = {
    TRIP_PACKAGE: 8,
    FLIGHT: 7,
    ACCOMMODATION: 6,
    ACTIVITY: 9,
  };
  if (demoProducts.length !== 30)
    throw new Error('Demo marketplace must contain exactly 30 products.');
  for (const [type, count] of Object.entries(expected)) {
    const actual = demoProducts.filter((product) => product.type === type).length;
    if (actual !== count)
      throw new Error(`Expected ${count} ${type} demo products; found ${actual}.`);
  }
  if (new Set(demoProducts.map(({ slug }) => slug)).size !== demoProducts.length) {
    throw new Error('Demo product slugs must be unique.');
  }
}

function packageComponentRows(
  definition: PackageProductSeed,
  dayIds: string[],
  supplierIds: Map<string, string>,
) {
  return definition.package.itinerary.flatMap((day, index) => {
    const dayNumber = index + 1;
    const itineraryDayId = dayIds[index];
    if (!itineraryDayId)
      throw new Error(`Missing itinerary day ${dayNumber} for ${definition.slug}.`);
    const rows: PackageComponentSeedRow[] = [
      {
        componentType: PackageComponentType.TRANSPORT,
        title: `رفت‌وآمد روز ${dayNumber}`,
        providerKey: 'tour',
        isIncluded: true,
        supplierCostAmount: 450_000n,
        sellingAmount: 0n,
        itineraryDayId,
      },
      {
        componentType: PackageComponentType.MEAL,
        title: 'صبحانهٔ برنامه',
        providerKey: 'tour',
        isIncluded: true,
        supplierCostAmount: 550_000n,
        sellingAmount: 0n,
        itineraryDayId,
      },
      {
        componentType: PackageComponentType.ACTIVITY,
        title: day.title,
        description: day.description,
        providerKey: 'activity',
        isIncluded: true,
        supplierCostAmount: 850_000n,
        sellingAmount: 0n,
        itineraryDayId,
      },
    ];
    if (dayNumber < definition.package.durationDays) {
      rows.push({
        componentType: PackageComponentType.ACCOMMODATION,
        title: 'یک شب اقامت دونفرهٔ نمایشی',
        providerKey: 'hotel',
        isIncluded: true,
        supplierCostAmount: 3_000_000n,
        sellingAmount: 0n,
        itineraryDayId,
      });
    }
    if (dayNumber === 1) {
      rows.push({
        componentType: PackageComponentType.FLIGHT,
        title: 'مسیر رفت نمایشی',
        providerKey: 'airline',
        isIncluded: true,
        supplierCostAmount: 5_000_000n,
        sellingAmount: 0n,
        itineraryDayId,
      });
    }
    if (dayNumber === 2) {
      rows.push({
        componentType: PackageComponentType.ACTIVITY,
        title: definition.package.optionalExperience,
        providerKey: 'activity',
        isIncluded: false,
        supplierCostAmount: 1_000_000n,
        sellingAmount: 1_500_000n,
        itineraryDayId,
      });
    }
    return rows.map(({ providerKey, ...row }) => {
      const providerId = supplierIds.get(providerKey);
      if (!providerId) throw new Error(`Missing demo supplier ${providerKey}.`);
      return {
        ...row,
        providerId,
        quantity: 1,
        sellingCurrencyCode: 'TOM',
        supplierCurrencyCode: 'TOM',
        administrativeNotes: 'هزینه و هماهنگی فقط برای تست؛ هیچ رزرو یا تأیید واقعی وجود ندارد.',
      };
    });
  });
}

export async function seedProducts(
  prisma: PrismaClient,
  supplierIds: Map<string, string>,
  destinationIds: Map<string, string>,
  imageSources: Map<string, DemoImageSource>,
): Promise<void> {
  validateDemoProducts();
  if (imageSources.size !== 30)
    throw new Error('Exactly 30 distinct demo image sources are required.');
  const imageUrls = [...imageSources.values()].map(({ imageUrl }) => imageUrl);
  if (new Set(imageUrls).size !== 30) throw new Error('Demo image URLs must be unique.');

  for (const definition of demoProducts) {
    const providerId = supplierIds.get(definition.providerKey);
    if (!providerId) throw new Error(`Missing supplier ${definition.providerKey}.`);
    const destinationRelations = definition.destinationKeys.map((key) => {
      const destinationId = destinationIds.get(key);
      if (!destinationId) throw new Error(`Missing destination ${key} for ${definition.slug}.`);
      return destinationId;
    });
    if (!destinationRelations.length)
      throw new Error(`Missing destination for ${definition.slug}.`);
    const image = imageSources.get(definition.slug);
    if (!image) throw new Error(`Missing licensed image for ${definition.slug}.`);
    const description = `${demoMarker} ${definition.description}`;
    const supplierCostCurrency = 'TOM';

    await prisma.$transaction(async (transaction) => {
      const existing = await transaction.product.findUnique({
        where: { slug: definition.slug },
        select: { providerId: true, description: true },
      });
      if (
        existing &&
        (existing.providerId !== providerId || !existing.description?.includes(demoMarker))
      ) {
        throw new Error(`Refusing to overwrite non-demo product ${definition.slug}.`);
      }

      const product = await transaction.product.upsert({
        where: { slug: definition.slug },
        update: {
          providerId,
          type: definition.type as ProductType,
          title: definition.title,
          description,
          status: 'PUBLISHED',
          isFeatured: definition.featured,
          supplierCostAmount: definition.supplierCost,
          supplierCostCurrency,
          sellingPriceAmount: definition.price,
          sellingCurrencyCode: 'TOM',
          archivedAt: null,
        },
        create: {
          providerId,
          type: definition.type as ProductType,
          title: definition.title,
          slug: definition.slug,
          description,
          status: 'PUBLISHED',
          isFeatured: definition.featured,
          supplierCostAmount: definition.supplierCost,
          supplierCostCurrency,
          sellingPriceAmount: definition.price,
          sellingCurrencyCode: 'TOM',
        },
        select: { id: true },
      });

      await transaction.productImage.deleteMany({ where: { productId: product.id } });
      const caption = `${image.fileTitle} — ${image.artist} — ${image.license}`;
      if (caption.length > 300)
        throw new Error(`Image attribution is too long for ${definition.slug}.`);
      await transaction.productImage.create({
        data: {
          productId: product.id,
          imageUrl: image.imageUrl,
          altText: image.altText,
          caption,
          position: 1,
          isPrimary: true,
        },
      });
      await transaction.productDestination.deleteMany({ where: { productId: product.id } });
      if (definition.type !== 'TRIP_PACKAGE') {
        await transaction.productDestination.createMany({
          data: destinationRelations.map((destinationId, index) => ({
            productId: product.id,
            destinationId,
            position: index + 1,
          })),
        });
      }

      if (definition.type === 'FLIGHT') {
        await transaction.flightDetails.upsert({
          where: { productId: product.id },
          update: {
            ...definition.flight,
            departureAt: new Date(definition.flight.departureAt),
            arrivalAt: new Date(definition.flight.arrivalAt),
          },
          create: {
            productId: product.id,
            ...definition.flight,
            departureAt: new Date(definition.flight.departureAt),
            arrivalAt: new Date(definition.flight.arrivalAt),
          },
        });
        await transaction.accommodationDetails.deleteMany({ where: { productId: product.id } });
        await transaction.activityDetails.deleteMany({ where: { productId: product.id } });
      } else if (definition.type === 'ACCOMMODATION') {
        await transaction.accommodationDetails.upsert({
          where: { productId: product.id },
          update: definition.accommodation,
          create: { productId: product.id, ...definition.accommodation },
        });
        await transaction.flightDetails.deleteMany({ where: { productId: product.id } });
        await transaction.activityDetails.deleteMany({ where: { productId: product.id } });
      } else if (definition.type === 'ACTIVITY') {
        await transaction.activityDetails.upsert({
          where: { productId: product.id },
          update: definition.activity,
          create: { productId: product.id, ...definition.activity },
        });
        await transaction.flightDetails.deleteMany({ where: { productId: product.id } });
        await transaction.accommodationDetails.deleteMany({ where: { productId: product.id } });
      } else {
        const packageRecord = await transaction.travelPackage.upsert({
          where: {
            providerId_slug: {
              providerId,
              slug: definition.slug,
            },
          },
          update: {
            title: definition.title,
            description,
            durationDays: definition.package.durationDays,
            includedServices: definition.package.includedServices,
            excludedServices: definition.package.excludedServices,
            priceAmount: definition.price,
            currencyCode: 'TOM',
            status: 'PUBLISHED',
            productId: product.id,
          },
          create: {
            providerId,
            productId: product.id,
            title: definition.title,
            slug: definition.slug,
            description,
            durationDays: definition.package.durationDays,
            includedServices: definition.package.includedServices,
            excludedServices: definition.package.excludedServices,
            priceAmount: definition.price,
            currencyCode: 'TOM',
            status: 'PUBLISHED',
          },
          select: { id: true },
        });
        await transaction.packageDestination.deleteMany({ where: { packageId: packageRecord.id } });
        await transaction.packageDestination.createMany({
          data: destinationRelations.map((destinationId, index) => ({
            packageId: packageRecord.id,
            destinationId,
            position: index + 1,
          })),
        });
        await transaction.packageComponent.deleteMany({ where: { packageId: packageRecord.id } });
        await transaction.itineraryDay.deleteMany({ where: { packageId: packageRecord.id } });

        const dayIds: string[] = [];
        for (const [index, day] of definition.package.itinerary.entries()) {
          const itineraryDay = await transaction.itineraryDay.create({
            data: {
              packageId: packageRecord.id,
              dayNumber: index + 1,
              title: day.title,
              description: day.description,
            },
            select: { id: true },
          });
          dayIds.push(itineraryDay.id);
        }
        await transaction.packageComponent.createMany({
          data: packageComponentRows(definition, dayIds, supplierIds).map((component, index) => ({
            packageId: packageRecord.id,
            ...component,
            position: index + 1,
          })),
        });
        await transaction.flightDetails.deleteMany({ where: { productId: product.id } });
        await transaction.accommodationDetails.deleteMany({ where: { productId: product.id } });
        await transaction.activityDetails.deleteMany({ where: { productId: product.id } });
      }
    });
  }
}

export const demoProductCounts = {
  [ProductType.TRIP_PACKAGE]: 8,
  [ProductType.FLIGHT]: 7,
  [ProductType.ACCOMMODATION]: 6,
  [ProductType.ACTIVITY]: 9,
};
