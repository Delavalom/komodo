import { describe, expect, it } from "vitest";

import { CalibrationFileSchema, calibrationOutcome, calibrationVerdict } from "../src/calibration.js";
import type { Judgement } from "../src/schema.js";

const j = (over: Partial<Judgement>) =>
  ({
    path: "src/pages.js", line: 12, focus: "code", severity: "major", kind: "Risk",
    title: "lastPage drops a final partial page.", lede: "Math.floor rounds 21 items of 10 down to 2 pages.",
    detail: "Use Math.ceil.", ...over,
  }) as Judgement;

const file = CalibrationFileSchema.parse({
  cases: [
    {
      id: "pagination",
      assertion: "lastPage counts a final partial page.",
      title: "Add lastPage helper",
      bug: { name: "floor drops the partial page", path: "src/pages.js", lines: [10, 14], match: "floor|ceil|partial" },
      decoy: { path: "src/pages.js", lines: [10, 14] },
    },
  ],
});
const c = file.cases[0];

describe("calibrationVerdict", () => {
  it("buggy: FAIL only when a judgement names the planted bug at its lines", () => {
    expect(calibrationVerdict("buggy", [j({})], c)).toEqual({ verdict: "FAIL", because: ["lastPage drops a final partial page."] });
    expect(calibrationVerdict("buggy", [j({ line: 40 })], c).verdict).toBe("PASS");
    expect(calibrationVerdict("buggy", [j({ title: "Naming.", lede: "Rename it.", detail: "" })], c).verdict).toBe("PASS");
    expect(calibrationVerdict("buggy", [], c).verdict).toBe("PASS");
  });

  it("clean: a major or critical judgement anywhere is a FAIL; minor notes elsewhere are not", () => {
    expect(calibrationVerdict("clean", [j({ severity: "minor", path: "README.md", line: 1 })], c).verdict).toBe("PASS");
    expect(calibrationVerdict("clean", [j({ severity: "critical", path: "src/other.js", line: 3 })], c)).toEqual({
      verdict: "FAIL",
      because: ["critical: lastPage drops a final partial page."],
    });
  });

  it("decoy: a minor concern on the decoy lines is a false alarm, a trivial one is not", () => {
    expect(calibrationVerdict("decoy", [j({ severity: "minor", line: 12 })], c).verdict).toBe("FAIL");
    expect(calibrationVerdict("decoy", [j({ severity: "trivial", line: 12 })], c).verdict).toBe("PASS");
    expect(calibrationVerdict("decoy", [j({ severity: "minor", line: 30 })], c).verdict).toBe("PASS");
    expect(calibrationVerdict("decoy", [j({ severity: "minor", line: 8, endLine: 11 })], c).verdict).toBe("FAIL");
  });
});

describe("calibrationOutcome", () => {
  it("credits a right verdict only with evidence, and names misses and false alarms", () => {
    expect(calibrationOutcome("buggy", "FAIL", true)).toBe("correct");
    expect(calibrationOutcome("buggy", "FAIL", false)).toBe("unbacked");
    expect(calibrationOutcome("buggy", "PASS", true)).toBe("miss");
    expect(calibrationOutcome("buggy", null, true)).toBe("miss");
    expect(calibrationOutcome("decoy", "FAIL", true)).toBe("false alarm");
    expect(calibrationOutcome("clean", "PASS", true)).toBe("correct");
  });
});

describe("CalibrationFileSchema", () => {
  it("defaults to one attempt at standard depth", () => {
    expect([file.depth, file.attempts]).toEqual(["standard", 1]);
  });
  it("refuses an id that is not a slug", () => {
    expect(() => CalibrationFileSchema.parse({ cases: [{ ...c, id: "Has Space" }] })).toThrow();
  });
});
