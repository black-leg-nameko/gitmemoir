import type { DecisionEntry, DecisionOptions } from "../types.js";
import { isGitRepo, getProjectRoot, getLatestCommit } from "../git/info.js";
import { memoirExists, readCurrentMd, parseCurrentMd } from "../memoir/reader.js";
import { writeDecisionEntry, writeCurrentMd } from "../memoir/writer.js";

export function runDecision(cwd: string, decisionText: string, options: DecisionOptions = {}): void {
  if (!isGitRepo(cwd)) {
    console.error("memoir: error: not a git repository.");
    process.exit(1);
  }

  const root = getProjectRoot(cwd);

  if (!memoirExists(root)) {
    console.error("memoir: error: not initialized. Run 'npx git-memoir init' first.");
    process.exit(1);
  }

  const commit = getLatestCommit(root);
  const today = new Date().toISOString().slice(0, 10);

  const entry: DecisionEntry = {
    date: today,
    title: decisionText,
    decision: decisionText,
    reason: options.reason ?? "(no reason provided)",
    commit: commit?.shortHash ?? "HEAD",
    supersedes: options.supersedes,
  };

  writeDecisionEntry(root, entry);

  // Also append to current.md decisions section
  const currentRaw = readCurrentMd(root);
  if (currentRaw) {
    const parsed = parseCurrentMd(currentRaw);
    const updated = {
      ...parsed,
      updated: new Date().toISOString(),
      decisionsThisSession: [
        ...(parsed.decisionsThisSession ?? []),
        decisionText,
      ],
    };
    // Merge with required fields
    const fullSession = {
      updated: updated.updated ?? new Date().toISOString(),
      commit: commit ? `${commit.shortHash} (${commit.message})` : (parsed.commit ?? "(unknown)"),
      branch: commit?.branch ?? parsed.branch ?? "HEAD",
      whatWereDoing: parsed.whatWereDoing ?? "",
      filesInFocus: parsed.filesInFocus ?? [],
      decisionsThisSession: updated.decisionsThisSession,
      blockedNext: parsed.blockedNext ?? [],
    };
    writeCurrentMd(root, fullSession);
  }

  console.log(`memoir: decision recorded → .memoir/decisions.md`);
}
