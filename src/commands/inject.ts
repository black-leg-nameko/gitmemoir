import { memoirExists, readConfig, readCurrentMd, readDecisionsMd, parseDecisionsTopN } from "../memoir/reader.js";
import { estimateTokens, truncateToTokenLimit } from "../memoir/tokenizer.js";
import { isGitRepo, getProjectRoot } from "../git/info.js";

export function runInject(cwd: string): void {
  if (!isGitRepo(cwd)) {
    process.exit(0);
  }

  const root = getProjectRoot(cwd);

  if (!memoirExists(root)) {
    process.exit(0);
  }

  try {
    const config = readConfig(root);
    const currentRaw = readCurrentMd(root);

    if (!currentRaw) {
      process.exit(0);
    }

    const decisionsRaw = readDecisionsMd(root);
    const recentDecisions = decisionsRaw
      ? formatDecisionsSnippet(decisionsRaw, config.decisions_in_inject)
      : "";

    const updatedMatch = currentRaw.match(/^updated: (.+)$/m);
    const commitMatch = currentRaw.match(/^commit: (.+)$/m);
    const lastUpdated = updatedMatch ? updatedMatch[1].trim() : "unknown";
    const lastCommit = commitMatch ? commitMatch[1].trim() : "unknown";

    const body = currentRaw + (recentDecisions ? "\nrecent decisions:\n" + recentDecisions : "");
    const { text: truncated } = truncateToTokenLimit(body, config.max_inject_tokens);

    const output =
      `---\nmemoir context (auto-injected)\n` +
      `last updated: ${lastUpdated} | commit: ${lastCommit}\n\n` +
      truncated +
      `---\n`;

    const tokens = estimateTokens(output);
    process.stderr.write(`memoir: injecting ~${tokens} tokens\n`);
    process.stdout.write(output);
    process.exit(0);
  } catch (err) {
    process.stderr.write(`memoir: inject error: ${err}\n`);
    process.exit(0);
  }
}

function formatDecisionsSnippet(raw: string, n: number): string {
  const entries = parseDecisionsTopN(raw, n);
  if (entries.length === 0) return "";
  return entries
    .map((e) => `- [${e.date}] ${e.title} — ${e.reason}`)
    .join("\n");
}
