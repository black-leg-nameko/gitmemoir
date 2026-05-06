import * as fs from "fs";
import * as path from "path";

const HOOK_MARKER = "git-memoir";

interface HookStatus {
  sessionStart: boolean;
  preCompact: boolean;
  stop: boolean;
}

export function hasClaudeCodeHooks(projectRoot: string): HookStatus {
  const settingsPath = findSettingsJson(projectRoot);
  if (!settingsPath || !fs.existsSync(settingsPath)) {
    return { sessionStart: false, preCompact: false, stop: false };
  }

  try {
    const raw = fs.readFileSync(settingsPath, "utf-8");
    const settings = JSON.parse(raw);
    const hooks = settings?.hooks ?? {};

    return {
      sessionStart: hasHookEntry(hooks, "SessionStart"),
      preCompact: hasHookEntry(hooks, "PreCompact"),
      stop: hasHookEntry(hooks, "Stop"),
    };
  } catch {
    return { sessionStart: false, preCompact: false, stop: false };
  }
}

export function addClaudeCodeHooks(projectRoot: string): void {
  const settingsPath = findSettingsJson(projectRoot) ?? path.join(projectRoot, ".claude", "settings.json");

  fs.mkdirSync(path.dirname(settingsPath), { recursive: true });

  let settings: Record<string, unknown> = {};
  if (fs.existsSync(settingsPath)) {
    try {
      settings = JSON.parse(fs.readFileSync(settingsPath, "utf-8"));
    } catch {
      // corrupt — start fresh
    }
  }

  const hooks = (settings.hooks ?? {}) as Record<string, unknown[]>;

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

function hasHookEntry(hooks: Record<string, unknown>, event: string): boolean {
  const entries = hooks[event];
  if (!Array.isArray(entries)) return false;
  return entries.some((e) => JSON.stringify(e).includes(HOOK_MARKER));
}

function mergeHookEntry(existing: unknown[] | undefined, newEntry: unknown): unknown[] {
  const arr = Array.isArray(existing) ? existing : [];
  const alreadyPresent = arr.some((e) => JSON.stringify(e).includes(HOOK_MARKER));
  if (alreadyPresent) return arr;
  return [...arr, newEntry];
}

function findSettingsJson(projectRoot: string): string | null {
  const local = path.join(projectRoot, ".claude", "settings.json");
  if (fs.existsSync(local)) return local;
  const localAlt = path.join(projectRoot, ".claude", "settings.local.json");
  if (fs.existsSync(localAlt)) return localAlt;
  return local;
}
