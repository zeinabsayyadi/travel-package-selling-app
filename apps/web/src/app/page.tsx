import { ArrowUpLeft, Compass, MapPin } from 'lucide-react';

function ZagrosIllustration() {
  return (
    <div className="landscape-panel" aria-label="تصویرسازی انتزاعی از کوهستان‌های ایران">
      <svg
        className="landscape"
        viewBox="0 0 760 640"
        role="img"
        aria-labelledby="landscape-title"
        preserveAspectRatio="xMidYMid slice"
      >
        <title id="landscape-title">کوهستان و راهی میان دره</title>
        <defs>
          <linearGradient id="sky" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#92c6b8" />
            <stop offset="1" stopColor="#d2d7a2" />
          </linearGradient>
          <linearGradient id="valley" x1="0" x2="1" y1="0" y2="1">
            <stop offset="0" stopColor="#668e78" />
            <stop offset="1" stopColor="#183e3c" />
          </linearGradient>
        </defs>
        <rect width="760" height="640" fill="url(#sky)" />
        <circle cx="548" cy="142" r="62" fill="#f3c76c" />
        <path
          d="m0 376 105-119 53 53 116-154 89 128 76-94 95 112 74-82 152 156v264H0z"
          fill="#789789"
        />
        <path
          d="m219 260 55-104 55 79-32-14-23 27-25-10-18 25zM432 289l82-99 86 103-48-25-33 23-38-27-27 28z"
          fill="#e1e2c6"
          opacity=".76"
        />
        <path d="m0 402 113-89 95 56 105-88 89 94 102-84 96 65 87-49 73 42v291H0z" fill="#527e6a" />
        <path
          d="M0 488c110-84 199-78 298-34 74 34 119 27 181-17 74-52 173-49 281-3v209H0z"
          fill="url(#valley)"
        />
        <path
          d="M760 640H487c59-47 84-94 95-150 11-55 40-94 92-124-26 46-25 88-4 129 25 48 52 96 90 145z"
          fill="#e7b961"
        />
        <path d="M760 640H581c37-49 46-95 34-139 35 44 73 85 145 116z" fill="#f1d594" />
        <path d="M0 541c104-49 193-43 276-3 42 21 73 48 101 102H0z" fill="#244f49" opacity=".58" />
      </svg>
      <div className="landscape-caption">
        <span className="caption-pin" aria-hidden="true">
          <MapPin size={16} strokeWidth={1.8} />
        </span>
        <span>راهی در دل کوهستان</span>
      </div>
      <span className="landscape-index" aria-hidden="true">
        ۳۵° ۴۲′ شمالی
      </span>
    </div>
  );
}

export default function Home() {
  return (
    <main className="site-shell">
      <header className="topbar">
        <a className="brand" href="#home" aria-label="راه‌سفر، صفحهٔ اصلی">
          <span className="brand-mark" aria-hidden="true">
            <Compass size={23} strokeWidth={1.7} />
          </span>
          <span className="brand-name">راه‌سفر</span>
        </a>
        <div className="build-status">
          <span className="status-dot" aria-hidden="true" />
          نسخهٔ آغازین
        </div>
      </header>

      <section className="hero" id="home" aria-labelledby="hero-title">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="eyebrow-line" aria-hidden="true" />
            سفر ایرانی، از نگاه مردم همان‌جا
          </p>
          <h1 id="hero-title">
            ایران را،
            <br />
            از راهِ قصه‌ها ببین.
          </h1>
          <p className="hero-description">
            بازاری برای کشف مقصدها و تجربه‌های محلی؛ داریم مسیر را برای سفرهای تازه آماده می‌کنیم.
          </p>
          <a className="hero-link" href="#getting-ready">
            با این مسیر آشنا شو
            <ArrowUpLeft size={18} strokeWidth={2} aria-hidden="true" />
          </a>
          <div className="hero-footnote">
            <span className="footnote-rule" aria-hidden="true" />
            <span>هر سفر، از یک نگاه تازه شروع می‌شود.</span>
          </div>
        </div>
        <ZagrosIllustration />
      </section>

      <section className="next-step" id="getting-ready" aria-labelledby="next-step-title">
        <div className="next-step-mark" aria-hidden="true">
          <MapPin size={20} strokeWidth={1.7} />
        </div>
        <div className="next-step-copy">
          <h2 id="next-step-title">این مسیر در حال شکل‌گرفتن است</h2>
          <p>
            این صفحه نقطهٔ شروع پروژه است. مقصدها، تجربه‌های محلی و رزروها در گام‌های بعدی اضافه
            می‌شوند.
          </p>
        </div>
        <span className="next-step-label">به‌زودی در راه</span>
      </section>
      <footer className="site-footer">
        <span>راه‌سفر</span>
        <span>برای نزدیک‌تر دیدن ایران</span>
      </footer>
    </main>
  );
}
