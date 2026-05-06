export type SnapshotTrigger = "precompact" | "stop" | "manual" | "commit";

export type IdeTarget = "claude" | "cursor" | "gemini";

export interface MemoirConfig {
  version: number;
  retention_days: number;
  max_inject_tokens: number;
  rotate_sessions: number;
  decisions_in_inject: number;
  llm: {
    enabled: boolean;
    provider: string | null;
    model: string | null;
  };
  ignore_patterns: string[];
}

export interface CurrentSession {
  updated: string;
  commit: string;
  branch: string;
  whatWereDoing: string;
  filesInFocus: string[];
  decisionsThisSession: string[];
  blockedNext: string[];
}

export interface DecisionEntry {
  date: string;
  title: string;
  decision: string;
  reason: string;
  commit: string;
  supersedes?: string;
  reversionCondition?: string;
}

export interface SessionArchive {
  timestamp: string;
  duration?: string;
  commits: string[];
  filesTouched: number;
  testsDelta?: string;
  summary: string;
  keyDecisions: string[];
  whatBroke?: string;
  contextForNext?: string;
}

export interface GitCommitInfo {
  hash: string;
  shortHash: string;
  message: string;
  timestamp: string;
  branch: string;
}

export interface GitDiffInfo {
  changedFiles: string[];
}

export interface SnapshotOptions {
  trigger: SnapshotTrigger;
  message?: string;
}

export interface InjectResult {
  content: string;
  tokens: number;
  truncated: boolean;
}

export interface StatusInfo {
  projectName: string;
  lastSnapshot: string | null;
  lastSnapshotAgo: string | null;
  lastCommit: GitCommitInfo | null;
  sessionCount: number;
  daysTracked: number;
  decisionCount: number;
  currentTokens: number;
  maxTokens: number;
  hooks: {
    sessionStart: boolean;
    preCompact: boolean;
    stop: boolean;
    postCommit: boolean;
  };
}

export interface DecisionOptions {
  reason?: string;
  supersedes?: string;
}

export const DEFAULT_CONFIG: MemoirConfig = {
  version: 1,
  retention_days: 7,
  max_inject_tokens: 300,
  rotate_sessions: 30,
  decisions_in_inject: 5,
  llm: {
    enabled: false,
    provider: null,
    model: null,
  },
  ignore_patterns: ["node_modules/**", ".env*", "*.lock"],
};
