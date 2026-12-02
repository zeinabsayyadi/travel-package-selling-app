import Link from 'next/link';
import { AlertCircle, Compass, SearchX } from 'lucide-react';

export function ErrorState({ message, retryHref = '/' }: { message: string; retryHref?: string }) {
  return (
    <section className="feedback-card error-card" role="alert">
      <span className="feedback-icon">
        <AlertCircle size={22} />
      </span>
      <h2>دریافت اطلاعات ممکن نشد</h2>
      <p>{message}</p>
      <Link className="button button-secondary" href={retryHref}>
        تلاش دوباره
      </Link>
    </section>
  );
}

export function EmptyState({ title, message }: { title: string; message: string }) {
  return (
    <section className="feedback-card empty-card">
      <span className="feedback-icon">
        <SearchX size={22} />
      </span>
      <h2>{title}</h2>
      <p>{message}</p>
      <Link className="text-link" href="/products">
        دیدن همهٔ سفرها <span aria-hidden="true">←</span>
      </Link>
    </section>
  );
}

export function InlineApiNote({ message }: { message: string }) {
  return (
    <div className="inline-api-note" role="status">
      <Compass size={17} aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}
