'use client';

import Image from 'next/image';
import { useState } from 'react';
import { ImageOff } from 'lucide-react';

interface RemoteImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  priority?: boolean;
}

function safeImageSource(source: string | null | undefined): string | null {
  if (!source) return null;
  try {
    const url = new URL(source);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
    const host = url.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host.endsWith('.internal')
    )
      return null;
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host)) {
      const octets = host.split('.').map((part) => Number.parseInt(part, 10));
      if (octets.some((part) => part > 255)) return null;
      const [first, second] = octets;
      if (
        first === 0 ||
        first === 10 ||
        first === 127 ||
        first >= 224 ||
        (first === 169 && second === 254) ||
        (first === 172 && second >= 16 && second <= 31) ||
        (first === 192 && second === 168) ||
        (first === 100 && second >= 64 && second <= 127)
      )
        return null;
    }
    const ipHost = host.replace(/^\[|\]$/g, '');
    if (
      ipHost.includes(':') &&
      (ipHost === '::1' ||
        ipHost.startsWith('fc') ||
        ipHost.startsWith('fd') ||
        ipHost.startsWith('fe80'))
    )
      return null;
    return url.href;
  } catch {
    return null;
  }
}

export function RemoteImage({ src, alt, className = '', priority = false }: RemoteImageProps) {
  const [failed, setFailed] = useState(false);
  const usableSrc = safeImageSource(src);

  if (!usableSrc || failed) {
    return (
      <div
        className={`image-fallback ${className}`}
        role="img"
        aria-label={alt || 'تصویر موجود نیست'}
      >
        <span className="fallback-sun" aria-hidden="true" />
        <span className="fallback-ridge ridge-one" aria-hidden="true" />
        <span className="fallback-ridge ridge-two" aria-hidden="true" />
        <span className="fallback-icon" aria-hidden="true">
          <ImageOff size={17} />
        </span>
      </div>
    );
  }

  return (
    <div className={`remote-image ${className}`}>
      <Image
        src={usableSrc}
        alt={alt}
        fill
        sizes="(max-width: 700px) 90vw, (max-width: 1100px) 45vw, 30vw"
        unoptimized
        priority={priority}
        onError={() => setFailed(true)}
      />
    </div>
  );
}
