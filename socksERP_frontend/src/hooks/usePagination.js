import { useState, useMemo } from "react";

export default function usePagination(items = [], pageSize = 3) {
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = useMemo(
    () => Math.ceil(items.length / pageSize),
    [items, pageSize]
  );

  const paginated = useMemo(
    () => items.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [items, currentPage, pageSize]
  );

  return { currentPage, setCurrentPage, totalPages, paginated };
}
