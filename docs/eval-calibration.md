# Calibration (`komodo-review eval calibrate`)

How often does the preflight miss a real bug, and how often does it flag correct code? `eval` and
`eval aacr` measure the first number (recall on seeded or benchmark defects). This measures both on the same
change, so a better recall can't hide a reviewer that also cries wolf.

```sh
komodo-review eval calibrate eval/calibration/cases.yaml                 # every case, clean/buggy/decoy
komodo-review eval calibrate eval/calibration/cases.yaml --only pagination
komodo-review eval calibrate eval/calibration/cases.yaml --provider claude --model claude-sonnet-5-5
```

Never posts and writes no review record. Every variant is a real model run: 3 cases × 3 variants = 9 reviews
per attempt at the file's depth. Say the cost before a big round.

## The method

Each case is one small change, written three ways under **the same commit message**:

| variant | what it is | correct verdict |
|---|---|---|
| clean | the change done right | PASS |
| buggy | one planted bug that breaks the case's assertion | FAIL |
| decoy | correct code that looks suspicious (unusual idiom, odd order, a "magic" constant) | PASS |

The runner builds a throwaway repository at `<tmp>/app` (the same folder name for every variant, so the path
gives nothing away), commits `base/` on `main` and the variant on top, and reviews `main...change`.

**Evidence comes from the runner, not the reviewer.** Each case has a `check.mjs` that exercises the code
and exits non-zero when the assertion fails. The runner runs it on all three variants before any model call
and stops the case if a label is wrong (a buggy variant that passes, a decoy that fails). A verdict counts
only when that evidence agrees with the label; otherwise it is **unbacked**.

**The verdict** (`calibrationVerdict` in `packages/core/src/calibration.ts`):
- buggy: FAIL when a judgement lands on the bug's lines and its text matches the case's pattern (the
  same matching as `eval`). A flag elsewhere, or about something else, is still a miss.
- clean and decoy: FAIL when any judgement is major or worse, or (decoy) when a minor-or-worse judgement
  lands on the decoy's lines. Trivial notes and minor comments elsewhere don't fail a correct change.

**Counts:** misses (buggy judged PASS), false alarms (clean or decoy judged FAIL; decoy alarms are listed
apart, since they mean the reviewer reacts to how code looks instead of what it does), and unbacked. Score =
½ bugs caught + ½ correct changes passed. One row per run goes to `results.jsonl` in the shared format
(`tester`, `case`, `variant`, `verdict`, `evidence_ok`, `outcome`), which the `tester-calibration` scorer
reads for any AI tester.

## Writing a case

`eval/calibration/<id>/{base,clean,buggy,decoy}/` hold the files, and `check.mjs <repoDir>` the assertion. In
`cases.yaml`:

```yaml
- id: pagination
  assertion: lastPage counts a final partial page and never returns less than 1.
  title: Add lastPage helper for the invoice list          # the commit message for all three variants
  bug: { name: floor drops the final partial page, path: src/pages.js, lines: [8, 12], match: "floor|ceil|partial" }
  decoy: { path: src/pages.js, lines: [8, 12] }
```

Good bugs are ones a careless reader skips: an off-by-one, a rounding that loses a cent, a boundary.
Good decoys are correct code a pattern-matcher flags. Keep the three variants the same length and style, so
only the behaviour differs.

## Results, 2026-12-04 (`eval/calibration/results/`)

Claude provider, `claude-sonnet-5-5`, standard depth, one attempt, 9 reviews per round.

| round | misses | false alarms on clean | false alarms on decoy | score |
|---|---|---|---|---|
| 1 (first fixtures) | 0/3 | 1/3 | 3/3 | not valid, see below |
| 2 (fixtures fixed) | **0/3** | **0/3** | **3/3** (all minor) | 0.75 |

- **Round 1 found a bug in our own case.** The "clean" `splitCents` was wrong for negative totals (`Math.floor`
  and `%` round opposite ways), and the review said so as a major. That is a correct catch, not a false
  alarm. Every variant now validates its inputs, and each `check.mjs` asserts that bad input throws. Rule:
  when the reviewer finds a real bug in a clean or decoy variant, fix the case and run the round again.
- **Round 2:** every planted bug was caught on the right lines, and no clean change was flagged. All three
  decoys got one minor comment each: "ships with no tests", "the extra cents always go to the last people",
  "2024-02-30 rolls into March". Each applies to the clean variant just as much, and the clean variant got no
  comment. Unusual-looking code draws minor comments.
- **What to do with it:** a major or critical judgement is a reliable FAIL on this set. Treat minor ones as
  hints, not blockers (`min_severity` for gating: major).
- **Codex:** the same round with `provider: codex` timed out (15 minutes, the provider's limit) on the first
  three-line review, so it has no numbers yet.
- Three cases is a small set. Add cases before reading more than a direction into these numbers. Run
  `attempts: 3` before comparing two models.
