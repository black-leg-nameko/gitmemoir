import type { CurrentSession, DecisionEntry, SessionArchive } from "../types.js";

export function formatCurrentMd(session: CurrentSession): string {
  const filesInFocus =
    session.filesInFocus.length > 0
      ? session.filesInFocus.map((f) => `- ${f}`).join("\n")
      : "- (none)";

  const decisions =
    session.decisionsThisSession.length > 0
      ? session.decisionsThisSession.map((d) => `- ${d}`).join("\n")
      : "- (none)";

  const blocked =
    session.blockedNext.length > 0
      ? session.blockedNext.map((b) => `- [ ] ${b}`).join("\n")
      : "- [ ] (none)";

  return `# memoir: current session

updated: ${session.updated}
commit: ${session.commit}
branch: ${session.branch}

## what we're doing
${session.whatWereDoing}

## files in focus
${filesInFocus}

## decisions made this session
${decisions}

## blocked / next
${blocked}
`;
}

export function formatDecisionEntry(entry: DecisionEntry): string {
  let text = `## ${entry.date} | ${entry.title}
**decision**: ${entry.decision}
**reason**: ${entry.reason}
**commit**: ${entry.commit}`;

  if (entry.supersedes) {
    text += `\n**reversion**: ${entry.supersedes}`;
  }
  if (entry.reversionCondition) {
    text += `\n**reversion**: ${entry.reversionCondition}`;
  }

  return text + "\n";
}

export function formatSessionArchive(archive: SessionArchive): string {
  const commits = archive.commits.join(", ") || "(none)";
  const decisions =
    archive.keyDecisions.length > 0
      ? archive.keyDecisions.map((d) => `- ${d}`).join("\n")
      : "- (none)";

  let text = `# session: ${archive.timestamp}

duration: ${archive.duration ?? "unknown"}
commits: ${commits}
files_touched: ${archive.filesTouched}
tests_delta: ${archive.testsDelta ?? "unknown"}

## summary
${archive.summary}

## key decisions
${decisions}
`;

  if (archive.whatBroke) {
    text += `\n## what broke\n${archive.whatBroke}\n`;
  }

  if (archive.contextForNext) {
    text += `\n## context for next session\n${archive.contextForNext}\n`;
  }

  return text;
}
