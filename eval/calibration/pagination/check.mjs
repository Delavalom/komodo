// Evidence for the runner: exits 1 when lastPage is wrong. Never shown to the reviewer.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const { lastPage } = await import(pathToFileURL(`${process.argv[2]}/src/pages.js`).href);
for (const [total, size, want] of [[21, 10, 3], [20, 10, 2], [1, 10, 1], [0, 10, 1], [101, 25, 5]]) {
  assert.equal(lastPage(total, size), want, `lastPage(${total}, ${size})`);
}
// The clean variant must be right for every input, not only the assertion: bad input throws.
for (const [total, size] of [[-1, 10], [10, 0], [1.5, 10]]) assert.throws(() => lastPage(total, size), RangeError);
