import * as fs from "fs";
import * as path from "path";
import { isGitRepo, getProjectRoot } from "../git/info.js";
import { memoirExists, getMemoirDir } from "../memoir/reader.js";
import { ensureMemoirDir, writeConfig } from "../memoir/writer.js";
import { addPostCommitHook } from "../git/hooks.js";
import { DEFAULT_CONFIG } from "../types.js";

export interface InitOptions {
  force?: boolean;
}

export function runInit(cwd: string, options: InitOptions = {}): void {
  if (!isGitRepo(cwd)) {
    console.error("memoir: error: not a git repository. Run 'git init' first.");
    process.exit(1);
  }

  const root = getProjectRoot(cwd);

  if (memoirExists(root) && !options.force) {
    console.log("memoir: .memoir/ already exists. Updating missing files only.");
    updateMissing(root);
  } else {
    ensureMemoirDir(root);
    writeConfig(root, { ...DEFAULT_CONFIG });
    console.log("memoir: created .memoir/");
  }

  addGitignoreEntry(root);
  addPostCommitHook(root);

  console.log("memoir: init complete.");
  console.log("");
  console.log("  Next: run 'npx git-memoir setup' to add Claude Code hooks (SessionStart / Stop).");
}

function updateMissing(root: string): void {
  ensureMemoirDir(root);
  const configPath = path.join(getMemoirDir(root), "config.json");
  if (!fs.existsSync(configPath)) {
    writeConfig(root, { ...DEFAULT_CONFIG });
    console.log("memoir: created missing config.json");
  }
}

function addGitignoreEntry(root: string): void {
  const gitignorePath = path.join(root, ".gitignore");
  const entry = ".memoir/";

  if (fs.existsSync(gitignorePath)) {
    const content = fs.readFileSync(gitignorePath, "utf-8");
    if (content.includes(entry)) return;
    fs.appendFileSync(gitignorePath, "\n" + entry + "\n", "utf-8");
    console.log("memoir: added .memoir/ to .gitignore");
  } else {
    fs.writeFileSync(gitignorePath, entry + "\n", "utf-8");
    console.log("memoir: created .gitignore with .memoir/ entry");
  }
}
