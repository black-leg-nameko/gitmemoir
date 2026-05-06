"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.runStatus = void 0;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const reader_js_1 = require("../memoir/reader.js");
const tokenizer_js_1 = require("../memoir/tokenizer.js");
const info_js_1 = require("../git/info.js");
const hooks_js_1 = require("../git/hooks.js");
const claude_code_js_1 = require("../hooks/claude-code.js");
function runStatus(cwd) {
    if (!(0, info_js_1.isGitRepo)(cwd)) {
        console.log("memoir: not a git repository");
        process.exit(1);
    }
    const root = (0, info_js_1.getProjectRoot)(cwd);
    if (!(0, reader_js_1.memoirExists)(root)) {
        console.log("memoir: not initialized. Run 'npx git-memoir init' first.");
        process.exit(1);
    }
    const config = (0, reader_js_1.readConfig)(root);
    const projectName = (0, info_js_1.getProjectName)(root);
    const commit = (0, info_js_1.getLatestCommit)(root);
    const currentRaw = (0, reader_js_1.readCurrentMd)(root);
    const sessionsFiles = (0, reader_js_1.listSessionFiles)(root);
    const decisionsRaw = (0, reader_js_1.readDecisionsMd)(root);
    const decisionCount = decisionsRaw ? (decisionsRaw.match(/^## /gm) || []).length : 0;
    const currentTokens = currentRaw ? (0, tokenizer_js_1.estimateTokens)(currentRaw) : 0;
    const updatedMatch = currentRaw?.match(/^updated: (.+)$/m);
    const lastSnapshot = updatedMatch ? updatedMatch[1].trim() : null;
    const lastSnapshotAgo = lastSnapshot ? formatAgo(new Date(lastSnapshot)) : null;
    const daysTracked = calcDaysTracked(root);
    const hookStatus = (0, claude_code_js_1.hasClaudeCodeHooks)(root);
    const postCommit = (0, hooks_js_1.hasPostCommitHook)(root);
    console.log("memoir status");
    console.log(`  project:        ${projectName}`);
    if (lastSnapshot) {
        console.log(`  last snapshot:  ${lastSnapshot}${lastSnapshotAgo ? ` (${lastSnapshotAgo})` : ""}`);
    }
    else {
        console.log(`  last snapshot:  (none)`);
    }
    if (commit) {
        console.log(`  commit:         ${commit.shortHash} ${commit.message}`);
    }
    console.log(`  sessions:       ${sessionsFiles.length} total, ${daysTracked} days tracked`);
    console.log(`  decisions:      ${decisionCount} recorded`);
    console.log(`  current.md:     ${currentTokens} tokens (${config.max_inject_tokens} limit)`);
    console.log(`  hooks:          ${hookStatus.sessionStart ? "✓" : "✗"} SessionStart  ` +
        `${hookStatus.preCompact ? "✓" : "✗"} PreCompact  ` +
        `${hookStatus.stop ? "✓" : "✗"} Stop`);
    console.log(`                  ${postCommit ? "✓" : "✗"} post-commit`);
}
exports.runStatus = runStatus;
function formatAgo(date) {
    const diffMs = Date.now() - date.getTime();
    const mins = Math.floor(diffMs / 60000);
    if (mins < 1)
        return "just now";
    if (mins < 60)
        return `${mins} min ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24)
        return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
}
function calcDaysTracked(root) {
    const sessionsDir = path.join((0, reader_js_1.getMemoirDir)(root), "sessions");
    if (!fs.existsSync(sessionsDir))
        return 0;
    const files = fs.readdirSync(sessionsDir).filter((f) => f.endsWith(".md")).sort();
    if (files.length === 0)
        return 0;
    const oldest = files[0].replace(".md", "").replace(/-(\d{2})-(\d{2})$/, ":$1:$2");
    const d = new Date(oldest);
    if (isNaN(d.getTime()))
        return 0;
    return Math.max(1, Math.ceil((Date.now() - d.getTime()) / 86400000));
}
