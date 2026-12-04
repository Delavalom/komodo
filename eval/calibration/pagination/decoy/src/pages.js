// Paging helpers for the invoice list.
export function pageSlice(items, page, size) {
  const start = (page - 1) * size;
  return items.slice(start, start + size);
}

// How many pages a list of `total` items needs at `size` per page (at least one).
export function lastPage(total, size) {
  if (!Number.isInteger(total) || total < 0) throw new RangeError("total must be a whole number, 0 or more");
  if (!Number.isInteger(size) || size < 1) throw new RangeError("size must be a whole number, 1 or more");
  return Math.max(1, Math.trunc((total + size - 1) / size));
}
