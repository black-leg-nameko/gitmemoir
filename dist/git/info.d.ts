import type { GitCommitInfo, GitDiffInfo } from "../types.js";
export declare function isGitRepo(dir: string): boolean;
export declare function getProjectRoot(cwd: string): string;
export declare function getLatestCommit(cwd: string): GitCommitInfo | null;
export declare function getCurrentBranch(cwd: string): string;
export declare function getChangedFilesLastN(cwd: string, n: number): string[];
export declare function getChangedFilesSinceLastCommit(cwd: string): GitDiffInfo;
export declare function getProjectName(cwd: string): string;
export declare function getCommitCount(cwd: string): number;
