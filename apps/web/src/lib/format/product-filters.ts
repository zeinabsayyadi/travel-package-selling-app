export interface ActiveProductFilterValues {
  search?: string;
  type?: string;
  destinationId?: string;
  minPrice?: string;
  maxPrice?: string;
  minDurationDays?: number;
  maxDurationDays?: number;
}

export function countActiveProductFilters(filters: ActiveProductFilterValues): number {
  return [
    Boolean(filters.search?.trim()),
    Boolean(filters.type),
    Boolean(filters.destinationId),
    Boolean(filters.minPrice || filters.maxPrice),
    Boolean(filters.minDurationDays || filters.maxDurationDays),
  ].filter(Boolean).length;
}

export function replaceProductTypeParam(currentSearch: string, productType: string): string {
  const params = new URLSearchParams(currentSearch);
  if (productType) params.set('type', productType);
  else params.delete('type');
  params.delete('page');
  const query = params.toString();
  return query ? `/products?${query}` : '/products';
}
