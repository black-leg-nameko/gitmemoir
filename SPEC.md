# git-memoir — Design Specification v0.1

> Implementation reference for Claude Code.
> Place this file in the project root and launch `claude` to begin.

---

## 0. Context: Why build this?

Claude Code has no memory between sessions.
Developers lose ~20 minutes every session re-explaining "where we left off" and
"why we made that decision" (measured, chudi.dev 2026).

Existing solutions (claude-mem, ECC) have the following problems:

| Problem | Detail |
|---|---|
| Heavy dependencies | Requires SQLite + ChromaDB + ONNX + HuggingFace models |
| Too complex | claude-mem has 200+ releases by v12, frequent regressions |
| LLM call cost | Consumes API credits on every session compaction |
| Disconnected from git | Code changes and context are managed separately and drift apart |

**git-memoir's target position: "session memory that works just like git"**

```
git commit -m "feat: add auth"
# → session state saved to .memoir/ automatically

# Next day, start a new session
claude
# → "Continuing from yesterday: auth implementation in progress..." injected automatically
```

---

## 1. Project Overview

| Item | Detail |
|---|---|
| Project name | git-memoir |
| Short name | memoir |
| Target users | Claude Code / Cursor / Gemini CLI users |
| Core philosophy | **Zero dependency · Plain Markdown · Git-native** |
| License | MIT |
| Language | TypeScript (Node.js ≥ 20) |
| Install | `npx git-memoir init` — one command |

---

## 2. Design Principles

### Principle 1: Zero external dependency
- Only TypeScript type definitions installed via npm
- No DB. No LLM API calls (except optional features)
- Storage is Plain Markdown and JSON under `.memoir/`

### Principle 2: Git-native
- Runs naturally as a `git commit` post-commit hook
- `.memoir/` is gitignored by default (treated as personal memory)
- Use `git memoir share` to promote decisions to CLAUDE.md for team sharing

### Principle 3: Ride Claude Code hooks
- Uses Claude Code's official hook system (SessionStart / PostToolUse / PreCompact / Stop) directly
- No sidecar processes or daemons required
- Hook scripts written in shell (bash/sh) to avoid Node.js startup overhead

### Principle 4: Token-aware
- Injection at session start is capped at 300 tokens
- Old entries are rotated automatically (default: 7 days)
- Summarisation uses rule-based truncation without LLM calls (newest-first, deduplication)

### Principle 5: Opt-in progressive disclosure
```
Level 0: git commit hook only (default)
Level 1: Claude Code hooks added (configured via memoir setup)
Level 2: LLM summarisation option (enabled via MEMOIR_LLM=claude|gemini)
```

---

## 3. Directory Structure

```
project-root/
├── .memoir/
│   ├── index.md          # Session index (latest 30)
│   ├── current.md        # Active session state
│   ├── decisions.md      # Architecture decision log (ADR-lite)
│   ├── sessions/
│   │   ├── 2026-05-05T14-23.md
│   │   └── 2026-05-04T09-11.md
│   └── config.json       # memoir configuration
├── CLAUDE.md             # (not managed by memoir — written by the user)
└── .git/
    └── hooks/
        └── post-commit   # memoir appends to this automatically
```

---

## 4. File Formats

### 4.1 current.md

```markdown
# memoir: current session

updated: 2026-05-05T14:23:11+00:00
commit: abc1234 (feat: add JWT auth middleware)
branch: feature/auth

## what we're doing
Implementing JWT auth middleware. /api/auth/login endpoint complete.
Next: refresh token validation for /api/auth/refresh.

## files in focus
- src/middleware/auth.ts (main implementation)
- src/routes/auth.ts (endpoint definitions)
- tests/auth.test.ts (3/7 passing)

## decisions made this session
- JWT secret read from JWT_SECRET env var (no hardcoding)
- Token expiry: access 15min / refresh 7days
- bcrypt rounds: 12 (decided after performance testing)

## blocked / next
- [ ] Implement refresh token rotation
- [ ] Token blacklist on logout (Redis vs DB — undecided)
- [ ] Add E2E tests
```

### 4.2 decisions.md

```markdown
# memoir: decisions log

## 2026-05-05 | auth: JWT vs session cookie
**decision**: Use JWT
**reason**: Need stateless auth for mobile client support
**commit**: abc1234
**reversion**: Reconsider session cookies if SSR becomes primary

## 2026-05-04 | db: ORM selection
**decision**: Use Prisma (not Drizzle)
**reason**: Team familiarity and type safety
**commit**: def5678
**reversion**: Switch to Drizzle if Edge Runtime support is needed
```

### 4.3 Session files (sessions/YYYY-MM-DDTHH-MM.md)

