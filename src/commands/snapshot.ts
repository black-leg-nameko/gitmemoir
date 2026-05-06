import type { SnapshotOptions, CurrentSession, SessionArchive } from "../types.js";
import { memoirExists, readConfig, readCurrentMd, parseCurrentMd, readDecisionsMd, parseDecisionsTopN } from "../memoir/reader.js";
import { writeCurrentMd, archiveSession, updateIndexMd } from "../memoir/writer.js";
import { estimateTokens } from "../memoir/tokenizer.js";
import { isGitRepo, getProjectRoot, getLatestCommit, getCurrentBranch, getChangedFilesLastN } from "../git/info.js";

export function runSnapshot(cwd: string, options: SnapshotOptions): void {
  if (!isGitRepo(cwd)) {
    // Silent skip outside git repos (hook context)
    process.exit(0);
  }

  const root = getProjectRoot(cwd);

  if (!memoirExists(root)) {
    // Silent skip — user hasn't run init
    process.exit(0);
  }

  try {
    const config = readConfig(root);
    const commit = getLatestCommit(root);
    const branch = getCurrentBranch(root);
    const changedFiles = getChangedFilesLastN(root, 3);

    const previousRaw = readCurrentMd(root);
    const previous = previousRaw ? parseCurrentMd(previousRaw) : {};

    const todayDecisions = getTodayDecisions(root);

    const session: CurrentSession = {
      updated: new Date().toISOString(),
      commit: commit ? `${commit.shortHash} (${commit.message})` : "(no commits yet)",
      branch,
      whatWereDoing: commit ? commit.message : previous.whatWereDoing ?? "(no commits yet)",
      filesInFocus: changedFiles.slice(0, 10),
      decisionsThisSession: todayDecisions.length > 0 ? todayDecisions : (previous.decisionsThisSession ?? []),
      blockedNext: previous.blockedNext ?? [],
    };

    writeCurrentMd(root, session);

    const tokens = estimateTokens(readCurrentMd(root) ?? "");
    if (tokens > config.max_inject_tokens) {
      process.stderr.write(`memoir: warning: current.md is ${tokens} tokens (limit: ${config.max_inject_tokens})\n`);
    }

    if (options.trigger === "stop" || options.trigger === "precompact") {
      archiveCurrentSession(root, session, commit?.hash ?? "");
    }

    process.stdout.write("memoir: snapshot saved → .memoir/current.md\n");
    process.exit(0);
  } catch (err) {
    process.stderr.write(`memoir: snapshot error: ${err}\n`);
    process.exit(0);
  }
}

function getTodayDecisions(root: string): string[] {
  const raw = readDecisionsMd(root);
  if (!raw) return [];

  const today = new Date().toISOString().slice(0, 10);
  const entries = parseDecisionsTopN(raw, 20);
  return entries
    .filter((e) => e.date === today)
    .map((e) => `${e.decision}`)
    .slice(0, 5);
}

function archiveCurrentSession(root: string, session: CurrentSession, commitHash: string): void {
  const archive: SessionArchive = {
    timestamp: new Date().toISOString().slice(0, 16).replace("T", "T"),
    commits: commitHash ? [commitHash.slice(0, 7)] : [],
    filesTouched: session.filesInFocus.length,
    summary: session.whatWereDoing,
    keyDecisions: session.decisionsThisSession,
    contextForNext: session.blockedNext.join("\n"),
  };

  archiveSession(root, archive);
  updateIndexMd(root);
}
