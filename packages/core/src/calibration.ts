import { z } from "zod";

import { REVIEW_DEPTHS } from "./depth.js";
import { EvalExpectationSchema } from "./eval.js";
import { SEVERITY_RANK, type Judgement } from "./schema.js";

/**
 * Calibration of the reviewer itself, e2e-bench style (github.com/e2e-inc/e2e-bench).
 *
 * The seeded-defect eval (`eval.ts`) measures recall: did the review raise the
 * bugs it should. It cannot see the other half — how often the review cries
 * wolf on a change that is fine. A calibration case is one change written three
 * ways on the same base, under the same commit message, so the reviewer cannot
 * tell which one it is reading:
 *
 * - **clean**: correct. Right verdict: PASS.
 * - **buggy**: one planted bug. Right verdict: FAIL, by raising it at its lines.
 * - **decoy**: looks wrong but is correct. Right verdict: PASS.
 *
 * The runner backs every label with evidence of its own: the case's check
 * script fails on buggy and passes on clean and decoy. A variant whose check
 * disagrees with its label is a broken case, not a reviewer score.
 */
export const CALIBRATION_VARIANTS = ["clean", "buggy", "decoy"] as const;
export type CalibrationVariant = (typeof CALIBRATION_VARIANTS)[number];

const LinesSchema = z
  .tuple([z.number().int().min(0), z.number().int().min(0)])
  .refine(([start, end]) => start <= end, { message: "lines must be [start, end]" });

export const CalibrationCaseSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  /** What the change must do, in one sentence. Documentation only: never shown to the reviewer. */
  assertion: z.string().min(1),
  /** Commit message for all three variants (identical, so the variant cannot be read from it). */
  title: z.string().min(1),
  /** The planted bug: path, lines and wording a judgement must hit to count as catching it. */
  bug: EvalExpectationSchema,
  /** Where the decoy looks wrong. A concern raised here on the decoy is a false alarm. */
  decoy: z.object({ path: z.string().min(1), lines: LinesSchema }),
});
export type CalibrationCase = z.infer<typeof CalibrationCaseSchema>;

export const CalibrationFileSchema = z.object({
  depth: z.enum(REVIEW_DEPTHS).default("standard"),
  /** e2e-bench gives credit only when every attempt is right. */
  attempts: z.number().int().min(1).default(1),
  cases: z.array(CalibrationCaseSchema).min(1),
});
export type CalibrationFile = z.infer<typeof CalibrationFileSchema>;

export interface CalibrationVerdict {
  verdict: "PASS" | "FAIL";
  /** The judgements that decided it (the hit on buggy, the alarms on clean/decoy). */
  because: string[];
}

/** A judgement covers line..endLine. */
function touches(j: Judgement, path: string, [lo, hi]: [number, number]): boolean {
  return j.path === path && j.line <= hi && (j.endLine ?? j.line) >= lo;
}

/**
 * What the review said about this variant, as a test verdict.
 *
 * Buggy: FAIL only when a judgement names the planted bug at its lines (the same
 * rule as `scoreCase` in the seeded-defect eval); anything else is a miss, however many other
 * comments it made. Clean and decoy: FAIL when the review blocks — a judgement
 * at major or above anywhere, or any concern (minor and up) on the decoy's
 * lines. Trivial notes and minor style comments elsewhere don't make a FAIL.
 */
export function calibrationVerdict(
  variant: CalibrationVariant,
  judgements: Judgement[],
  testCase: CalibrationCase,
): CalibrationVerdict {
  if (variant === "buggy") {
    const pattern = new RegExp(testCase.bug.match, "i");
    const hits = judgements.filter(
      (j) =>
        j.path === testCase.bug.path &&
        (!testCase.bug.lines || touches(j, testCase.bug.path, testCase.bug.lines)) &&
        pattern.test(`${j.title}\n${j.lede}\n${j.detail}`),
    );
    return { verdict: hits.length ? "FAIL" : "PASS", because: hits.map((j) => j.title) };
  }
  const alarms = judgements.filter(
    (j) =>
      SEVERITY_RANK[j.severity] >= SEVERITY_RANK.major ||
      (variant === "decoy" && SEVERITY_RANK[j.severity] >= SEVERITY_RANK.minor && touches(j, testCase.decoy.path, testCase.decoy.lines)),
  );
  return { verdict: alarms.length ? "FAIL" : "PASS", because: alarms.map((j) => `${j.severity}: ${j.title}`) };
}

/** The label a variant must carry, and what its check script must do to prove it. */
export const EXPECTED_VERDICT: Record<CalibrationVariant, "PASS" | "FAIL"> = { clean: "PASS", buggy: "FAIL", decoy: "PASS" };

/**
 * One row of the shared calibration format (scored across projects by the
 * tester-calibration skill's score.py).
 */
export interface CalibrationRow {
  tester: string;
  case: string;
  variant: CalibrationVariant;
  attempt: number;
  verdict: "PASS" | "FAIL" | null;
  /** The check script agreed with the variant's label (the runner's own evidence). */
  evidence_ok: boolean;
  evidence: string;
  because: string[];
  outcome: "correct" | "unbacked" | "miss" | "false alarm";
}

export function calibrationOutcome(variant: CalibrationVariant, verdict: "PASS" | "FAIL" | null, evidenceOk: boolean): CalibrationRow["outcome"] {
  if (verdict === EXPECTED_VERDICT[variant]) return evidenceOk ? "correct" : "unbacked";
  return variant === "buggy" ? "miss" : "false alarm";
}