```markdown
# session: 2026-05-05T14:23

duration: 47min
commits: abc1234, bcd2345
files_touched: 8
tests_delta: +3 pass, 0 fail

## summary
Completed basic JWT auth implementation. Token verification and issuance logic done.
Refresh token rotation carried over to next session.

## key decisions
- Established reading JWT_SECRET from env
- Settled on bcrypt rounds=12 (rounds=10 faster but following YC recommendation of 12)

## what broke
- Got stuck on mock setup in tests/auth.test.ts (30min)
  → jest.mock hoisting issue. Fixed by switching to vi.mock

## context for next session
Plan to branch off refresh_token_rotation and implement.
Need to decide DB vs Redis first.
```

---

## 5. Claude Code Hook Configuration

After running `memoir setup`, the following is added to `.claude/settings.json`:

```json
{
  "hooks": {
    "SessionStart": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "npx git-memoir inject"
          }
        ]
      }
    ],
    "PreCompact": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "npx git-memoir snapshot --trigger=precompact"
          }
        ]
      }
    ],
    "Stop": [
      {
        "hooks": [
          {
            "type": "command",
            "command": "npx git-memoir snapshot --trigger=stop"
          }
        ]
      }
    ]
  }
}
```

---

## 6. CLI Command Specification

### 6.1 `npx git-memoir init`

**Purpose**: Initial setup for a project

```
Steps:
1. Create .memoir/ directory
2. Generate .memoir/config.json (default settings)
3. Append .memoir/ to .gitignore (checks for existing entry first)
4. Append memoir invocation to .git/hooks/post-commit
5. Display "Run memoir setup to also configure Claude Code hooks (SessionStart / Stop)"
```

**Error handling**:
- Not a git repository: exit with error (prompt to run git init)
- .memoir/ already exists: without `--force`, update missing files only

---

### 6.2 `npx git-memoir snapshot`

**Purpose**: Capture current session state and write to `.memoir/`

```
Options:
  --trigger=<precompact|stop|manual|commit>
  --message="supplemental message"

Steps:
1. Get latest commit info via git log -1
2. Get changed file list via git diff --name-only HEAD~1 HEAD
3. Update .memoir/current.md
4. If --trigger=stop|precompact: also archive to sessions/
5. Token count check (warn if over 300 tokens)

Output:
  stdout: "memoir: snapshot saved → .memoir/current.md"
  Always exit 0 (called from hooks — non-zero exit must be avoided)
```

**current.md generation logic**:
- `## what we're doing` → auto-generated from git commit message
- `## files in focus` → extracted from changed files in the last 3 commits
- `## decisions made this session` → reads today's entries from decisions.md
- `## blocked / next` → carried over from previous current.md (held until user updates)

---

### 6.3 `npx git-memoir inject`

**Purpose**: Called from SessionStart hook; writes context to stdout

```
Steps:
1. Read .memoir/current.md
2. Read the latest 5 entries from .memoir/decisions.md
3. Truncate to fit within 300 tokens
4. Write to stdout (Claude Code injects this into the system context automatically)

Output format (stdout):
---
memoir context (auto-injected)
last updated: 2026-05-05T14:23 | commit: abc1234

[content of current.md]

recent decisions:
[latest 5 entries from decisions.md]
---

Note: stdout output is injected into Claude Code's context.
stderr is used for logging only.
```

---

### 6.4 `npx git-memoir decision`

**Purpose**: Record an architecture decision

```bash
npx git-memoir decision "Use JWT" \
  --reason="need stateless auth for mobile clients" \
  --supersedes="session cookie approach"
```

```
Steps:
1. Prepend new entry to decisions.md
2. Attach current git commit hash automatically
3. Append to "## decisions made this session" section of current.md
```

---

### 6.5 `npx git-memoir status`

**Purpose**: Show current memoir state

```
Example output:
memoir status
  project: my-app
  last snapshot: 2026-05-05T14:23 (47 min ago)
  commit: abc1234 feat: add JWT auth middleware
  sessions: 23 total, 7 days tracked
  decisions: 12 recorded
  current.md: 187 tokens (300 limit)
  hooks: ✓ SessionStart  ✓ PreCompact  ✓ Stop
         ✓ post-commit
```

---

### 6.6 `npx git-memoir setup`

**Purpose**: Configure Claude Code hooks (separate step from init)

```
Steps:
1. Check for .claude/settings.json
2. Append to hooks section (without breaking existing hooks)
3. Display confirmation of configuration

Note: For Cursor / Gemini CLI, use --ide=cursor|gemini to output
      hook configuration in each tool's format
```

---

### 6.7 `npx git-memoir share`

**Purpose**: Promote `.memoir/decisions.md` content to CLAUDE.md (for team sharing)

```
Steps:
1. Extract only confirmed decisions (those without a reversion condition) from decisions.md
2. Append to "## Architecture Decisions" section of CLAUDE.md
3. Display appended content and prompt for confirmation (--yes to skip)

Use case:
  Workflow to promote personal working memory (.memoir/) to shared team knowledge (CLAUDE.md)
```

---

## 7. git post-commit Hook Implementation

Content appended to `.git/hooks/post-commit`:

```bash
#!/bin/sh
# git-memoir: auto-snapshot on commit
if command -v npx >/dev/null 2>&1; then
  npx git-memoir snapshot --trigger=commit 2>/dev/null || true
fi
```

