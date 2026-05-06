import * as fs from "fs";
import * as path from "path";
import type { MemoirConfig, CurrentSession, DecisionEntry, SessionArchive } from "../types.js";
import { getMemoirDir } from "./reader.js";
import { formatCurrentMd, formatDecisionEntry, formatSessionArchive } from "./formatter.js";

export function ensureMemoirDir(projectRoot: string): void {
  const dir = getMemoirDir(projectRoot);
  fs.mkdirSync(path.join(dir, "sessions"), { recursive: true });
}

export function writeConfig(projectRoot: string, config: MemoirConfig): void {
  const p = path.join(getMemoirDir(projectRoot), "config.json");
  fs.writeFileSync(p, JSON.stringify(config, null, 2) + "\n", "utf-8");
}

export function writeCurrentMd(projectRoot: string, session: CurrentSession): void {
  const p = path.join(getMemoirDir(projectRoot), "current.md");
  const backup = p + ".bak";
  if (fs.existsSync(p)) {
    fs.copyFileSync(p, backup);
  }
  fs.writeFileSync(p, formatCurrentMd(session), "utf-8");
  if (fs.existsSync(backup)) fs.unlinkSync(backup);
}

export function writeDecisionEntry(projectRoot: string, entry: DecisionEntry): void {
  const p = path.join(getMemoirDir(projectRoot), "decisions.md");
  const formatted = formatDecisionEntry(entry) + "\n";

  if (!fs.existsSync(p)) {
    fs.writeFileSync(p, "# memoir: decisions log\n\n" + formatted, "utf-8");
  } else {
    const existing = fs.readFileSync(p, "utf-8");
    const headerEnd = existing.indexOf("\n\n") + 2;
    const newContent =
      existing.slice(0, headerEnd) + formatted + existing.slice(headerEnd);
    fs.writeFileSync(p, newContent, "utf-8");
  }
}

export function archiveSession(projectRoot: string, archive: SessionArchive): void {
  const sessionsDir = path.join(getMemoirDir(projectRoot), "sessions");
  fs.mkdirSync(sessionsDir, { recursive: true });

  const filename = `${archive.timestamp.replace(/[:.]/g, "-")}.md`;
  const p = path.join(sessionsDir, filename);
  fs.writeFileSync(p, formatSessionArchive(archive), "utf-8");

  pruneOldSessions(projectRoot);
}

export function updateIndexMd(projectRoot: string): void {
  const sessionsDir = path.join(getMemoirDir(projectRoot), "sessions");
  if (!fs.existsSync(sessionsDir)) return;

  const files = fs
    .readdirSync(sessionsDir)
    .filter((f) => f.endsWith(".md"))
    .sort()
    .reverse()
    .slice(0, 30);

  const lines = ["# memoir: session index\n"];
  for (const f of files) {
    const ts = f.replace(".md", "").replace(/-(\d{2})-(\d{2})$/, ":$1:$2").replace("T", "T");
    lines.push(`- [${ts}](sessions/${f})`);
  }

  const p = path.join(getMemoirDir(projectRoot), "index.md");
  fs.writeFileSync(p, lines.join("\n") + "\n", "utf-8");
}

function pruneOldSessions(projectRoot: string): void {
  const config = readConfigSafe(projectRoot);
  const sessionsDir = path.join(getMemoirDir(projectRoot), "sessions");
  if (!fs.existsSync(sessionsDir)) return;

  const files = fs
    .readdirSync(sessionsDir)
    .filter((f) => f.endsWith(".md"))
    .sort()
    .reverse();

  // Prune by count
  for (const f of files.slice(config.rotate_sessions)) {
    fs.unlinkSync(path.join(sessionsDir, f));
  }

  // Prune by age
  const cutoff = Date.now() - config.retention_days * 86400 * 1000;
  for (const f of files) {
    const ts = f.replace(".md", "").replace(/-(\d{2})-(\d{2})$/, ":$1:$2");
    const d = new Date(ts).getTime();
    if (!isNaN(d) && d < cutoff) {
      fs.unlinkSync(path.join(sessionsDir, f));
    }
  }
}

function readConfigSafe(projectRoot: string): { rotate_sessions: number; retention_days: number } {
  try {
    const p = path.join(getMemoirDir(projectRoot), "config.json");
    if (!fs.existsSync(p)) return { rotate_sessions: 30, retention_days: 7 };
    return JSON.parse(fs.readFileSync(p, "utf-8"));
  } catch {
    return { rotate_sessions: 30, retention_days: 7 };
  }
}
