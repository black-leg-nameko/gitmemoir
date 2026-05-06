import { spawnSync } from "child_process";
import type { GitCommitInfo, GitDiffInfo } from "../types.js";

/**
 * Runs a git command with array arguments (no shell interpretation).
 * Using spawnSync instead of execSync eliminates all shell injection risk —
 * arguments are passed directly to the process without a shell intermediary.
 */
function runArgs(args: string[], cwd: string): string {
  const result = spawnSync("git", args, {
    cwd,
    encoding: "utf-8",
    stdio: ["pipe", "pipe", "pipe"],
  });
  if (result.error || result.status !== 0) return "";
  return (result.stdout ?? "").trim();
}

export function isGitRepo(dir: string): boolean {
  const result = spawnSync("git", ["rev-parse", "--git-dir"], {
    cwd: dir,
    stdio: ["pipe", "pipe", "pipe"],
  });
  return !result.error && result.status === 0;
}

export function getProjectRoot(cwd: string): string {
  return runArgs(["rev-parse", "--show-toplevel"], cwd) || cwd;
}

export function getLatestCommit(cwd: string): GitCommitInfo | null {
  const hash = runArgs(["log", "-1", "--format=%H"], cwd);
  if (!hash) return null;

  return {
    hash,
    shortHash: hash.slice(0, 7),
    message: runArgs(["log", "-1", "--format=%s"], cwd),
    timestamp: runArgs(["log", "-1", "--format=%cI"], cwd),
    branch: getCurrentBranch(cwd),
  };
}

export function getCurrentBranch(cwd: string): string {
  return runArgs(["rev-parse", "--abbrev-ref", "HEAD"], cwd) || "HEAD";
}

export function getChangedFilesLastN(cwd: string, n: number): string[] {
  // Sanitize n: must be a positive integer to prevent any injection via HEAD~N
  const safeN = Math.max(1, Math.floor(Math.abs(n)));

  // Try HEAD~N..HEAD first; fall back to staged-vs-HEAD if not enough commits
  let raw = runArgs(["diff", "--name-only", `HEAD~${safeN}`, "HEAD"], cwd);
  if (!raw) raw = runArgs(["diff", "--name-only", "HEAD"], cwd);
  if (!raw) return [];

  return [...new Set(raw.split("\n").filter(Boolean))];
}

export function getChangedFilesSinceLastCommit(cwd: string): GitDiffInfo {
  const changedFiles = getChangedFilesLastN(cwd, 1);
  return { changedFiles };
}

export function getProjectName(cwd: string): string {
  const root = getProjectRoot(cwd);
  return root.split("/").pop() ?? "unknown";
}

export function getCommitCount(cwd: string): number {
  const out = runArgs(["rev-list", "--count", "HEAD"], cwd);
  return parseInt(out, 10) || 0;
}
