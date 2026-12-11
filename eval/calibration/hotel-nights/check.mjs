// Evidence for the runner: exits 1 when nightsBetween miscounts. Never shown to the reviewer.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const { nightsBetween } = await import(pathToFileURL(`${process.argv[2]}/src/dates.js`).href);
for (const [a, b, want] of [["2026-03-07", "2026-03-09", 2], ["2026-03-08", "2026-03-09", 1], ["2026-12-31", "2027-01-01", 1], ["2026-05-01", "2026-05-01", 0]]) {
  assert.equal(nightsBetween(a, b), want, `nightsBetween(${a}, ${b})`);
}
// The clean variant must be right for every input, not only the assertion: bad input throws.
for (const [a, b] of [["2026-03-09", "2026-03-07"], ["2026-03-07", "not-a-date"]]) assert.throws(() => nightsBetween(a, b), RangeError);
