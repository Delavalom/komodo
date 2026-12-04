import { execFileSync } from "node:child_process";
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import pc from "picocolors";
import { parse } from "yaml";

import {
  CALIBRATION_VARIANTS,
  CalibrationFileSchema,
  calibrationOutcome,
  calibrationVerdict,
  createProvider,
  EXPECTED_VERDICT,
  loadConfig,
  runLocalReview,
  type CalibrationRow,
} from "@komodo/core";

/** Fixed identity and dates: the three variants' commits differ only in their files. */
const GIT_ENV = {
  GIT_AUTHOR_NAME: "dev",
  GIT_AUTHOR_EMAIL: "dev@example.com",
  GIT_COMMITTER_NAME: "dev",
  GIT_COMMITTER_EMAIL: "dev@example.com",
  GIT_AUTHOR_DATE: "2026-01-05T10:00:00Z",
  GIT_COMMITTER_DATE: "2026-01-05T10:00:00Z",
};

function git(cwd: string, args: string[]): void {
  execFileSync("git", args, { cwd, env: { ...process.env, ...GIT_ENV }, stdio: "ignore" });
}

/**
 * A throwaway repository at `<tmp>/app`: base files on `main`, the variant's
 * files committed on top. The folder is named `app` for every variant, so the
 * name the reviewer sees says nothing about which variant it is.
 */
function buildVariant(caseDir: string, variant: string, title: string): { root: string; repo: string } {
  const root = mkdtempSync(join(tmpdir(), "komodo-calibrate-"));
  const repo = join(root, "app");
  mkdirSync(repo);
  git(repo, ["init", "-q", "-b", "main"]);
  cpSync(join(caseDir, "base"), repo, { recursive: true });
  git(repo, ["add", "-A"]);
  git(repo, ["commit", "-q", "-m", "Initial commit"]);
  git(repo, ["checkout", "-q", "-b", "change"]);
  cpSync(join(caseDir, variant), repo, { recursive: true });
  git(repo, ["add", "-A"]);
  git(repo, ["commit", "-q", "-m", title]);
  return { root, repo };
}

/** The runner's own evidence: the case's check script, run against the variant. Exit 0 = the code is right. */
function runCheck(caseDir: string, repo: string): { passed: boolean; output: string } {
  try {
    execFileSync(process.execPath, [join(caseDir, "check.mjs"), repo], { stdio: "pipe" });
    return { passed: true, output: "check passed" };
  } catch (err) {
    const e = err as { stderr?: Buffer };
    const first = e.stderr?.toString().split("\n").find((l) => l.includes("AssertionError") || l.includes("Error")) ?? "check failed";
    return { passed: false, output: first.trim().slice(0, 200) };
  }
}

/**
 * Calibrates the preflight on clean / buggy / decoy variants of each case and
 * writes one row per run to `results.jsonl` in the shared calibration format.
 *
 * Never posts and writes no review record: `runLocalReview` reviews a local
 * range only. A variant whose check script disagrees with its label stops the
 * case before any model run, since its score would mean nothing.
 */
export async function evalCalibrateCommand(
  file: string,
  opts: { provider?: string; model?: string; out?: string; only?: string },
): Promise<void> {
  const path = resolve(file);
  const spec = CalibrationFileSchema.parse(parse(readFileSync(path, "utf8")));
  const { config } = loadConfig();
  if (opts.model) config.model = opts.model;
  const provider = createProvider(config, opts.provider);
  const outDir = resolve(opts.out ?? join(".komodo", "eval", "calibration", new Date().toISOString().slice(0, 10)));
  mkdirSync(outDir, { recursive: true });
  const results = join(outDir, "results.jsonl");
  const tester = `komodo:${spec.depth}:${config.model}`;
  const only = opts.only?.split(",");
  const rows: CalibrationRow[] = [];

  for (const testCase of spec.cases.filter((c) => !only || only.includes(c.id))) {
    const caseDir = join(dirname(path), testCase.id);
    // Evidence first, for free: every label must be proven before quota is spent.
    const evidence = Object.fromEntries(
      CALIBRATION_VARIANTS.map((variant) => {
        const built = buildVariant(caseDir, variant, testCase.title);
        try {
          return [variant, runCheck(caseDir, built.repo)];
        } finally {
          rmSync(built.root, { recursive: true, force: true });
        }
      }),
    ) as Record<(typeof CALIBRATION_VARIANTS)[number], { passed: boolean; output: string }>;
    const broken = CALIBRATION_VARIANTS.filter((v) => evidence[v].passed !== (EXPECTED_VERDICT[v] === "PASS"));
    if (broken.length) {
      console.log(pc.red(`✗ ${testCase.id}: check script disagrees with ${broken.join(", ")}; fix the case`));
      process.exitCode = 1;
      continue;
    }
    for (let attempt = 1; attempt <= spec.attempts; attempt++) {
      for (const variant of CALIBRATION_VARIANTS) {
        console.log(pc.dim(`• ${testCase.id} ${variant} (attempt ${attempt})…`));
        const built = buildVariant(caseDir, variant, testCase.title);
        try {
          const out = await runLocalReview({
            repoDir: built.repo,
            base: "main",
            head: "change",
            provider,
            config,
            onProgress: (m) => console.log(pc.dim(`    ${m}`)),
            depthRequest: { depth: spec.depth, by: "eval" },
          });
          const v = calibrationVerdict(variant, out.result.judgements, testCase);
          const evidenceOk = evidence[variant].passed === (EXPECTED_VERDICT[variant] === "PASS");
          const row: CalibrationRow = {
            tester,
            case: testCase.id,
            variant,
            attempt,
            verdict: v.verdict,
            evidence_ok: evidenceOk,
            evidence: evidence[variant].output,
            because: v.because,
            outcome: calibrationOutcome(variant, v.verdict, evidenceOk),
          };
          rows.push(row);
          appendFileSync(results, `${JSON.stringify({ ...row, judgements: out.result.judgements.map((j) => `${j.severity} ${j.path}:${j.line} ${j.title}`) })}\n`);
          const color = row.outcome === "correct" ? pc.green : pc.yellow;
          console.log(color(`    ${row.verdict} (${row.outcome})${v.because.length ? `: ${v.because.join(" | ")}` : ""}`));
        } catch (err) {
          console.log(pc.yellow(`    failed: ${err instanceof Error ? err.message : String(err)}`));
          process.exitCode = 1;
        } finally {
          rmSync(built.root, { recursive: true, force: true });
        }
      }
    }
  }

  const buggy = rows.filter((r) => r.variant === "buggy");
  const passing = rows.filter((r) => r.variant !== "buggy");
  const misses = buggy.filter((r) => r.outcome === "miss").length;
  const alarms = passing.filter((r) => r.outcome === "false alarm").length;
  console.log(
    `\n${tester}: misses ${misses}/${buggy.length}, false alarms ${alarms}/${passing.length} ` +
      `(decoy ${passing.filter((r) => r.variant === "decoy" && r.outcome === "false alarm").length}) → ${results}`,
  );
}
