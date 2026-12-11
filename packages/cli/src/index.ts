#!/usr/bin/env node
import { Command } from "commander";
import { diffCommand } from "./commands/diff.js";
import { evalCommand } from "./commands/eval.js";
import { evalAacrCommand, evalAacrCompareCommand, evalAacrScoreCommand } from "./commands/eval-aacr.js";
import { evalCalibrateCommand } from "./commands/eval-calibrate.js";
import { initCommand } from "./commands/init.js";
import { prCommand } from "./commands/pr.js";
import { promptCommand } from "./commands/prompt.js";
import { devCommand, serveCommand } from "./commands/serve.js";
import { validateCommand } from "./commands/validate.js";
import { configCommand } from "./commands/config.js";
import { contextCommand } from "./commands/context.js";
import { doctorCommand } from "./commands/doctor.js";
import { checkoutCommand } from "./commands/checkout.js";
import { claimCommand } from "./commands/claim.js";
import { loginCommand } from "./commands/login.js";
import { pushCommand } from "./commands/push.js";
import { submitCommand } from "./commands/submit.js";
import { cliVersion } from "./web.js";

const program = new Command();

program
  .name("komodo-review")
  .description("🦎 AI code review on your own Claude or ChatGPT subscription")
  .version(cliVersion())
  // Root flags only before the subcommand, so `eval aacr --version v2` reaches
  // the harness instead of printing the CLI's version.
  .enablePositionalOptions();

program
  .command("init")
  .description("Detect your AI subscription + GitHub auth and write komodo.yaml")
  .option("-f, --force", "overwrite an existing komodo.yaml", false)
  .action(initCommand);

program
  .command("pr")
  .argument("<ref>", "PR URL, owner/repo#123, or a number (inside a repo clone)")
  .description("Review a pull request and post the review to GitHub")
  .option("--local-only", "do not post to GitHub; just write the local review record", false)
  .option("--provider <name>", "claude | codex (default: from komodo.yaml / auto-detect)")
  .option("--model <model>", "model override passed to the provider")
  .option("--depth <depth>", "standard | deep | thorough (default: the depth rules in komodo.yaml)")
  .option("--no-ui", "do not print the local UI hint")
  .action(prCommand);

const evalCmd = program
  .command("eval")
  .argument("<file>", "eval YAML, e.g. eval/playground.yaml — or `aacr` for the AACR-Bench harness")
  .description("Run seeded pull requests at each review depth and report which known defects were raised")
  .option("--provider <name>", "claude | codex (default: from komodo.yaml / auto-detect)")
  .option("--model <model>", "model override passed to the provider")
  .option(
    "--experiment <name>",
    "turn on a reviewer experiment for this eval only (repeatable or comma-separated); known: grouping, pin, reflect",
    (name: string, previous: string[] = []) => [...previous, ...name.split(",").map((s) => s.trim()).filter(Boolean)],
  )
  .action(evalCommand);

const aacrCmd = evalCmd
  .command("aacr")
  .description("Score the AI preflight against AACR-Bench with the benchmark's own metric (never posts)")
  .option("--version <v>", "dataset version: v1 | v2", "v2")
  .option("--limit <n>", "instances to run, after the seeded shuffle (default: all)")
  .option("--seed <n>", "shuffle seed, as the official converter's --seed", "42")
  .option("--stratify <by>", "language: take languages in turn after the shuffle")
  .option("--reviewer <name>", "komodo | ocr", "komodo")
  .option("--ocr-mode <mode>", "delegate | managed (ocr reviewer only)")
  .option("--model <model>", "reviewer model", "claude-sonnet-5-5")
  .option("--judge-model <model>", "judge model", "claude-sonnet-5-5")
  .option("--depth <depth>", "standard | deep | thorough (komodo reviewer)", "standard")
  .option("--profile <profile>", "chill | assertive (komodo reviewer; default: Komodo's default)")
  .option("--min-severity <severity>", "critical | major | minor | trivial (komodo reviewer; default: Komodo's default)")
  .option("--experiment <names>", "comma-separated eval-only experiments passed to the passes")
  .option("--run-id <name>", "run directory name (default: derived from the options, so --resume finds it)")
  .option("--concurrency <n>", "instances reviewed at once", "2")
  .option("--resume", "continue a run, skipping instances that already have a result", false)
  .option("--preview", "prepare repositories and build diffs only; no model calls", false)
  .option("--no-score", "review only; score later with `eval aacr score`")
  .option("--cache-dir <dir>", "dataset and clone cache (default ~/.cache/komodo/aacr)")
  .option("--out <dir>", "results root (default .komodo/eval/aacr)")
  .action(evalAacrCommand);

aacrCmd
  .command("score")
  .argument("<run-dir>", "a run directory under .komodo/eval/aacr")
  .description("Re-judge and re-score saved results without reviewing again (cached judge answers are free)")
  .option("--judge-model <model>", "judge model", "claude-sonnet-5-5")
  .option("--only-focus <list>", "score only comments whose recorded focus is in this comma-separated list, e.g. code")
  .option("--min-severity <severity>", "score only comments at or above this recorded severity")
  .action(evalAacrScoreCommand);

aacrCmd
  .command("compare")
  .argument("<run-dirs...>", "scored run directories")
  .description("Print reviewer, experiments, n, precision, recall, F1, tokens, seconds and cost per run")
  .action(evalAacrCompareCommand);

