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
    return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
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
      decision: getField("決定"),
      reason: getField("理由"),
      commit: getField("commit"),
      reversionCondition: getField("覆す条件") || undefined,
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
