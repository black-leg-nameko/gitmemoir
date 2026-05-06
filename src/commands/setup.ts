import { isGitRepo, getProjectRoot } from "../git/info.js";
import { memoirExists } from "../memoir/reader.js";
import { addClaudeCodeHooks, hasClaudeCodeHooks } from "../hooks/claude-code.js";

export interface SetupOptions {
  ide?: string;
}

export function runSetup(cwd: string, options: SetupOptions = {}): void {
  if (!isGitRepo(cwd)) {
    console.error("memoir: error: not a git repository.");
    process.exit(1);
  }

  const root = getProjectRoot(cwd);

  if (!memoirExists(root)) {
    console.error("memoir: error: not initialized. Run 'npx git-memoir init' first.");
    process.exit(1);
  }

  if (options.ide && options.ide !== "claude") {
    console.error(`memoir: --ide=${options.ide} is not yet supported (Phase 2).`);
    process.exit(1);
  }

  addClaudeCodeHooks(root);

  const status = hasClaudeCodeHooks(root);
  console.log("memoir: Claude Code hooks configured.");
  console.log(`  SessionStart: ${status.sessionStart ? "✓" : "✗"}`);
  console.log(`  PreCompact:   ${status.preCompact ? "✓" : "✗"}`);
  console.log(`  Stop:         ${status.stop ? "✓" : "✗"}`);
}
