import type { DecisionEntry, DecisionOptions } from "../types.js";
import { isGitRepo, getProjectRoot, getLatestCommit } from "../git/info.js";
import { memoirExists, readCurrentMd, parseCurrentMd } from "../memoir/reader.js";
import { writeDecisionEntry, writeCurrentMd } from "../memoir/writer.js";

/** Maximum length for any user-supplied text field. */
const MAX_INPUT_LEN = 2_000;

/**
 * Strips control characters (newlines, tabs, etc.) and trims whitespace.
 * Newlines in decision text would break the markdown structure that
 * parseDecisionsTopN() relies on (decisions are delimited by "## " headers).
 */
function sanitizeInput(s: string): string {
  return s
    .replace(/[\r\n\t\x00-\x1f\x7f]+/g, " ")
    .trim()
    .slice(0, MAX_INPUT_LEN);
}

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

  // Sanitize all user-supplied strings before they touch the filesystem.
  // Control characters (especially newlines) would corrupt the markdown
  // structure that the parser depends on for splitting decision blocks.
  const safeText = sanitizeInput(decisionText);
  const safeReason = sanitizeInput(options.reason ?? "(no reason provided)");
  const safeSupersedes = options.supersedes ? sanitizeInput(options.supersedes) : undefined;

  const entry: DecisionEntry = {
    date: today,
    title: safeText,
    decision: safeText,
    reason: safeReason,
    commit: commit?.shortHash ?? "HEAD",
    supersedes: safeSupersedes,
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
        safeText,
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
