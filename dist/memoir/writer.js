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
exports.updateIndexMd = exports.archiveSession = exports.writeDecisionEntry = exports.writeCurrentMd = exports.writeConfig = exports.ensureMemoirDir = void 0;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const reader_js_1 = require("./reader.js");
const formatter_js_1 = require("./formatter.js");
function ensureMemoirDir(projectRoot) {
    const dir = (0, reader_js_1.getMemoirDir)(projectRoot);
    fs.mkdirSync(path.join(dir, "sessions"), { recursive: true });
}
exports.ensureMemoirDir = ensureMemoirDir;
function writeConfig(projectRoot, config) {
    const p = path.join((0, reader_js_1.getMemoirDir)(projectRoot), "config.json");
    fs.writeFileSync(p, JSON.stringify(config, null, 2) + "\n", "utf-8");
}
exports.writeConfig = writeConfig;
function writeCurrentMd(projectRoot, session) {
    const p = path.join((0, reader_js_1.getMemoirDir)(projectRoot), "current.md");
    const backup = p + ".bak";
    if (fs.existsSync(p)) {
        fs.copyFileSync(p, backup);
    }
    fs.writeFileSync(p, (0, formatter_js_1.formatCurrentMd)(session), "utf-8");
    if (fs.existsSync(backup))
        fs.unlinkSync(backup);
}
exports.writeCurrentMd = writeCurrentMd;
function writeDecisionEntry(projectRoot, entry) {
    const p = path.join((0, reader_js_1.getMemoirDir)(projectRoot), "decisions.md");
    const formatted = (0, formatter_js_1.formatDecisionEntry)(entry) + "\n";
    if (!fs.existsSync(p)) {
        fs.writeFileSync(p, "# memoir: decisions log\n\n" + formatted, "utf-8");
    }
    else {
        const existing = fs.readFileSync(p, "utf-8");
        const headerEnd = existing.indexOf("\n\n") + 2;
        const newContent = existing.slice(0, headerEnd) + formatted + existing.slice(headerEnd);
        fs.writeFileSync(p, newContent, "utf-8");
    }
}
exports.writeDecisionEntry = writeDecisionEntry;
function archiveSession(projectRoot, archive) {
    const sessionsDir = path.join((0, reader_js_1.getMemoirDir)(projectRoot), "sessions");
    fs.mkdirSync(sessionsDir, { recursive: true });
    const filename = `${archive.timestamp.replace(/[:.]/g, "-")}.md`;
    const p = path.join(sessionsDir, filename);
    fs.writeFileSync(p, (0, formatter_js_1.formatSessionArchive)(archive), "utf-8");
    pruneOldSessions(projectRoot);
}
exports.archiveSession = archiveSession;
function updateIndexMd(projectRoot) {
    const sessionsDir = path.join((0, reader_js_1.getMemoirDir)(projectRoot), "sessions");
    if (!fs.existsSync(sessionsDir))
        return;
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
    const p = path.join((0, reader_js_1.getMemoirDir)(projectRoot), "index.md");
    fs.writeFileSync(p, lines.join("\n") + "\n", "utf-8");
}
exports.updateIndexMd = updateIndexMd;
function pruneOldSessions(projectRoot) {
    const config = readConfigSafe(projectRoot);
    const sessionsDir = path.join((0, reader_js_1.getMemoirDir)(projectRoot), "sessions");
    if (!fs.existsSync(sessionsDir))
        return;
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
function readConfigSafe(projectRoot) {
    try {
        const p = path.join((0, reader_js_1.getMemoirDir)(projectRoot), "config.json");
        if (!fs.existsSync(p))
            return { rotate_sessions: 30, retention_days: 7 };
        return JSON.parse(fs.readFileSync(p, "utf-8"));
    }
    catch {
        return { rotate_sessions: 30, retention_days: 7 };
    }
}
