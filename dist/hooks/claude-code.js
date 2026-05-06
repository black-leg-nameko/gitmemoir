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
exports.addClaudeCodeHooks = exports.hasClaudeCodeHooks = void 0;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const HOOK_MARKER = "git-memoir";
function hasClaudeCodeHooks(projectRoot) {
    const files = findAllSettingsFiles(projectRoot);
    if (files.length === 0) {
        return { sessionStart: false, preCompact: false, stop: false };
    }
    const status = { sessionStart: false, preCompact: false, stop: false };
    for (const settingsPath of files) {
        try {
            const raw = fs.readFileSync(settingsPath, "utf-8");
            const settings = JSON.parse(raw);
            const hooks = settings?.hooks ?? {};
            if (hasHookEntry(hooks, "SessionStart"))
                status.sessionStart = true;
            if (hasHookEntry(hooks, "PreCompact"))
                status.preCompact = true;
            if (hasHookEntry(hooks, "Stop"))
                status.stop = true;
        }
        catch {
            // skip corrupt file
        }
    }
    return status;
}
exports.hasClaudeCodeHooks = hasClaudeCodeHooks;
function addClaudeCodeHooks(projectRoot) {
    const settingsPath = findSettingsJson(projectRoot) ?? path.join(projectRoot, ".claude", "settings.json");
    fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
    let settings = {};
    if (fs.existsSync(settingsPath)) {
        try {
            settings = JSON.parse(fs.readFileSync(settingsPath, "utf-8"));
        }
        catch {
            // corrupt — start fresh
        }
    }
    const hooks = (settings.hooks ?? {});
    hooks["SessionStart"] = mergeHookEntry(hooks["SessionStart"], {
        hooks: [{ type: "command", command: "npx git-memoir inject" }],
    });
    hooks["PreCompact"] = mergeHookEntry(hooks["PreCompact"], {
        hooks: [{ type: "command", command: "npx git-memoir snapshot --trigger=precompact" }],
    });
    hooks["Stop"] = mergeHookEntry(hooks["Stop"], {
        hooks: [{ type: "command", command: "npx git-memoir snapshot --trigger=stop" }],
    });
    settings.hooks = hooks;
    fs.writeFileSync(settingsPath, JSON.stringify(settings, null, 2) + "\n", "utf-8");
}
exports.addClaudeCodeHooks = addClaudeCodeHooks;
function hasHookEntry(hooks, event) {
    const entries = hooks[event];
    if (!Array.isArray(entries))
        return false;
    return entries.some((e) => JSON.stringify(e).includes(HOOK_MARKER));
}
function mergeHookEntry(existing, newEntry) {
    const arr = Array.isArray(existing) ? existing : [];
    const alreadyPresent = arr.some((e) => JSON.stringify(e).includes(HOOK_MARKER));
    if (alreadyPresent)
        return arr;
    return [...arr, newEntry];
}
// memoir always writes to settings.json (never settings.local.json, which Claude Code manages)
function findSettingsJson(projectRoot) {
    return path.join(projectRoot, ".claude", "settings.json");
}
// For status checks, search both settings files
function findAllSettingsFiles(projectRoot) {
    const candidates = [
        path.join(projectRoot, ".claude", "settings.json"),
        path.join(projectRoot, ".claude", "settings.local.json"),
    ];
    return candidates.filter((p) => fs.existsSync(p));
}
