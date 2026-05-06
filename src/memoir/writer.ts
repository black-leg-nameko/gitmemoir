import * as fs from "fs";
import * as path from "path";
import type { MemoirConfig, CurrentSession, DecisionEntry, SessionArchive } from "../types.js";
import { getMemoirDir, readConfig } from "./reader.js";
import { formatCurrentMd, formatDecisionEntry, formatSessionArchive } from "./formatter.js";

/**
 * Writes content to filePath after verifying it is not a symlink.
 * Prevents symlink-redirect attacks where an attacker places a symlink
 * inside .memoir/ pointing to an arbitrary location on disk.
 */
function safeWriteFile(filePath: string, content: string): void {
  try {
    if (fs.lstatSync(filePath).isSymbolicLink()) {
      throw new Error(`memoir: security: refusing to write to symlink: ${filePath}`);
    }
  } catch (e: unknown) {
    // Re-throw our own security errors; ENOENT just means the file doesn't
    // exist yet, which is fine — we're about to create it.
    if (e instanceof Error && e.message.startsWith("memoir: security:")) throw e;
  }
  fs.writeFileSync(filePath, content, "utf-8");
}

/**
 * Appends content to filePath after verifying it is not a symlink.
 */
function safeAppendFile(filePath: string, content: string): void {
  try {
    if (fs.lstatSync(filePath).isSymbolicLink()) {
      throw new Error(`memoir: security: refusing to append to symlink: ${filePath}`);
    }
  } catch (e: unknown) {
    if (e instanceof Error && e.message.startsWith("memoir: security:")) throw e;
  }
  fs.appendFileSync(filePath, content, "utf-8");
}

/** Strict pattern for session archive timestamps: "YYYY-MM-DDTHH:MM" */
const SAFE_TIMESTAMP_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export function ensureMemoirDir(projectRoot: string): void {
  const dir = getMemoirDir(projectRoot);
  fs.mkdirSync(path.join(dir, "sessions"), { recursive: true });
}

export function writeConfig(projectRoot: string, config: MemoirConfig): void {
  const p = path.join(getMemoirDir(projectRoot), "config.json");
  safeWriteFile(p, JSON.stringify(config, null, 2) + "\n");
}

export function writeCurrentMd(projectRoot: string, session: CurrentSession): void {
  const p = path.join(getMemoirDir(projectRoot), "current.md");
  const backup = p + ".bak";
  if (fs.existsSync(p)) {
    // Only copy if current.md itself is not a symlink
    try {
      if (!fs.lstatSync(p).isSymbolicLink()) {
        fs.copyFileSync(p, backup);
      }
    } catch {
      // ignore stat errors — file may have disappeared between existsSync and lstat
    }
  }
  safeWriteFile(p, formatCurrentMd(session));
  if (fs.existsSync(backup)) fs.unlinkSync(backup);
}

export function writeDecisionEntry(projectRoot: string, entry: DecisionEntry): void {
  const p = path.join(getMemoirDir(projectRoot), "decisions.md");
  const formatted = formatDecisionEntry(entry) + "\n";

  if (!fs.existsSync(p)) {
    safeWriteFile(p, "# memoir: decisions log\n\n" + formatted);
  } else {
    const existing = fs.readFileSync(p, "utf-8");
    const headerEnd = existing.indexOf("\n\n") + 2;
    const newContent =
      existing.slice(0, headerEnd) + formatted + existing.slice(headerEnd);
    safeWriteFile(p, newContent);
  }
}

export function archiveSession(projectRoot: string, archive: SessionArchive): void {
  const sessionsDir = path.join(getMemoirDir(projectRoot), "sessions");
  fs.mkdirSync(sessionsDir, { recursive: true });

  // Validate timestamp format before using it as a filename.
  // Only "YYYY-MM-DDTHH:MM" is accepted — prevents path traversal via
  // crafted timestamp strings (e.g. containing "../").
  if (!SAFE_TIMESTAMP_RE.test(archive.timestamp)) {
    throw new Error(`memoir: invalid session timestamp: "${archive.timestamp}"`);
  }

  // path.basename() as a second-line defence: strips any residual separators.
  const rawName = archive.timestamp.replace(/[:.]/g, "-") + ".md";
  const filename = path.basename(rawName);
  const p = path.join(sessionsDir, filename);

  safeWriteFile(p, formatSessionArchive(archive));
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
  safeWriteFile(p, lines.join("\n") + "\n");
}

function pruneOldSessions(projectRoot: string): void {
  // Use the validated readConfig() — never raw JSON.parse — so pruning
  // limits cannot be subverted via a malicious config.json.
  const config = readConfig(projectRoot);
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
