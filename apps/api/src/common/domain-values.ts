import { BadRequestException } from '@nestjs/common';
import { isIP } from 'node:net';

const MAX_POSTGRES_BIGINT = 9_223_372_036_854_775_807n;

export function parseNonnegativeBigInt(value: string, field: string): bigint {
  if (!/^\d{1,19}$/.test(value)) {
    throw new BadRequestException(`${field} must be a non-negative integer string.`);
  }
  const amount = BigInt(value);
  if (amount > MAX_POSTGRES_BIGINT) {
    throw new BadRequestException(`${field} exceeds the supported integer range.`);
  }
  return amount;
}

export function normalizeCurrencyCode(value: string): string {
  const code = value.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(code)) {
    throw new BadRequestException('Currency code must be a three-letter ISO code or TOM.');
  }
  if (code !== 'TOM') {
    try {
      new Intl.NumberFormat('en-US', { style: 'currency', currency: code });
    } catch {
      throw new BadRequestException('Currency code must be a supported three-letter currency.');
    }
  }
  return code;
}

export function validateExternalImageUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw new BadRequestException('Image URL must be an absolute HTTP or HTTPS URL.');
  }

  const hostname = url.hostname.toLowerCase();
  if (
    !['http:', 'https:'].includes(url.protocol) ||
    url.username.length > 0 ||
    url.password.length > 0 ||
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname.endsWith('.local') ||
    isPrivateIp(hostname)
  ) {
    throw new BadRequestException('Image URL must use a public HTTP or HTTPS address.');
  }
  return url.toString();
}

function isPrivateIp(hostname: string): boolean {
  const address = hostname.replace(/^\[|\]$/g, '');
  const family = isIP(address);
  if (family === 4) {
    const octets = address.split('.').map(Number);
    return (
      octets[0] === 10 ||
      octets[0] === 127 ||
      (octets[0] === 169 && octets[1] === 254) ||
      (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) ||
      (octets[0] === 192 && octets[1] === 168) ||
      octets[0] === 0
    );
  }
  if (family === 6) {
    const normalized = address.toLowerCase();
    return (
      normalized === '::' ||
      normalized === '::1' ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      /^fe[89ab]/.test(normalized) ||
      normalized.startsWith('::ffff:')
    );
  }
  return false;
}

export function isUniqueConflict(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2002';
}

export function isMissingRecord(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2025';
}

export function isForeignKeyConflict(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2003';
}
