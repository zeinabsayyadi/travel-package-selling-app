'use client';

import { useRouter } from 'next/navigation';
import { replaceProductTypeParam } from '@/lib/format/product-filters';

export function ProductTypeFilter({ value }: { value: string }) {
  const router = useRouter();

  return (
    <label className="field-label">
      نوع سفر
      <select
        name="type"
        value={value}
        onChange={(event) => {
          router.push(replaceProductTypeParam(window.location.search, event.target.value));
        }}
      >
        <option value="">همهٔ انواع</option>
        <option value="TRIP_PACKAGE">بستهٔ سفر</option>
        <option value="FLIGHT">پرواز</option>
        <option value="ACCOMMODATION">اقامت</option>
        <option value="ACTIVITY">تجربه</option>
      </select>
    </label>
  );
}
