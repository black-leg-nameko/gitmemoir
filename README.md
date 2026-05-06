# git-memoir

> Session memory for Claude Code, synced to every `git commit`.

**Zero dependencies · Plain Markdown · Git-native.**

```
git commit -m "feat: add auth"
# → .memoir/current.md updates automatically

# Next day, start a new session
claude
# → "Continuing from yesterday: JWT auth middleware half done..." injected automatically
```

---

## Why git-memoir?

Claude Code has no memory between sessions. Every time you open a new session, you spend ~20 minutes re-explaining where you left off and why you made certain decisions.

Existing solutions are too heavy:

| Tool | Problem |
|---|---|
| claude-mem | Requires SQLite + ChromaDB + ONNX + HuggingFace models |
| Hand-written CLAUDE.md | You forget to update it. It drifts from the code. |
| **git-memoir** | **Every `git commit` records your context automatically. That's it.** |

---

## Install

```bash
npx git-memoir init
```

Run inside any git repository. This sets up:

- `.memoir/` — session memory storage
- `.gitignore` entry for `.memoir/` (kept local by default)
- `.git/hooks/post-commit` — snapshots state on every commit

---

## Connect to Claude Code

```bash
npx git-memoir setup
```

Adds hooks to `.claude/settings.json`:

- **SessionStart** → injects previous session state at the start of each session
- **Stop / PreCompact** → saves current state when the session ends

---

## Usage

### Automatic (default)

```bash
git commit -m "feat: add auth"
# → .memoir/current.md updates automatically

# Start Claude Code the next day...
claude
# → Previous session context is injected automatically
```

### Manual snapshot

```bash
npx git-memoir snapshot
```

### Record an architecture decision

```bash
npx git-memoir decision "Use JWT" \
  --reason="need stateless auth for mobile clients"
```

Saved to `decisions.md` and included in the next session's injected context.

### Check current status

```bash
npx git-memoir status
```

```
memoir status
  project:        my-app
  last snapshot:  2026-05-05T14:23 (47 min ago)
  commit:         abc1234 feat: add JWT auth middleware
  sessions:       23 total, 7 days tracked
  decisions:      12 recorded
  current.md:     187 tokens (300 limit)
  hooks:          ✓ SessionStart  ✓ PreCompact  ✓ Stop
                  ✓ post-commit
```

### Share with your team (coming soon)

```bash
npx git-memoir share
# Promotes confirmed decisions from decisions.md to CLAUDE.md
```

---

## What gets stored

```
.memoir/
├── current.md      # Active session state (injected into Claude)
├── decisions.md    # Architecture decision log (ADR-lite)
├── index.md        # Session history index
├── sessions/       # Archived past sessions
│   ├── 2026-05-05T14-23.md
│   └── 2026-05-04T09-11.md
└── config.json     # Configuration
```

Example `current.md`:

```markdown
# memoir: current session

updated: 2026-05-05T14:23:11+00:00
commit: abc1234 (feat: add JWT auth middleware)
branch: feature/auth

## what we're doing
Implementing JWT auth middleware. /api/auth/login endpoint complete.
Next: refresh token validation for /api/auth/refresh.

## files in focus
- src/middleware/auth.ts
- src/routes/auth.ts
- tests/auth.test.ts (3/7 passing)

## decisions made this session
- JWT secret read from JWT_SECRET env var
- Token expiry: access 15min / refresh 7days

## blocked / next
- [ ] Implement refresh token rotation
- [ ] Token blacklist on logout (Redis vs DB — undecided)
```

---

## Design principles

- **Zero external dependency** — No DB, no LLM API calls (`commander` only)
- **Git-native** — Rides the `git commit` lifecycle naturally
- **Token-aware** — Injection stays under 300 tokens (configurable)
- **Opt-in** — `init` is all you need; hooks are optional

---

## Configuration

`.memoir/config.json`:

```json
{
  "retention_days": 7,
  "max_inject_tokens": 300,
  "rotate_sessions": 30,
  "decisions_in_inject": 5
}
```

---

## Requirements

- Node.js >= 20
- git >= 2.0
- Claude Code (for `setup` hooks)

---

## License

MIT
