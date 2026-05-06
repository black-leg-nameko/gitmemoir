import * as fs from "fs";
import * as path from "path";

const POST_COMMIT_MARKER = "# git-memoir: auto-snapshot on commit";
const POST_COMMIT_SNIPPET = `${POST_COMMIT_MARKER}
if command -v npx >/dev/null 2>&1; then
  npx git-memoir snapshot --trigger=commit 2>/dev/null || true
fi`;

export function addPostCommitHook(projectRoot: string): void {
  const hookPath = path.join(projectRoot, ".git", "hooks", "post-commit");
  const hooksDir = path.dirname(hookPath);

  fs.mkdirSync(hooksDir, { recursive: true });

  if (fs.existsSync(hookPath)) {
    const existing = fs.readFileSync(hookPath, "utf-8");
    if (existing.includes(POST_COMMIT_MARKER)) return;
    fs.appendFileSync(hookPath, "\n" + POST_COMMIT_SNIPPET + "\n", "utf-8");
  } else {
    fs.writeFileSync(hookPath, "#!/bin/sh\n" + POST_COMMIT_SNIPPET + "\n", "utf-8");
  }

  fs.chmodSync(hookPath, 0o755);
}

export function hasPostCommitHook(projectRoot: string): boolean {
  const hookPath = path.join(projectRoot, ".git", "hooks", "post-commit");
  if (!fs.existsSync(hookPath)) return false;
  return fs.readFileSync(hookPath, "utf-8").includes(POST_COMMIT_MARKER);
}
