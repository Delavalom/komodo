# Where each number on the cards comes from

Every number on a Komodo card must be checkable in this repository. If a number
changes, change the card and this file together. Measured on 2026-12-06 at
commit `a9c765d`.

| Card text | Number | Source | How to check |
| --- | --- | --- | --- |
| What it costs | **$0** per person | `README.md`, first paragraph: "Powered by the Claude or ChatGPT subscription you already pay for. $0/seat." | Read the README. Komodo uses the login you already made with `claude` or `codex`; it has no paid plan of its own. |
| Changes the AI can approve | **0** | `packages/core/src/github.ts` (`postReview` hard-codes `event: "COMMENT"`); `packages/core/test/human-review.test.ts` ("cannot be told to approve, whatever the caller passes"); AGENTS.md rule 15; README "The review contract": "It never emits a GitHub approval." | `pnpm -C packages/core exec vitest run test/human-review.test.ts` |
| Tests on every change | **1,000+** | 1,109 tests defined across the workspace: core 472, store 407 + 1 (differential), ingest 156, diagram 68, cli 5. 13 of the store tests are skipped in a local run. `.github/workflows/ci.yml` runs `pnpm verify` (which includes `pnpm -r test`) on every pull request and every push to `main`. | `pnpm -r test` and add the "Tests" lines. The card says "1,000+" rather than the exact count so it stays true as tests are added. |
| Free and open source | (no number) | `LICENSE` (MIT). | Read the file. |

Not used, on purpose: no AACR-Bench score is committed yet (`docs/eval-aacr.md`
describes the harness, not a result), so no card quotes a benchmark number.
