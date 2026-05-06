import { execSync } from "child_process";
import type { GitCommitInfo, GitDiffInfo } from "../types.js";

function run(cmd: string, cwd: string): string {
  try {
    return execSync(cmd, { cwd, encoding: "utf-8", stdio: ["pipe", "pipe", "pipe"] }).trim();
  } catch {
    return "";
  }
}

export function isGitRepo(dir: string): boolean {
  try {
    execSync("git rev-parse --git-dir", { cwd: dir, stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

export function getProjectRoot(cwd: string): string {
  try {
    return execSync("git rev-parse --show-toplevel", {
      cwd,
      encoding: "utf-8",
      stdio: ["pipe", "pipe", "pipe"],
    }).trim();
  } catch {
    return cwd;
  }
}

export function getLatestCommit(cwd: string): GitCommitInfo | null {
  const hash = run("git log -1 --format=%H", cwd);
  if (!hash) return null;

  return {
    hash,
    shortHash: hash.slice(0, 7),
    message: run("git log -1 --format=%s", cwd),
    timestamp: run("git log -1 --format=%cI", cwd),
    branch: getCurrentBranch(cwd),
  };
}

export function getCurrentBranch(cwd: string): string {
  return run("git rev-parse --abbrev-ref HEAD", cwd) || "HEAD";
}

export function getChangedFilesLastN(cwd: string, n: number): string[] {
  const raw = run(`git diff --name-only HEAD~${n} HEAD 2>/dev/null || git diff --name-only HEAD`, cwd);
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
  const out = run("git rev-list --count HEAD 2>/dev/null", cwd);
  return parseInt(out, 10) || 0;
}
