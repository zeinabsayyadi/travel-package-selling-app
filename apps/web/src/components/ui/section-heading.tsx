import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';

export function SectionHeading({
  eyebrow,
  title,
  href,
  linkText = 'مشاهدهٔ همه',
}: {
  eyebrow?: string;
  title: string;
  href?: string;
  linkText?: string;
}) {
  return (
    <div className="section-heading">
      <div>
        {eyebrow && <span className="eyebrow">{eyebrow}</span>}
        <h2>{title}</h2>
      </div>
      {href && (
        <Link className="text-link" href={href}>
          {linkText}
          <ArrowLeft size={16} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
