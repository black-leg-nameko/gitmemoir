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
exports.runInit = void 0;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const info_js_1 = require("../git/info.js");
const reader_js_1 = require("../memoir/reader.js");
const writer_js_1 = require("../memoir/writer.js");
const hooks_js_1 = require("../git/hooks.js");
const types_js_1 = require("../types.js");
function runInit(cwd, options = {}) {
    if (!(0, info_js_1.isGitRepo)(cwd)) {
        console.error("memoir: error: not a git repository. Run 'git init' first.");
        process.exit(1);
    }
    const root = (0, info_js_1.getProjectRoot)(cwd);
    if ((0, reader_js_1.memoirExists)(root) && !options.force) {
        console.log("memoir: .memoir/ already exists. Updating missing files only.");
        updateMissing(root);
    }
    else {
        (0, writer_js_1.ensureMemoirDir)(root);
        (0, writer_js_1.writeConfig)(root, { ...types_js_1.DEFAULT_CONFIG });
        console.log("memoir: created .memoir/");
    }
    addGitignoreEntry(root);
    (0, hooks_js_1.addPostCommitHook)(root);
    console.log("memoir: init complete.");
    console.log("");
    console.log("  Next: run 'npx git-memoir setup' to add Claude Code hooks (SessionStart / Stop).");
}
exports.runInit = runInit;
function updateMissing(root) {
    (0, writer_js_1.ensureMemoirDir)(root);
    const configPath = path.join((0, reader_js_1.getMemoirDir)(root), "config.json");
    if (!fs.existsSync(configPath)) {
        (0, writer_js_1.writeConfig)(root, { ...types_js_1.DEFAULT_CONFIG });
        console.log("memoir: created missing config.json");
    }
}
function addGitignoreEntry(root) {
    const gitignorePath = path.join(root, ".gitignore");
    const entry = ".memoir/";
    if (fs.existsSync(gitignorePath)) {
        const content = fs.readFileSync(gitignorePath, "utf-8");
        if (content.includes(entry))
            return;
        fs.appendFileSync(gitignorePath, "\n" + entry + "\n", "utf-8");
        console.log("memoir: added .memoir/ to .gitignore");
    }
    else {
        fs.writeFileSync(gitignorePath, entry + "\n", "utf-8");
        console.log("memoir: created .gitignore with .memoir/ entry");
    }
}
