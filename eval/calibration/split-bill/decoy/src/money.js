// Money helpers. Amounts are integer cents.
export function formatCents(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}

// Splits a bill into `people` shares that add up to the total; shares differ by at most one cent.
export function splitCents(totalCents, people) {
  if (!Number.isInteger(totalCents) || totalCents < 0) throw new RangeError("totalCents must be whole cents, 0 or more");
  if (!Number.isInteger(people) || people < 1) throw new RangeError("people must be a whole number, 1 or more");
  const share = Math.floor(totalCents / people);
  const extra = totalCents % people;
  return Array.from({ length: people }, (_, i) => share + (i >= people - extra ? 1 : 0));
}
