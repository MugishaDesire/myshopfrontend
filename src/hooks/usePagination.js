import { useState, useEffect, useMemo } from "react";

export const PAGE_SIZE = 10;

/**
 * Client-side pagination.
 * Pass `resetKey` (e.g. a string of the active filters) to jump back to page 1
 * whenever the filters change.
 */
export default function usePagination(items, pageSize = PAGE_SIZE, resetKey = "") {
  const [page, setPage] = useState(1);
  const total = items.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  useEffect(() => { setPage(1); }, [resetKey]);

  // Clamp if the list shrinks (e.g. an item was deleted on the last page)
  const current = Math.min(page, totalPages);

  const pageItems = useMemo(
    () => items.slice((current - 1) * pageSize, current * pageSize),
    [items, current, pageSize]
  );

  return {
    page: current,
    setPage,
    totalPages,
    total,
    pageSize,
    pageItems,
    from: total === 0 ? 0 : (current - 1) * pageSize + 1,
    to: Math.min(current * pageSize, total),
  };
}
