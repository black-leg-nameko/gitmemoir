# git-memoir

> Claude Code のセッション記憶を `git commit` と同期する、最小限のツール。

**依存ゼロ・Markdown のみ・git ネイティブ。**

```
git commit -m "feat: add auth"
# → .memoir/current.md が自動更新される

# 翌日、新セッション開始
claude
# → "昨日の続きから始めます。auth 実装の途中です..." と自動注入
```

---

## なぜ git-memoir か

Claude Code はセッションをまたいで記憶を保持しない。  
毎回「どこまで作ったか」「なぜそう決めたか」を再説明するために **平均20分**を失っている。

既存の解決策は重すぎる:

| ツール | 問題 |
|---|---|
| claude-mem | SQLite + ChromaDB + ONNX + HuggingFace モデルが必要 |
| 手書きCLAUDE.md | 更新を忘れる。git と乖離する |
| **git-memoir** | **`git commit` したら自動で記録。それだけ。** |

---

## インストール

```bash
npx git-memoir init
```

git リポジトリの中で実行するだけ。以下が自動でセットアップされます:

- `.memoir/` ディレクトリ（セッション記憶の保存先）
- `.gitignore` への `.memoir/` 追記（個人記憶として扱う）
- `.git/hooks/post-commit`（`git commit` のたびに自動スナップショット）

---

## Claude Code との連携

```bash
npx git-memoir setup
```

`.claude/settings.json` に以下の hooks が追記されます:

- **SessionStart** → セッション開始時に前回の状態を自動注入
- **Stop / PreCompact** → セッション終了時に状態を自動保存

---

## 使い方

### 基本フロー（自動）

```bash
git commit -m "feat: add auth"
# → .memoir/current.md が自動更新される

# 翌日 claude を起動すると...
# → 前回のセッション状態が自動でコンテキストに注入される
```

### 手動スナップショット

```bash
npx git-memoir snapshot
```

### アーキテクチャ決定を記録

```bash
npx git-memoir decision "JWT を採用" \
  --reason="モバイル対応で stateless が必要"
```

`decisions.md` に記録され、次回セッションの注入コンテキストに含まれます。

### 現在の状態を確認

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

### チームへの共有（将来）

```bash
npx git-memoir share
# decisions.md の確定済み決定を CLAUDE.md に昇格
```

---

## `.memoir/` の構造

```
.memoir/
├── current.md      # 現在進行中のセッション状態（Claude に注入される）
├── decisions.md    # アーキテクチャ決定記録（ADR lite）
├── index.md        # セッション一覧
├── sessions/       # 過去セッションのアーカイブ
│   ├── 2026-05-05T14-23.md
│   └── 2026-05-04T09-11.md
└── config.json     # 設定
```

`current.md` の例:

```markdown
# memoir: current session

updated: 2026-05-05T14:23:11+09:00
commit: abc1234 (feat: add JWT auth middleware)
branch: feature/auth

## what we're doing
JWT 認証ミドルウェアの実装。/api/auth/login エンドポイント完成済み。
次は /api/auth/refresh のリフレッシュトークン検証。

## files in focus
- src/middleware/auth.ts
- src/routes/auth.ts
- tests/auth.test.ts (3/7 パス中)

## decisions made this session
- JWT secret は環境変数 JWT_SECRET から取得
- トークン有効期限: access 15min / refresh 7days

## blocked / next
- [ ] refresh token の rotation 実装
- [ ] logout 時の token blacklist（Redis か DB か未決定）
```

---

## 設計原則

- **Zero external dependency** — DB なし、LLM API なし（`commander` のみ）
- **Git-native** — `git commit` のライフサイクルに乗る
- **Token-aware** — 注入は 300 トークン以内（設定可）
- **Opt-in** — `init` だけで動く。hooks は任意

---

## 設定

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

## 動作環境

- Node.js >= 20
- git >= 2.0
- Claude Code（`setup` コマンドで hooks 設定）

---

## ライセンス

MIT
