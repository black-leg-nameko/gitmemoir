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
exports.parseDecisionsTopN = exports.parseCurrentMd = exports.listSessionFiles = exports.readIndexMd = exports.readDecisionsMd = exports.readCurrentMd = exports.readConfig = exports.memoirExists = exports.getMemoirDir = void 0;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const types_js_1 = require("../types.js");
function getMemoirDir(projectRoot) {
    return path.join(projectRoot, ".memoir");
}
exports.getMemoirDir = getMemoirDir;
function memoirExists(projectRoot) {
    return fs.existsSync(getMemoirDir(projectRoot));
}
exports.memoirExists = memoirExists;
function readConfig(projectRoot) {
    const configPath = path.join(getMemoirDir(projectRoot), "config.json");
    if (!fs.existsSync(configPath))
        return { ...types_js_1.DEFAULT_CONFIG };
    try {
        const raw = fs.readFileSync(configPath, "utf-8");
        return { ...types_js_1.DEFAULT_CONFIG, ...JSON.parse(raw) };
    }
    catch {
        return { ...types_js_1.DEFAULT_CONFIG };
    }
}
exports.readConfig = readConfig;
function readCurrentMd(projectRoot) {
    const p = path.join(getMemoirDir(projectRoot), "current.md");
    if (!fs.existsSync(p))
        return null;
    return fs.readFileSync(p, "utf-8");
}
exports.readCurrentMd = readCurrentMd;
function readDecisionsMd(projectRoot) {
    const p = path.join(getMemoirDir(projectRoot), "decisions.md");
    if (!fs.existsSync(p))
        return null;
    return fs.readFileSync(p, "utf-8");
}
exports.readDecisionsMd = readDecisionsMd;
function readIndexMd(projectRoot) {
    const p = path.join(getMemoirDir(projectRoot), "index.md");
    if (!fs.existsSync(p))
        return null;
    return fs.readFileSync(p, "utf-8");
}
exports.readIndexMd = readIndexMd;
function listSessionFiles(projectRoot) {
    const sessionsDir = path.join(getMemoirDir(projectRoot), "sessions");
    if (!fs.existsSync(sessionsDir))
        return [];
    return fs
        .readdirSync(sessionsDir)
        .filter((f) => f.endsWith(".md"))
        .sort()
        .reverse();
}
exports.listSessionFiles = listSessionFiles;
function parseCurrentMd(raw) {
    const result = {};
    const updatedMatch = raw.match(/^updated: (.+)$/m);
    if (updatedMatch)
        result.updated = updatedMatch[1].trim();
    const commitMatch = raw.match(/^commit: (.+)$/m);
    if (commitMatch)
        result.commit = commitMatch[1].trim();
    const branchMatch = raw.match(/^branch: (.+)$/m);
    if (branchMatch)
        result.branch = branchMatch[1].trim();
    result.whatWereDoing = extractSection(raw, "what we're doing");
    result.decisionsThisSession = extractListItems(raw, "decisions made this session");
    result.blockedNext = extractChecklistItems(raw, "blocked / next");
    result.filesInFocus = extractListItems(raw, "files in focus");
    return result;
}
exports.parseCurrentMd = parseCurrentMd;
function parseDecisionsTopN(raw, n) {
    const blocks = raw.split(/^## /m).filter((b) => b.trim());
    return blocks.slice(0, n).map((block) => {
        const lines = block.trim().split("\n");
        const title = lines[0]?.trim() ?? "";
        const getField = (key) => lines.find((l) => l.startsWith(`**${key}**`))?.replace(`**${key}**: `, "").trim() ?? "";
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
exports.parseDecisionsTopN = parseDecisionsTopN;
function extractSection(raw, sectionName) {
    const re = new RegExp(`## ${escapeRe(sectionName)}\\n([\\s\\S]*?)(?=\\n## |$)`);
    const m = raw.match(re);
    return m ? m[1].trim() : "";
}
function extractListItems(raw, sectionName) {
    const section = extractSection(raw, sectionName);
    return section
        .split("\n")
        .filter((l) => l.startsWith("- "))
        .map((l) => l.replace(/^- /, "").trim());
}
// Like extractListItems but strips ALL leading [ ] / [x] checkbox prefixes
function extractChecklistItems(raw, sectionName) {
    return extractListItems(raw, sectionName).map((item) => item.replace(/^(\[[ xX]\] )+/, ""));
}
function escapeRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