**Important**: `|| true` ensures memoir errors never block `git commit`.

---

## 8. config.json Schema

```json
{
  "$schema": "https://git-memoir.dev/config.schema.json",
  "version": 1,
  "retention_days": 7,
  "max_inject_tokens": 300,
  "rotate_sessions": 30,
  "decisions_in_inject": 5,
  "llm": {
    "enabled": false,
    "provider": null,
    "model": null
  },
  "ignore_patterns": [
    "node_modules/**",
    ".env*",
    "*.lock"
  ]
}
```

---

## 9. Token Estimation Logic

Approximates token count without an LLM call:

```typescript
// Approximation: ~4 chars/token for English, ~2 chars/token for CJK
function estimateTokens(text: string): number {
  const cjkChars = (text.match(/[\u3000-\u9fff\uff00-\uffef]/g) || []).length;
  const otherChars = text.length - cjkChars;
  return Math.ceil(cjkChars / 2 + otherChars / 4);
}

function truncateToTokenLimit(text: string, limit: number): string {
  // When over limit, drop sections starting from lowest priority
  // Priority (highest → lowest): "## what we're doing" → "## blocked / next"
  //   → "## files in focus" → "## decisions made this session"
}
```

---

## 10. Package Structure

```
git-memoir/
├── src/
│   ├── cli.ts              # CLI entry point (commander.js)
│   ├── commands/
│   │   ├── init.ts
│   │   ├── snapshot.ts
│   │   ├── inject.ts
│   │   ├── decision.ts
│   │   ├── status.ts
│   │   ├── setup.ts
│   │   └── share.ts
│   ├── memoir/
│   │   ├── reader.ts       # .memoir/ file reading and parsing
│   │   ├── writer.ts       # .memoir/ file writing
│   │   ├── formatter.ts    # Markdown generation
│   │   └── tokenizer.ts    # Token estimation
│   ├── git/
│   │   ├── hooks.ts        # git hook management
│   │   └── info.ts         # git log / diff wrappers
│   └── hooks/
│       ├── claude-code.ts  # .claude/settings.json management
│       ├── cursor.ts
│       └── gemini.ts
├── scripts/
│   └── post-commit.sh      # hook template
├── package.json
├── tsconfig.json
└── README.md
```

**package.json bin:**
```json
{
  "name": "git-memoir",
  "bin": {
    "git-memoir": "./dist/cli.js"
  },
  "engines": { "node": ">=20" },
  "dependencies": {
    "commander": "^12.0.0"
  },
  "devDependencies": {
    "typescript": "^5.0.0",
    "@types/node": "^20.0.0"
  }
}
```

Only one runtime dependency: `commander` (argument parsing).

---

## 11. Error Handling Policy

| Scenario | Behaviour |
|---|---|
| Not a git repository | `init` exits with error; other commands silent-skip |
| `.memoir/` does not exist | All commands silent-skip (with init prompt message) |
| Error called from hook | Always exit 0 (do not break the developer experience) |
| current.md is corrupted | Back up and regenerate |
| git command not found | Warn only; memoir continues |

---

## 12. Implementation Phases

### Phase 1 (MVP)
- [x] `init` command
- [x] `snapshot --trigger=commit` (post-commit hook integration)
- [x] `inject` command (SessionStart hook integration)
- [x] `status` command
- [x] current.md / decisions.md format finalised
- [x] README created, published to GitHub
- [x] One-command setup via `npx git-memoir init`

### Phase 2
- [ ] `setup` command (Cursor / Gemini CLI support)
- [ ] `decision` command
- [ ] `share` command
- [ ] PreCompact hook support
- [ ] Improved token count accuracy

### Phase 3
- [ ] LLM summarisation option (`MEMOIR_LLM=claude`)
- [ ] Team sharing mode (make `.memoir/` git-tracked via config)
- [ ] VS Code extension (session state visualisation)
- [ ] `git memoir log` command (browse session history)

---

## 13. Implementation Guide for Claude Code

After reading this file, implement in the following order:

**Step 1**: Create `src/` directory structure; write TypeScript type definitions first  
**Step 2**: Implement `src/memoir/reader.ts` and `src/memoir/writer.ts` (core file I/O)  
**Step 3**: Implement `src/git/info.ts` (`git log` / `git diff` wrappers)  
**Step 4**: Implement and verify `src/commands/init.ts`  
**Step 5**: Implement and verify `src/commands/snapshot.ts`  
**Step 6**: Implement and verify `src/commands/inject.ts` via SessionStart hook  
**Step 7**: Implement `src/commands/status.ts`  
**Step 8**: Configure `package.json` `bin`, verify build, confirm `npx` invocation  

Commit after each step (memoir itself will record those commits — good integration test).

**Testing strategy**: Prioritise E2E over unit tests.  
Write a script under `test/e2e/` that creates a real git repository and exercises the full init → commit → inject flow.

---

*This file is the implementation specification for the git-memoir project.*
*Claude Code should refer to this file throughout implementation.*
