import Link from 'next/link';
import { Compass } from 'lucide-react';

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <Link className="footer-brand" href="/">
          <Compass size={20} aria-hidden="true" />
          <span>راه‌سفر</span>
        </Link>
        <p>مقصدها و سفرهایی که می‌توانید همین حالا ببینید.</p>
        <nav aria-label="پیوندهای پایانی">
          <Link href="/products">فهرست سفرها</Link>
          <Link href="/">صفحهٔ اصلی</Link>
        </nav>
        <small>© راه‌سفر</small>
      </div>
    </footer>
  );
}
