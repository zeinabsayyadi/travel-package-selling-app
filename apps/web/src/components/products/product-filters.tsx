'use client';

import { useState, type ReactNode } from 'react';
import { SlidersHorizontal } from 'lucide-react';

export function ProductFilters({
  activeFilters,
  activeFilterCount,
  children,
}: {
  activeFilters: string[];
  activeFilterCount: number;
  children: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);

  return (
    <aside className="filter-panel" aria-labelledby="filters-title" data-expanded={expanded}>
      <div className="filter-panel-heading">
        <SlidersHorizontal size={18} aria-hidden="true" />
        <h2 id="filters-title">پیدا کردن سفر</h2>
      </div>
      <button
        className="filter-mobile-toggle"
        type="button"
        aria-expanded={expanded}
        aria-controls="product-filter-form"
        onClick={() => setExpanded((value) => !value)}
      >
        <span>
          <SlidersHorizontal size={18} aria-hidden="true" />
          فیلترها
        </span>
        <span className="filter-count" aria-label={`${activeFilterCount} فیلتر فعال`}>
          {activeFilterCount}
        </span>
      </button>
      {activeFilters.length > 0 && (
        <ul className="active-filter-summary" aria-label="فیلترهای فعال">
          {activeFilters.map((filter) => (
            <li key={filter}>{filter}</li>
          ))}
        </ul>
      )}
      <div className="filter-panel-content" id="product-filter-form">
        {children}
      </div>
    </aside>
  );
}
