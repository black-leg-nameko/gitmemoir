import * as fs from "fs";
import * as path from "path";
import type { MemoirConfig, CurrentSession, DecisionEntry } from "../types.js";
import { DEFAULT_CONFIG } from "../types.js";

export function getMemoirDir(projectRoot: string): string {
  return path.join(projectRoot, ".memoir");
}

export function memoirExists(projectRoot: string): boolean {
  return fs.existsSync(getMemoirDir(projectRoot));
}

export function readConfig(projectRoot: string): MemoirConfig {
  const configPath = path.join(getMemoirDir(projectRoot), "config.json");
  if (!fs.existsSync(configPath)) return { ...DEFAULT_CONFIG };
  try {
    const raw = fs.readFileSync(configPath, "utf-8");
    return validateConfig(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

/**
 * Validates and clamps every field of a parsed config object.
 * Rejects wrong types, out-of-bounds numbers, and unexpected structures
 * so a malicious or corrupt config.json cannot subvert runtime behaviour.
 */
function validateConfig(raw: unknown): MemoirConfig {
  const d = DEFAULT_CONFIG;
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return { ...d };
  }
  const r = raw as Record<string, unknown>;
  const llmRaw =
    typeof r.llm === "object" && r.llm !== null && !Array.isArray(r.llm)
      ? (r.llm as Record<string, unknown>)
      : {};
  return {
    version: clampInt(r.version, 1, 99, d.version),
    retention_days: clampInt(r.retention_days, 1, 365, d.retention_days),
    max_inject_tokens: clampInt(r.max_inject_tokens, 50, 10_000, d.max_inject_tokens),
    rotate_sessions: clampInt(r.rotate_sessions, 1, 1_000, d.rotate_sessions),
    decisions_in_inject: clampInt(r.decisions_in_inject, 0, 50, d.decisions_in_inject),
    llm: {
      enabled: typeof llmRaw.enabled === "boolean" ? llmRaw.enabled : d.llm.enabled,
      provider: typeof llmRaw.provider === "string" ? llmRaw.provider : d.llm.provider,
      model: typeof llmRaw.model === "string" ? llmRaw.model : d.llm.model,
    },
    ignore_patterns: Array.isArray(r.ignore_patterns)
      ? r.ignore_patterns
          .filter((x): x is string => typeof x === "string")
          .slice(0, 100)
      : d.ignore_patterns,
  };
}

/** Clamps a value to [min, max]. Returns fallback if not a finite integer. */
function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  if (typeof val !== "number" || !Number.isFinite(val) || !Number.isInteger(val)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, val));
}

export function readCurrentMd(projectRoot: string): string | null {
  const p = path.join(getMemoirDir(projectRoot), "current.md");
  if (!fs.existsSync(p)) return null;
  return fs.readFileSync(p, "utf-8");
}

export function readDecisionsMd(projectRoot: string): string | null {
  const p = path.join(getMemoirDir(projectRoot), "decisions.md");
  if (!fs.existsSync(p)) return null;
  return fs.readFileSync(p, "utf-8");
}

export function readIndexMd(projectRoot: string): string | null {
  const p = path.join(getMemoirDir(projectRoot), "index.md");
  if (!fs.existsSync(p)) return null;
  return fs.readFileSync(p, "utf-8");
}

export function listSessionFiles(projectRoot: string): string[] {
  const sessionsDir = path.join(getMemoirDir(projectRoot), "sessions");
  if (!fs.existsSync(sessionsDir)) return [];
  return fs
    .readdirSync(sessionsDir)
    .filter((f) => f.endsWith(".md"))
    .sort()
    .reverse();
}

export function parseCurrentMd(raw: string): Partial<CurrentSession> {
  const result: Partial<CurrentSession> = {};

  const updatedMatch = raw.match(/^updated: (.+)$/m);
  if (updatedMatch) result.updated = updatedMatch[1].trim();

  const commitMatch = raw.match(/^commit: (.+)$/m);
  if (commitMatch) result.commit = commitMatch[1].trim();

  const branchMatch = raw.match(/^branch: (.+)$/m);
  if (branchMatch) result.branch = branchMatch[1].trim();

  result.whatWereDoing = extractSection(raw, "what we're doing");
  result.decisionsThisSession = extractListItems(raw, "decisions made this session");
  result.blockedNext = extractChecklistItems(raw, "blocked / next");
  result.filesInFocus = extractListItems(raw, "files in focus");

  return result;
}

export function parseDecisionsTopN(raw: string, n: number): DecisionEntry[] {
  const blocks = raw.split(/^## /m).filter((b) => {
    const firstLine = b.trim().split("\n")[0] ?? "";
    // Valid decision block: "YYYY-MM-DD | title"
    return /^\d{4}-\d{2}-\d{2} \| /.test(firstLine);
  });

  return blocks.slice(0, n).map((block) => {
    const lines = block.trim().split("\n");
    const title = lines[0]?.trim() ?? "";
    const getField = (key: string) =>
      lines.find((l) => l.startsWith(`**${key}**`))?.replace(`**${key}**: `, "").trim() ?? "";

    return {
      date: title.split(" | ")[0]?.trim() ?? "",
      title: title.split(" | ").slice(1).join(" | ").trim(),
      decision: getField("decision"),
      reason: getField("reason"),
      commit: getField("commit"),
      reversionCondition: getField("reversion") || undefined,
    };
  });
}

function extractSection(raw: string, sectionName: string): string {
  const re = new RegExp(`## ${escapeRe(sectionName)}\\n([\\s\\S]*?)(?=\\n## |$)`);
  const m = raw.match(re);
  return m ? m[1].trim() : "";
}

function extractListItems(raw: string, sectionName: string): string[] {
  const section = extractSection(raw, sectionName);
  return section
    .split("\n")
    .filter((l) => l.startsWith("- "))
    .map((l) => l.replace(/^- /, "").trim());
}

// Like extractListItems but strips ALL leading [ ] / [x] checkbox prefixes
function extractChecklistItems(raw: string, sectionName: string): string[] {
  return extractListItems(raw, sectionName).map((item) =>
    item.replace(/^(\[[ xX]\] )+/, "")
  );
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
