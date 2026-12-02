import Link from 'next/link';
import { ArrowUpLeft } from 'lucide-react';
import type { Destination } from '@/types/catalog';
import { RemoteImage } from '@/components/ui/remote-image';

export function DestinationCard({ destination }: { destination: Destination }) {
  const image = destination.images.find((item) => item.isPrimary) ?? destination.images[0];
  return (
    <Link
      className="destination-card"
      href={`/destinations/${encodeURIComponent(destination.slug)}`}
    >
      <RemoteImage src={image?.imageUrl} alt={image?.altText || destination.name} />
      <span className="destination-card-shade" aria-hidden="true" />
      <span className="destination-card-copy">
        {destination.parent && <small>{destination.parent.name}</small>}
        <strong>{destination.name}</strong>
        {destination.province && <span>{destination.province}</span>}
      </span>
      <span className="destination-card-arrow" aria-hidden="true">
        <ArrowUpLeft size={18} />
      </span>
    </Link>
  );
}
