"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatSessionArchive = exports.formatDecisionEntry = exports.formatCurrentMd = void 0;
function formatCurrentMd(session) {
    const filesInFocus = session.filesInFocus.length > 0
        ? session.filesInFocus.map((f) => `- ${f}`).join("\n")
        : "- (none)";
    const decisions = session.decisionsThisSession.length > 0
        ? session.decisionsThisSession.map((d) => `- ${d}`).join("\n")
        : "- (none)";
    const blocked = session.blockedNext.length > 0
        ? session.blockedNext.map((b) => `- [ ] ${b.replace(/^- \[ \] /, "")}`).join("\n")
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
exports.formatCurrentMd = formatCurrentMd;
function formatDecisionEntry(entry) {
    let text = `## ${entry.date} | ${entry.title}
**決定**: ${entry.decision}
**理由**: ${entry.reason}
**commit**: ${entry.commit}`;
    if (entry.supersedes) {
        text += `\n**覆す条件**: ${entry.supersedes}`;
    }
    if (entry.reversionCondition) {
        text += `\n**覆す条件**: ${entry.reversionCondition}`;
    }
    return text + "\n";
}
exports.formatDecisionEntry = formatDecisionEntry;
function formatSessionArchive(archive) {
    const commits = archive.commits.join(", ") || "(none)";
    const decisions = archive.keyDecisions.length > 0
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
exports.formatSessionArchive = formatSessionArchive;
