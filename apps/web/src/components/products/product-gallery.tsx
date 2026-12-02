'use client';

import { useState } from 'react';
import type { ImageMetadata } from '@/types/catalog';
import { RemoteImage } from '@/components/ui/remote-image';

export function ProductGallery({ images, title }: { images: ImageMetadata[]; title: string }) {
  const sortedImages = [...images].sort(
    (a, b) => Number(b.isPrimary) - Number(a.isPrimary) || a.position - b.position,
  );
  const [active, setActive] = useState(0);
  const current = sortedImages[active];

  return (
    <div className="product-gallery">
      <div className="gallery-main">
        <RemoteImage src={current?.imageUrl} alt={current?.altText || title} priority />
      </div>
      {sortedImages.length > 1 && (
        <div className="gallery-thumbnails" role="group" aria-label="انتخاب تصویر محصول">
          {sortedImages.map((image, index) => (
            <button
              key={image.id}
              type="button"
              className={`gallery-thumbnail${active === index ? ' is-active' : ''}`}
              onClick={() => setActive(index)}
              aria-label={`تصویر ${index + 1} از ${sortedImages.length}`}
              aria-pressed={active === index}
            >
              <RemoteImage src={image.imageUrl} alt="" />
            </button>
          ))}
        </div>
      )}
      {current?.caption && <p className="gallery-caption">{current.caption}</p>}
    </div>
  );
}
