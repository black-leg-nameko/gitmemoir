"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.runSetup = void 0;
const info_js_1 = require("../git/info.js");
const reader_js_1 = require("../memoir/reader.js");
const claude_code_js_1 = require("../hooks/claude-code.js");
function runSetup(cwd, options = {}) {
    if (!(0, info_js_1.isGitRepo)(cwd)) {
        console.error("memoir: error: not a git repository.");
        process.exit(1);
    }
    const root = (0, info_js_1.getProjectRoot)(cwd);
    if (!(0, reader_js_1.memoirExists)(root)) {
        console.error("memoir: error: not initialized. Run 'npx git-memoir init' first.");
        process.exit(1);
    }
    if (options.ide && options.ide !== "claude") {
        console.error(`memoir: --ide=${options.ide} is not yet supported (Phase 2).`);
        process.exit(1);
    }
    (0, claude_code_js_1.addClaudeCodeHooks)(root);
    const status = (0, claude_code_js_1.hasClaudeCodeHooks)(root);
    console.log("memoir: Claude Code hooks configured.");
    console.log(`  SessionStart: ${status.sessionStart ? "✓" : "✗"}`);
    console.log(`  PreCompact:   ${status.preCompact ? "✓" : "✗"}`);
    console.log(`  Stop:         ${status.stop ? "✓" : "✗"}`);
}
exports.runSetup = runSetup;
