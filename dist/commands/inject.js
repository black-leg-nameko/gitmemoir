"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.runInject = void 0;
const reader_js_1 = require("../memoir/reader.js");
const tokenizer_js_1 = require("../memoir/tokenizer.js");
const info_js_1 = require("../git/info.js");
function runInject(cwd) {
    if (!(0, info_js_1.isGitRepo)(cwd)) {
        process.exit(0);
    }
    const root = (0, info_js_1.getProjectRoot)(cwd);
    if (!(0, reader_js_1.memoirExists)(root)) {
        process.exit(0);
    }
    try {
        const config = (0, reader_js_1.readConfig)(root);
        const currentRaw = (0, reader_js_1.readCurrentMd)(root);
        if (!currentRaw) {
            process.exit(0);
        }
        const decisionsRaw = (0, reader_js_1.readDecisionsMd)(root);
        const recentDecisions = decisionsRaw
            ? formatDecisionsSnippet(decisionsRaw, config.decisions_in_inject)
            : "";
        const updatedMatch = currentRaw.match(/^updated: (.+)$/m);
        const commitMatch = currentRaw.match(/^commit: (.+)$/m);
        const lastUpdated = updatedMatch ? updatedMatch[1].trim() : "unknown";
        const lastCommit = commitMatch ? commitMatch[1].trim() : "unknown";
        const body = currentRaw + (recentDecisions ? "\nrecent decisions:\n" + recentDecisions : "");
        const { text: truncated } = (0, tokenizer_js_1.truncateToTokenLimit)(body, config.max_inject_tokens);
        const output = `---\nmemoir context (auto-injected)\n` +
            `last updated: ${lastUpdated} | commit: ${lastCommit}\n\n` +
            truncated +
            `---\n`;
        const tokens = (0, tokenizer_js_1.estimateTokens)(output);
        process.stderr.write(`memoir: injecting ~${tokens} tokens\n`);
        process.stdout.write(output);
        process.exit(0);
    }
    catch (err) {
        process.stderr.write(`memoir: inject error: ${err}\n`);
        process.exit(0);
    }
}
exports.runInject = runInject;
function formatDecisionsSnippet(raw, n) {
    const entries = (0, reader_js_1.parseDecisionsTopN)(raw, n);
    return entries
        .map((e) => `- [${e.date}] ${e.title}: ${e.decision} (${e.reason})`)
        .join("\n");
}
