#!/usr/bin/env node
import { Command } from "commander";
import { runInit } from "./commands/init.js";
import { runSnapshot } from "./commands/snapshot.js";
import { runInject } from "./commands/inject.js";
import { runStatus } from "./commands/status.js";
import { runSetup } from "./commands/setup.js";
import { runDecision } from "./commands/decision.js";
import { runShare } from "./commands/share.js";
import type { SnapshotTrigger } from "./types.js";

const VALID_TRIGGERS: readonly SnapshotTrigger[] = ["precompact", "stop", "manual", "commit"];

const program = new Command();

program
  .name("git-memoir")
  .description("Session memory for Claude Code, synced with git commits")
  .version("0.1.0");

program
  .command("init")
  .description("Initialize memoir in the current git repository")
  .option("--force", "Overwrite existing .memoir/ configuration")
  .action((opts) => runInit(process.cwd(), opts));

program
  .command("snapshot")
  .description("Capture current session state to .memoir/")
  .option("--trigger <trigger>", "Trigger type: precompact | stop | manual | commit", "manual")
  .option("--message <message>", "Optional supplemental message")
  .action((opts) => {
    // TypeScript's `as` cast is erased at runtime — validate explicitly.
    if (!VALID_TRIGGERS.includes(opts.trigger as SnapshotTrigger)) {
      console.error(
        `memoir: error: invalid trigger '${opts.trigger}'. ` +
          `Must be one of: ${VALID_TRIGGERS.join(", ")}`
      );
      process.exit(1);
    }
    runSnapshot(process.cwd(), {
      trigger: opts.trigger as SnapshotTrigger,
      message: opts.message,
    });
  });

program
  .command("inject")
  .description("Output session context to stdout (for SessionStart hook)")
  .action(() => runInject(process.cwd()));

program
  .command("status")
  .description("Show current memoir status")
  .action(() => runStatus(process.cwd()));

program
  .command("setup")
  .description("Configure Claude Code hooks")
  .option("--ide <ide>", "Target IDE: claude | cursor | gemini", "claude")
  .action((opts) => runSetup(process.cwd(), opts));

program
  .command("decision <text>")
  .description("Record an architecture decision")
  .option("--reason <reason>", "Why this decision was made")
  .option("--supersedes <supersedes>", "What this decision supersedes")
  .action((text, opts) => runDecision(process.cwd(), text, opts));

program
  .command("share")
  .description("Promote confirmed decisions to CLAUDE.md (Phase 2)")
  .option("--yes", "Skip confirmation prompt")
  .action((opts) => runShare(process.cwd(), opts));

program.parse(process.argv);
