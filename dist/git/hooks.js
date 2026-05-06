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
exports.hasPostCommitHook = exports.addPostCommitHook = void 0;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const POST_COMMIT_MARKER = "# git-memoir: auto-snapshot on commit";
const POST_COMMIT_SNIPPET = `${POST_COMMIT_MARKER}
if command -v npx >/dev/null 2>&1; then
  npx git-memoir snapshot --trigger=commit 2>/dev/null || true
fi`;
function addPostCommitHook(projectRoot) {
    const hookPath = path.join(projectRoot, ".git", "hooks", "post-commit");
    const hooksDir = path.dirname(hookPath);
    fs.mkdirSync(hooksDir, { recursive: true });
    if (fs.existsSync(hookPath)) {
        const existing = fs.readFileSync(hookPath, "utf-8");
        if (existing.includes(POST_COMMIT_MARKER))
            return;
        fs.appendFileSync(hookPath, "\n" + POST_COMMIT_SNIPPET + "\n", "utf-8");
    }
    else {
        fs.writeFileSync(hookPath, "#!/bin/sh\n" + POST_COMMIT_SNIPPET + "\n", "utf-8");
    }
    fs.chmodSync(hookPath, 0o755);
}
exports.addPostCommitHook = addPostCommitHook;
function hasPostCommitHook(projectRoot) {
    const hookPath = path.join(projectRoot, ".git", "hooks", "post-commit");
    if (!fs.existsSync(hookPath))
        return false;
    return fs.readFileSync(hookPath, "utf-8").includes(POST_COMMIT_MARKER);
}
exports.hasPostCommitHook = hasPostCommitHook;
