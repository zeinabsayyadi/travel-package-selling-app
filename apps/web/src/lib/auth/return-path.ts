export function safeReturnPath(value: string | null | undefined): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) {
    return '/account';
  }
  try {
    const parsed = new URL(value, 'https://storefront.invalid');
    if (parsed.origin !== 'https://storefront.invalid') return '/account';
    if (parsed.pathname === '/login' || parsed.pathname === '/register') return '/account';
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return '/account';
  }
}
