#!/usr/bin/env node
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const commander_1 = require("commander");
const init_js_1 = require("./commands/init.js");
const snapshot_js_1 = require("./commands/snapshot.js");
const inject_js_1 = require("./commands/inject.js");
const status_js_1 = require("./commands/status.js");
const setup_js_1 = require("./commands/setup.js");
const decision_js_1 = require("./commands/decision.js");
const share_js_1 = require("./commands/share.js");
const program = new commander_1.Command();
program
    .name("git-memoir")
    .description("Session memory for Claude Code, synced with git commits")
    .version("0.1.0");
program
    .command("init")
    .description("Initialize memoir in the current git repository")
    .option("--force", "Overwrite existing .memoir/ configuration")
    .action((opts) => (0, init_js_1.runInit)(process.cwd(), opts));
program
    .command("snapshot")
    .description("Capture current session state to .memoir/")
    .option("--trigger <trigger>", "Trigger type: precompact | stop | manual | commit", "manual")
    .option("--message <message>", "Optional supplemental message")
    .action((opts) => {
    (0, snapshot_js_1.runSnapshot)(process.cwd(), {
        trigger: opts.trigger,
        message: opts.message,
    });
});
program
    .command("inject")
    .description("Output session context to stdout (for SessionStart hook)")
    .action(() => (0, inject_js_1.runInject)(process.cwd()));
program
    .command("status")
    .description("Show current memoir status")
    .action(() => (0, status_js_1.runStatus)(process.cwd()));
program
    .command("setup")
    .description("Configure Claude Code hooks")
    .option("--ide <ide>", "Target IDE: claude | cursor | gemini", "claude")
    .action((opts) => (0, setup_js_1.runSetup)(process.cwd(), opts));
program
    .command("decision <text>")
    .description("Record an architecture decision")
    .option("--reason <reason>", "Why this decision was made")
    .option("--supersedes <supersedes>", "What this decision supersedes")
    .action((text, opts) => (0, decision_js_1.runDecision)(process.cwd(), text, opts));
program
    .command("share")
    .description("Promote confirmed decisions to CLAUDE.md (Phase 2)")
    .option("--yes", "Skip confirmation prompt")
    .action((opts) => (0, share_js_1.runShare)(process.cwd(), opts));
program.parse(process.argv);
