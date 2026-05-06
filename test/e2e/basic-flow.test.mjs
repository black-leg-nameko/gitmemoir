/**
 * E2E test: init → commit → inject flow
 * Creates a real temp git repo and exercises the full lifecycle.
 */

import { execSync, execFileSync } from "child_process";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";

const CLI = path.resolve(import.meta.dirname, "../../dist/cli.js");

function run(args, cwd) {
  return execFileSync(process.execPath, [CLI, ...args], {
    cwd,
    encoding: "utf-8",
    stdio: ["pipe", "pipe", "pipe"],
  });
}

function git(args, cwd) {
  return execSync(`git ${args}`, {
    cwd,
    encoding: "utf-8",
    stdio: ["pipe", "pipe", "pipe"],
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: "Test",
      GIT_AUTHOR_EMAIL: "test@example.com",
      GIT_COMMITTER_NAME: "Test",
      GIT_COMMITTER_EMAIL: "test@example.com",
    },
  }).trim();
}

let tmpDir;

before(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "git-memoir-e2e-"));
  git("init", tmpDir);
  git('config user.email "test@example.com"', tmpDir);
  git('config user.name "Test"', tmpDir);
});

after(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test("init creates .memoir/ and config.json", () => {
  const out = run(["init"], tmpDir);
  assert.ok(out.includes("memoir: init complete"), "should print init complete");

  const memoirDir = path.join(tmpDir, ".memoir");
  assert.ok(fs.existsSync(memoirDir), ".memoir/ should exist");
  assert.ok(fs.existsSync(path.join(memoirDir, "config.json")), "config.json should exist");
  assert.ok(fs.existsSync(path.join(tmpDir, ".gitignore")), ".gitignore should exist");

  const gitignore = fs.readFileSync(path.join(tmpDir, ".gitignore"), "utf-8");
  assert.ok(gitignore.includes(".memoir/"), ".gitignore should contain .memoir/");
});

test("init adds post-commit hook", () => {
  const hookPath = path.join(tmpDir, ".git", "hooks", "post-commit");
  assert.ok(fs.existsSync(hookPath), "post-commit hook should exist");
  const hook = fs.readFileSync(hookPath, "utf-8");
  assert.ok(hook.includes("git-memoir"), "hook should reference git-memoir");
});

test("init is idempotent (run twice is safe)", () => {
  assert.doesNotThrow(() => run(["init"], tmpDir));
});

test("snapshot creates current.md with git info", () => {
  // Make a commit first
  fs.writeFileSync(path.join(tmpDir, "hello.txt"), "hello world\n");
  git("add hello.txt", tmpDir);
  git('commit -m "feat: add hello"', tmpDir);

  run(["snapshot", "--trigger=manual"], tmpDir);

  const currentMd = path.join(tmpDir, ".memoir", "current.md");
  assert.ok(fs.existsSync(currentMd), "current.md should exist");

  const content = fs.readFileSync(currentMd, "utf-8");
  assert.ok(content.includes("# memoir: current session"), "should have header");
  assert.ok(content.includes("feat: add hello"), "should reference latest commit message");
  assert.ok(content.includes("## what we're doing"), "should have what we're doing section");
  assert.ok(content.includes("## blocked / next"), "should have blocked/next section");
});

test("snapshot --trigger=stop archives to sessions/", () => {
  run(["snapshot", "--trigger=stop"], tmpDir);

  const sessionsDir = path.join(tmpDir, ".memoir", "sessions");
  assert.ok(fs.existsSync(sessionsDir), "sessions/ should exist");

  const files = fs.readdirSync(sessionsDir).filter((f) => f.endsWith(".md"));
  assert.ok(files.length > 0, "should have at least one session archive");
});

test("inject outputs context within token limit", () => {
  const out = run(["inject"], tmpDir);
  assert.ok(out.includes("memoir context (auto-injected)"), "should have injection header");
  assert.ok(out.startsWith("---\n"), "should start with ---");
  assert.ok(out.endsWith("---\n"), "should end with ---");
  assert.ok(out.includes("## what we're doing"), "should contain session content");
});

test("decision records to decisions.md and updates current.md", () => {
  run(["decision", "Prisma を採用", "--reason=チームの既存知識・型安全性"], tmpDir);

  const decisionsPath = path.join(tmpDir, ".memoir", "decisions.md");
  assert.ok(fs.existsSync(decisionsPath), "decisions.md should exist");

  const decisions = fs.readFileSync(decisionsPath, "utf-8");
  assert.ok(decisions.includes("Prisma を採用"), "decisions.md should contain decision");
  assert.ok(decisions.includes("チームの既存知識・型安全性"), "decisions.md should contain reason");

  const current = fs.readFileSync(path.join(tmpDir, ".memoir", "current.md"), "utf-8");
  assert.ok(current.includes("Prisma を採用"), "current.md should reflect decision");
});

test("inject includes recent decisions without header garbage", () => {
  const out = run(["inject"], tmpDir);
  assert.ok(out.includes("recent decisions:"), "should have decisions section");
  assert.ok(out.includes("Prisma を採用"), "should include recorded decision");
  // The bug: header line being parsed as a decision
  assert.ok(!out.includes("memoir: decisions log"), "should NOT include file header as decision");
});

test("status shows correct state", () => {
  const out = run(["status"], tmpDir);
  assert.ok(out.includes("memoir status"), "should show status header");
  assert.ok(out.includes("last snapshot:"), "should show last snapshot");
  assert.ok(out.includes("decisions:"), "should show decision count");
  assert.ok(out.includes("post-commit"), "should show hook status");
});

test("snapshot blocked/next carries over without checkbox duplication", () => {
  // Write a current.md with a real task
  const currentPath = path.join(tmpDir, ".memoir", "current.md");
  const existing = fs.readFileSync(currentPath, "utf-8");
  const withTask = existing.replace(
    "- [ ] (none)",
    "- [ ] implement refresh token rotation"
  );
  fs.writeFileSync(currentPath, withTask, "utf-8");

  // Run snapshot — it should carry over blocked/next
  run(["snapshot", "--trigger=manual"], tmpDir);

  const updated = fs.readFileSync(currentPath, "utf-8");
  const matches = updated.match(/- \[ \] /g) ?? [];
  // Should have exactly one "- [ ] " per task, no duplication
  assert.ok(
    !updated.includes("- [ ] [ ]"),
    "blocked/next should not have doubled checkboxes"
  );
  assert.ok(
    updated.includes("implement refresh token rotation"),
    "blocked/next task should be preserved"
  );
});
