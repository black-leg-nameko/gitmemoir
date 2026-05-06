"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getCommitCount = exports.getProjectName = exports.getChangedFilesSinceLastCommit = exports.getChangedFilesLastN = exports.getCurrentBranch = exports.getLatestCommit = exports.getProjectRoot = exports.isGitRepo = void 0;
const child_process_1 = require("child_process");
function run(cmd, cwd) {
    try {
        return (0, child_process_1.execSync)(cmd, { cwd, encoding: "utf-8", stdio: ["pipe", "pipe", "pipe"] }).trim();
    }
    catch {
        return "";
    }
}
function isGitRepo(dir) {
    try {
        (0, child_process_1.execSync)("git rev-parse --git-dir", { cwd: dir, stdio: "pipe" });
        return true;
    }
    catch {
        return false;
    }
}
exports.isGitRepo = isGitRepo;
function getProjectRoot(cwd) {
    try {
        return (0, child_process_1.execSync)("git rev-parse --show-toplevel", {
            cwd,
            encoding: "utf-8",
            stdio: ["pipe", "pipe", "pipe"],
        }).trim();
    }
    catch {
        return cwd;
    }
}
exports.getProjectRoot = getProjectRoot;
function getLatestCommit(cwd) {
    const hash = run("git log -1 --format=%H", cwd);
    if (!hash)
        return null;
    return {
        hash,
        shortHash: hash.slice(0, 7),
        message: run("git log -1 --format=%s", cwd),
        timestamp: run("git log -1 --format=%cI", cwd),
        branch: getCurrentBranch(cwd),
    };
}
exports.getLatestCommit = getLatestCommit;
function getCurrentBranch(cwd) {
    return run("git rev-parse --abbrev-ref HEAD", cwd) || "HEAD";
}
exports.getCurrentBranch = getCurrentBranch;
function getChangedFilesLastN(cwd, n) {
    const raw = run(`git diff --name-only HEAD~${n} HEAD 2>/dev/null || git diff --name-only HEAD`, cwd);
    if (!raw)
        return [];
    return [...new Set(raw.split("\n").filter(Boolean))];
}
exports.getChangedFilesLastN = getChangedFilesLastN;
function getChangedFilesSinceLastCommit(cwd) {
    const changedFiles = getChangedFilesLastN(cwd, 1);
    return { changedFiles };
}
exports.getChangedFilesSinceLastCommit = getChangedFilesSinceLastCommit;
function getProjectName(cwd) {
    const root = getProjectRoot(cwd);
    return root.split("/").pop() ?? "unknown";
}
exports.getProjectName = getProjectName;
function getCommitCount(cwd) {
    const out = run("git rev-list --count HEAD 2>/dev/null", cwd);
    return parseInt(out, 10) || 0;
}
exports.getCommitCount = getCommitCount;
