"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.runSnapshot = void 0;
const reader_js_1 = require("../memoir/reader.js");
const writer_js_1 = require("../memoir/writer.js");
const tokenizer_js_1 = require("../memoir/tokenizer.js");
const info_js_1 = require("../git/info.js");
function runSnapshot(cwd, options) {
    if (!(0, info_js_1.isGitRepo)(cwd)) {
        // Silent skip outside git repos (hook context)
        process.exit(0);
    }
    const root = (0, info_js_1.getProjectRoot)(cwd);
    if (!(0, reader_js_1.memoirExists)(root)) {
        // Silent skip — user hasn't run init
        process.exit(0);
    }
    try {
        const config = (0, reader_js_1.readConfig)(root);
        const commit = (0, info_js_1.getLatestCommit)(root);
        const branch = (0, info_js_1.getCurrentBranch)(root);
        const changedFiles = (0, info_js_1.getChangedFilesLastN)(root, 3);
        const previousRaw = (0, reader_js_1.readCurrentMd)(root);
        const previous = previousRaw ? (0, reader_js_1.parseCurrentMd)(previousRaw) : {};
        const todayDecisions = getTodayDecisions(root);
        const session = {
            updated: new Date().toISOString(),
            commit: commit ? `${commit.shortHash} (${commit.message})` : "(no commits yet)",
            branch,
            whatWereDoing: commit ? commit.message : previous.whatWereDoing ?? "(no commits yet)",
            filesInFocus: changedFiles.slice(0, 10),
            decisionsThisSession: todayDecisions.length > 0 ? todayDecisions : (previous.decisionsThisSession ?? []),
            blockedNext: previous.blockedNext ?? [],
        };
        (0, writer_js_1.writeCurrentMd)(root, session);
        const tokens = (0, tokenizer_js_1.estimateTokens)((0, reader_js_1.readCurrentMd)(root) ?? "");
        if (tokens > config.max_inject_tokens) {
            process.stderr.write(`memoir: warning: current.md is ${tokens} tokens (limit: ${config.max_inject_tokens})\n`);
        }
        if (options.trigger === "stop" || options.trigger === "precompact") {
            archiveCurrentSession(root, session, commit?.hash ?? "");
        }
        process.stdout.write("memoir: snapshot saved → .memoir/current.md\n");
        process.exit(0);
    }
    catch (err) {
        process.stderr.write(`memoir: snapshot error: ${err}\n`);
        process.exit(0);
    }
}
exports.runSnapshot = runSnapshot;
function getTodayDecisions(root) {
    const raw = (0, reader_js_1.readDecisionsMd)(root);
    if (!raw)
        return [];
    const today = new Date().toISOString().slice(0, 10);
    const entries = (0, reader_js_1.parseDecisionsTopN)(raw, 20);
    return entries
        .filter((e) => e.date === today)
        .map((e) => `${e.decision}`)
        .slice(0, 5);
}
function archiveCurrentSession(root, session, commitHash) {
    const archive = {
        timestamp: new Date().toISOString().slice(0, 16).replace("T", "T"),
        commits: commitHash ? [commitHash.slice(0, 7)] : [],
        filesTouched: session.filesInFocus.length,
        summary: session.whatWereDoing,
        keyDecisions: session.decisionsThisSession,
        contextForNext: session.blockedNext.join("\n"),
    };
    (0, writer_js_1.archiveSession)(root, archive);
    (0, writer_js_1.updateIndexMd)(root);
}
