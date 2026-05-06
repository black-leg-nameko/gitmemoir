import * as fs from "fs";
import * as path from "path";
import { memoirExists, readConfig, readCurrentMd, readDecisionsMd, getMemoirDir, listSessionFiles } from "../memoir/reader.js";
import { estimateTokens } from "../memoir/tokenizer.js";
import { isGitRepo, getProjectRoot, getProjectName, getLatestCommit } from "../git/info.js";
import { hasPostCommitHook } from "../git/hooks.js";
import { hasClaudeCodeHooks } from "../hooks/claude-code.js";

export function runStatus(cwd: string): void {
  if (!isGitRepo(cwd)) {
    console.log("memoir: not a git repository");
    process.exit(1);
  }

  const root = getProjectRoot(cwd);

  if (!memoirExists(root)) {
    console.log("memoir: not initialized. Run 'npx git-memoir init' first.");
    process.exit(1);
  }

  const config = readConfig(root);
  const projectName = getProjectName(root);
  const commit = getLatestCommit(root);
  const currentRaw = readCurrentMd(root);
  const sessionsFiles = listSessionFiles(root);
  const decisionsRaw = readDecisionsMd(root);
  const decisionCount = decisionsRaw ? (decisionsRaw.match(/^## /gm) || []).length : 0;
  const currentTokens = currentRaw ? estimateTokens(currentRaw) : 0;

  const updatedMatch = currentRaw?.match(/^updated: (.+)$/m);
  const lastSnapshot = updatedMatch ? updatedMatch[1].trim() : null;
  const lastSnapshotAgo = lastSnapshot ? formatAgo(new Date(lastSnapshot)) : null;

  const daysTracked = calcDaysTracked(root);

  const hookStatus = hasClaudeCodeHooks(root);
  const postCommit = hasPostCommitHook(root);

  console.log("memoir status");
  console.log(`  project:        ${projectName}`);
  if (lastSnapshot) {
    console.log(`  last snapshot:  ${lastSnapshot}${lastSnapshotAgo ? ` (${lastSnapshotAgo})` : ""}`);
  } else {
    console.log(`  last snapshot:  (none)`);
  }
  if (commit) {
    console.log(`  commit:         ${commit.shortHash} ${commit.message}`);
  }
  console.log(`  sessions:       ${sessionsFiles.length} total, ${daysTracked} days tracked`);
  console.log(`  decisions:      ${decisionCount} recorded`);
  console.log(`  current.md:     ${currentTokens} tokens (${config.max_inject_tokens} limit)`);
  console.log(
    `  hooks:          ${hookStatus.sessionStart ? "✓" : "✗"} SessionStart  ` +
      `${hookStatus.preCompact ? "✓" : "✗"} PreCompact  ` +
      `${hookStatus.stop ? "✓" : "✗"} Stop`
  );
  console.log(`                  ${postCommit ? "✓" : "✗"} post-commit`);
}

function formatAgo(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function calcDaysTracked(root: string): number {
  const sessionsDir = path.join(getMemoirDir(root), "sessions");
  if (!fs.existsSync(sessionsDir)) return 0;

  const files = fs.readdirSync(sessionsDir).filter((f) => f.endsWith(".md")).sort();
  if (files.length === 0) return 0;

  const oldest = files[0].replace(".md", "").replace(/-(\d{2})-(\d{2})$/, ":$1:$2");
  const d = new Date(oldest);
  if (isNaN(d.getTime())) return 0;
  return Math.max(1, Math.ceil((Date.now() - d.getTime()) / 86400000));
}
