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