evalCmd
  .command("calibrate")
  .argument("<file>", "calibration YAML, e.g. eval/calibration/cases.yaml")
  .description("Count misses and false alarms: review clean, buggy and decoy versions of each change (never posts)")
  .option("--provider <name>", "claude | codex (default: from komodo.yaml / auto-detect)")
  .option("--model <model>", "model override passed to the provider")
  .option("--only <ids>", "comma-separated case ids to run")
  .option("--out <dir>", "where results.jsonl goes (default: .komodo/eval/calibration/<date>)")
  .action(evalCalibrateCommand);

program
  .command("dev")
  .description("Start the review queue locally — store, ingester and UI in one command")
  .option("-p, --port <port>", "port", "4400")
  .option("--db <path>", "database file (default .komodo/komodo.db)")
  .option("--interval <seconds>", "seconds between GitHub polls", "60")
  .option("--no-poll", "serve the UI without polling GitHub")
  .option("--no-seed", "start empty instead of seeding a sample queue")
  .option("--post", "post reviews back to GitHub", false)
  .option("--provider <name>", "claude | codex | openrouter")
  .option("--no-checkout", "review diffs only, without fetching a working tree")
  .option("--repo-cache <dir>", "where working trees are kept (default .komodo/repos)")
  .action(devCommand);

program
  .command("serve")
  .description("Run the review queue as a long-lived service for a team")
  .option("-p, --port <port>", "port", "4400")
  .option("--db <path>", "database file (default .komodo/komodo.db)")
  .option("--interval <seconds>", "seconds between GitHub polls", "60")
  .option("--no-poll", "serve the UI without polling GitHub")
  .option("--seed", "seed a sample queue when the store is empty", false)
  .option("--post", "post reviews back to GitHub", false)
  .option("--provider <name>", "claude | codex | openrouter")
  .option("--no-checkout", "review diffs only, without fetching a working tree")
  .option("--repo-cache <dir>", "where working trees are kept (default .komodo/repos)")
  .action(serveCommand);

program
  .command("diff")
  .description("Output annotated diff JSON for the current branch (used by the skill)")
  .option("--base <branch>", "base branch to diff against (default: auto-detect)")
  .action(diffCommand);

program
  .command("prompt")
  .description("Print the review prompt for the current branch (used by the skill)")
  .option("--base <branch>", "base branch to diff against (default: auto-detect)")
  .option("--json", "print { prompt, schema } for a caller with a structured channel", false)
  .action(promptCommand);

program
  .command("validate")
  .argument("<path>", "Path to a ReviewRecord JSON file to validate and save")
  .description("Validate a review record and save it to .komodo/reviews/")
  .action(validateCommand);

program
  .command("push")
  .argument("<record>", "review record JSON saved by komodo-review validate")
  .description("Send a locally produced review to a team's Komodo deployment")
  .option("--pr <ref>", "pull request the review belongs to, e.g. owner/repo#123")
  .option("--host <url>", "deployment URL (default: the saved login)")
  .option("--api-key <key>", "API key for --host")
  .action(pushCommand);

program
  .command("config")
  .description("Print the resolved komodo.yaml configuration")
  .action(configCommand);

program
  .command("context")
  .description("Inspect the shared context sources configured in komodo.yaml")
  .option("--repo <owner/name>", "check what would apply to this repository")
  .option("--paths <a,b,c>", "changed paths to test glob-scoped documents against")
  .action(contextCommand);

program
  .command("doctor")
  .argument("[provider]", "provider to diagnose", "claude")
  .description("Verify the provider launcher, proxy, authentication, and SDK session")
  .action(doctorCommand);

program
  .command("login")
  .description("Save a Komodo deployment and API key for claim and submit")
  .option("--host <url>", "deployment URL, e.g. http://localhost:4400")
  .option("--api-key <key>", "API key minted under Settings → API Keys")
  .option("--forget", "delete the saved host and key", false)
  .action(loginCommand);

program
  .command("claim")
  .description("Claim one queued review for the current interactive agent session")
  .option("--host <url>", "Komodo deployment to claim from (default: the saved login)")
  .option("--api-key <key>", "API key for --host")
  .option("--db <path>", "local Komodo database (default .komodo/komodo.db)")
  .option("--out <path>", "claim context JSON path")
  .option("--checkout", "check out the claimed head in this directory", false)
  .option("--json", "print the claim as one line of JSON", false)
  .action(claimCommand);

program
  .command("checkout")
  .argument("<claim>", "claim context JSON from komodo-review claim")
  .description("Check out a claimed head in this directory, after a refusal or to resume")
  .option("--json", "print the claim as one line of JSON", false)
  .action(checkoutCommand);

program
  .command("submit")
  .argument("<claim>", "claim context JSON from komodo-review claim")
  .argument("<result>", "ReviewResult JSON written by the interactive agent, or - for standard input")
  .description("Validate an interactive review and complete its Komodo job")
  .option("--base <branch>", "base branch to diff against (default: auto-detect)")
  .option("--api-key <key>", "API key, when the claim names a remote deployment")
  .option("--json", "print the outcome as one line of JSON", false)
  .action(submitCommand);

program.parseAsync().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
