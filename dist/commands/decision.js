"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.runDecision = void 0;
const info_js_1 = require("../git/info.js");
const reader_js_1 = require("../memoir/reader.js");
const writer_js_1 = require("../memoir/writer.js");
function runDecision(cwd, decisionText, options = {}) {
    if (!(0, info_js_1.isGitRepo)(cwd)) {
        console.error("memoir: error: not a git repository.");
        process.exit(1);
    }
    const root = (0, info_js_1.getProjectRoot)(cwd);
    if (!(0, reader_js_1.memoirExists)(root)) {
        console.error("memoir: error: not initialized. Run 'npx git-memoir init' first.");
        process.exit(1);
    }
    const commit = (0, info_js_1.getLatestCommit)(root);
    const today = new Date().toISOString().slice(0, 10);
    const entry = {
        date: today,
        title: decisionText,
        decision: decisionText,
        reason: options.reason ?? "(no reason provided)",
        commit: commit?.shortHash ?? "HEAD",
        supersedes: options.supersedes,
    };
    (0, writer_js_1.writeDecisionEntry)(root, entry);
    // Also append to current.md decisions section
    const currentRaw = (0, reader_js_1.readCurrentMd)(root);
    if (currentRaw) {
        const parsed = (0, reader_js_1.parseCurrentMd)(currentRaw);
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
        (0, writer_js_1.writeCurrentMd)(root, fullSession);
    }
    console.log(`memoir: decision recorded → .memoir/decisions.md`);
}
exports.runDecision = runDecision;
