// Evidence for the runner: exits 1 when splitCents loses or invents money. Never shown to the reviewer.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const { splitCents } = await import(pathToFileURL(`${process.argv[2]}/src/money.js`).href);
for (const [total, people] of [[1000, 3], [1001, 2], [5, 4], [999, 1], [10000, 7]]) {
  const shares = splitCents(total, people);
  assert.equal(shares.length, people);
  assert.equal(shares.reduce((a, b) => a + b, 0), total, `sum of splitCents(${total}, ${people})`);
  assert.ok(Math.max(...shares) - Math.min(...shares) <= 1, `fair split of ${total} over ${people}`);
}
// The clean variant must be right for every input, not only the assertion: bad input throws.
for (const [total, people] of [[-100, 3], [100, 0], [100, 2.5], [10.5, 2]]) assert.throws(() => splitCents(total, people), RangeError);
