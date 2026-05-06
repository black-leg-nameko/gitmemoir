# git-memoir — 仕様書 v0.1

> Claude Codeに読み込ませる実装指示書。
> このファイルをプロジェクトルートに置き `claude` を起動すること。

---

## 0. コンテキスト: なぜ作るか

Claude Code はセッションをまたいで記憶を保持しない。
開発者は毎回「今どこまで作ったか・なぜそう決めたか」を再説明するために
平均 20 分を失っている（実測値, chudi.dev 2026）。

既存の解決策（claude-mem, ECC）は以下の問題を抱えている。

| 問題 | 詳細 |
|---|---|
| 依存が重い | SQLite + ChromaDB + ONNX + HuggingFace モデルが必要 |
| 複雑すぎる | claude-mem は v12 時点で 200 以上のリリース、regression 頻発 |
| LLM 呼び出しコスト | セッション圧縮のたびに API クレジットを消費 |
| git と分離 | コードの変化とコンテキストが別管理で乖離する |

**git-memoir が目指すポジション: "git と同じ体験で動くセッション記憶"**

```
git commit -m "feat: add auth"
# → 自動でセッション状態を .memoir/ に記録

# 翌日、新セッション開始
claude
# → "昨日の続きから始めます。auth 実装の途中です..." と自動注入
```

---

## 1. プロジェクト概要

| 項目 | 内容 |
|---|---|
| プロジェクト名 | git-memoir |
| 略称 | memoir |
| ターゲット | Claude Code / Cursor / Gemini CLI ユーザー |
| コア思想 | **Zero dependency · Plain Markdown · Git-native** |
| ライセンス | MIT |
| 実装言語 | TypeScript (Node.js ≥ 20) |
| インストール | `npx git-memoir init` 一発 |

---

## 2. 設計原則

### 原則 1: Zero external dependency
- npm install で入るのは TypeScript 型定義のみ
- DB なし。LLM API 呼び出しなし（オプション機能を除く）
- ストレージは `.memoir/` 以下の Plain Markdown と JSON

### 原則 2: Git-native
- `git commit` の post-commit hook として自然に動作
- `.memoir/` は `.gitignore` のデフォルト対象（個人記憶として扱う）
- チーム共有したい場合は `git memoir share` で CLAUDE.md に昇格できる

### 原則 3: Claude Code hooks に乗る
- Claude Code の公式 hook 機構（SessionStart / PostToolUse / PreCompact / Stop）をそのまま使用
- サイドカープロセス・デーモン不要
- hook スクリプトはシェルスクリプト（bash/sh）で記述し、Node.js 起動コストを避ける

### 原則 4: Token-aware
- セッション開始時の注入は先頭 300 トークン以内に収める
- 古いエントリは自動 rotate（デフォルト 7 日）
- 圧縮は LLM を使わず、ルールベースの要約（最新優先・重複排除）

### 原則 5: Opt-in progressive disclosure
```
Level 0: git commit hook のみ（デフォルト）
Level 1: Claude Code hooks 追加（/memoir setup で設定）
Level 2: LLM 要約オプション（MEMOIR_LLM=claude|gemini で有効化）
```

---

## 3. ディレクトリ構成

```
project-root/
├── .memoir/
│   ├── index.md          # セッション一覧（最新 30 件）
│   ├── current.md        # 現在進行中のセッション状態
│   ├── decisions.md      # アーキテクチャ決定記録（ADR lite）
│   ├── sessions/
│   │   ├── 2026-05-05T14-23.md
│   │   └── 2026-05-04T09-11.md
│   └── config.json       # memoir 設定
├── CLAUDE.md             # （memoir が管理しない。ユーザーが書く）
└── .git/
    └── hooks/
        └── post-commit   # memoir が自動追記
```

---

## 4. ファイルフォーマット

### 4.1 current.md

```markdown
# memoir: current session

updated: 2026-05-05T14:23:11+09:00
commit: abc1234 (feat: add JWT auth middleware)
branch: feature/auth

## what we're doing
JWT 認証ミドルウェアの実装。/api/auth/login エンドポイント完成済み。
次は /api/auth/refresh のリフレッシュトークン検証。

## files in focus
- src/middleware/auth.ts (メイン実装)
- src/routes/auth.ts (エンドポイント定義)
- tests/auth.test.ts (テスト: 3/7 パス中)

## decisions made this session
- JWT secret は環境変数 JWT_SECRET から取得（ハードコード禁止）
- トークン有効期限: access 15min / refresh 7days
- bcrypt rounds: 12（パフォーマンステスト後に決定）

## blocked / next
- [ ] refresh token の rotation 実装
- [ ] logout 時の token blacklist（Redis か DB か未決定）
- [ ] E2E テスト追加
```

### 4.2 decisions.md

```markdown
# memoir: decisions log

## 2026-05-05 | auth: JWT vs session cookie
**決定**: JWT を採用
**理由**: モバイルクライアント対応のため stateless が必要
**commit**: abc1234
**覆す条件**: SSR 主体になったら session cookie 再検討

## 2026-05-04 | db: ORM 選定
**決定**: Prisma を採用（Drizzle は見送り）
**理由**: チームの既存知識・型安全性
**commit**: def5678
**覆す条件**: Edge Runtime 対応が必要になったら Drizzle へ
```

### 4.3 セッションファイル (sessions/YYYY-MM-DDTHH-MM.md)

```markdown
# session: 2026-05-05T14:23

duration: 47min
commits: abc1234, bcd2345
files_touched: 8
tests_delta: +3 pass, 0 fail

## summary
JWT auth の基本実装完了。トークン検証・発行ロジック実装済み。
refresh token の rotation は次セッションへ持ち越し。

## key decisions
- JWT_SECRET を env から取得する設計を確立
- bcrypt rounds=12 に決定（rounds=10 は速いが YC の推奨 12 に従う）

## what broke
- tests/auth.test.ts の mock setup でハマった（30min 消費）
  → jest.mock のホイスティング問題。vi.mock に変更で解決

## context for next session
refresh_token_rotation ブランチを切って実装予定。
DB か Redis かの判断を先に下す必要あり。
```

---

## 5. Claude Code hooks 設定

`memoir setup` 実行後、`.claude/settings.json` に以下が追記される。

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

## 6. CLI コマンド仕様

### 6.1 `npx git-memoir init`

**目的**: プロジェクトへの初期セットアップ

```
処理:
1. .memoir/ ディレクトリ作成
2. .memoir/config.json 生成（デフォルト設定）
3. .gitignore に .memoir/ を追記（既存エントリ確認後）
4. .git/hooks/post-commit に memoir 呼び出しを追記
5. "memoir setup を実行して Claude Code hooks も設定できます" を表示
```

**エラー処理**:
- git リポジトリでない場合: エラー終了（git init を促す）
- .memoir/ が既存: `--force` フラグなしは差分のみ更新

---

### 6.2 `npx git-memoir snapshot`

**目的**: 現在のセッション状態をキャプチャして .memoir/ に書き込む

```
オプション:
  --trigger=<precompact|stop|manual|commit>
  --message="補足メッセージ"

処理:
1. git log -1 で最新コミット情報取得
2. git diff --name-only HEAD~1 HEAD で変更ファイル一覧取得
3. .memoir/current.md を更新
4. --trigger=stop|precompact の場合は sessions/ にもアーカイブ
5. トークン数チェック（300 token 超過警告）

出力:
  stdout: "memoir: snapshot saved → .memoir/current.md"
  exit 0 で成功（hook から呼ばれるため、非ゼロ終了は避ける）
```

**current.md の生成ロジック**:
- `## what we're doing` → git commit message から自動生成
- `## files in focus` → 直近 3 コミットの変更ファイルから抽出
- `## decisions made this session` → decisions.md の当日分を参照
- `## blocked / next` → 前回 current.md の `## blocked / next` を引継ぎ（ユーザーが更新するまで保持）

---

### 6.3 `npx git-memoir inject`

**目的**: SessionStart hook から呼ばれ、stdout にコンテキストを出力

```
処理:
1. .memoir/current.md を読み込む
2. .memoir/decisions.md の直近 5 件を読み込む
3. 300 トークン以内に収まるよう truncate
4. stdout に出力（Claude Code が自動的に system context に注入する）

出力フォーマット（stdout）:
---
memoir context (auto-injected)
last updated: 2026-05-05T14:23 | commit: abc1234

[current.md の内容]

recent decisions:
[decisions.md の直近 5 件]
---

注意: stdout への出力が Claude Code の context に注入される仕組みを利用。
stderr はログ用途のみ使用。
```

---

### 6.4 `npx git-memoir decision`

**目的**: アーキテクチャ決定を記録する

```bash
npx git-memoir decision "JWT を採用" \
  --reason="モバイル対応で stateless が必要" \
  --supersedes="session cookie 案"
```

```
処理:
1. decisions.md に新エントリを先頭追記
2. 現在の git commit hash を自動付与
3. current.md の "## decisions made this session" セクションに追記
```

---

### 6.5 `npx git-memoir status`

**目的**: 現在の memoir 状態を確認

```
出力例:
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

**目的**: Claude Code hooks を設定する（init とは別ステップ）

```
処理:
1. .claude/settings.json の存在確認
2. hooks セクションへの追記（既存 hooks を壊さない）
3. 設定後の確認表示

注意: Cursor / Gemini CLI 向けには --ide=cursor|gemini オプションで
      各ツールの hook フォーマットに変換して出力する
```

---

### 6.7 `npx git-memoir share`

**目的**: .memoir/decisions.md の内容を CLAUDE.md に昇格（チーム共有用）

```
処理:
1. decisions.md から "覆す条件" なしの確定済み決定のみ抽出
2. CLAUDE.md の "## Architecture Decisions" セクションに追記
3. 追記した内容を表示して確認を求める（--yes で skip）

用途:
  個人の作業記憶（.memoir/）からチームの共有知識（CLAUDE.md）へ昇格させるワークフロー
```

---

## 7. git post-commit hook の実装

`.git/hooks/post-commit` に追記する内容:

```bash
#!/bin/sh
# git-memoir: auto-snapshot on commit
if command -v npx >/dev/null 2>&1; then
  npx git-memoir snapshot --trigger=commit 2>/dev/null || true
fi
```

**重要**: `|| true` で memoir のエラーが git commit を妨げないようにする。

---

## 8. config.json スキーマ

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

## 9. トークン計算ロジック

LLM を呼び出さずにトークン数を近似する:

```typescript
// 近似式: 英語は 4 chars/token、日本語は 2 chars/token
function estimateTokens(text: string): number {
  const jpChars = (text.match(/[\u3000-\u9fff\uff00-\uffef]/g) || []).length;
  const otherChars = text.length - jpChars;
  return Math.ceil(jpChars / 2 + otherChars / 4);
}

function truncateToTokenLimit(text: string, limit: number): string {
  // 超過した場合は古いセクションから削る
  // "## decisions made this session" → "## blocked / next" の順で優先保持
}
```

---

## 10. パッケージ構成

```
git-memoir/
├── src/
│   ├── cli.ts              # CLI エントリポイント (commander.js)
│   ├── commands/
│   │   ├── init.ts
│   │   ├── snapshot.ts
│   │   ├── inject.ts
│   │   ├── decision.ts
│   │   ├── status.ts
│   │   ├── setup.ts
│   │   └── share.ts
│   ├── memoir/
│   │   ├── reader.ts       # .memoir/ ファイルの読み書き
│   │   ├── writer.ts
│   │   ├── formatter.ts    # Markdown 生成
│   │   └── tokenizer.ts    # トークン推定
│   ├── git/
│   │   ├── hooks.ts        # git hook の追記・管理
│   │   └── info.ts         # git log / diff の取得
│   └── hooks/
│       ├── claude-code.ts  # .claude/settings.json への追記
│       ├── cursor.ts
│       └── gemini.ts
├── scripts/
│   └── post-commit.sh      # hook テンプレート
├── package.json
├── tsconfig.json
└── README.md
```

**package.json の bin:**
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

依存は `commander` のみ（引数パース用）。

---

## 11. エラーハンドリング方針

| シナリオ | 挙動 |
|---|---|
| git リポジトリでない | `init` のみエラー終了。他コマンドは silent skip |
| .memoir/ が存在しない | 全コマンドが silent skip（init 誘導メッセージのみ） |
| hook からの呼び出しエラー | 必ず exit 0（開発体験を壊さない） |
| current.md が壊れている | バックアップして再生成 |
| git コマンドが見つからない | 警告のみ、memoir は動作継続 |

---

## 12. README の骨格（OSS 公開用）

```markdown
# git-memoir

> Claude Code のセッション記憶を git commit と同期する、最小限のツール。

## なぜ git-memoir か

- claude-mem: 強力だが SQLite + ChromaDB + ONNX が必要
- Everything Claude Code: 学習コストが高い
- **git-memoir: git commit したら記憶される。それだけ。**

## インストール

npx git-memoir init

## 使い方

git commit -m "feat: add auth"
# → .memoir/current.md が自動更新される

# 次のセッション開始時に自動注入される
claude

## 手動でコンテキストを確認

npx git-memoir status

## アーキテクチャ決定を記録

npx git-memoir decision "JWT を採用" --reason="stateless が必要"
```

---

## 13. フェーズ別実装計画

### Phase 1 (MVP / 〜2週間)
- [ ] `init` コマンド実装
- [ ] `snapshot --trigger=commit` 実装（post-commit hook 連携）
- [ ] `inject` コマンド実装（SessionStart hook 連携）
- [ ] `status` コマンド実装
- [ ] current.md / decisions.md フォーマット確定
- [ ] README 作成・GitHub 公開
- [ ] `npx git-memoir init` でワンコマンド動作確認

### Phase 2 (〜1ヶ月)
- [ ] `setup` コマンド（Cursor / Gemini CLI 対応）
- [ ] `decision` コマンド
- [ ] `share` コマンド
- [ ] PreCompact hook 対応
- [ ] トークン数の精度向上

### Phase 3 (〜3ヶ月)
- [ ] LLM 要約オプション（MEMOIR_LLM=claude）
- [ ] チーム共有モード（.memoir/ を git 管理対象にする設定）
- [ ] VS Code 拡張（セッション状態の可視化）
- [ ] `git memoir log` コマンド（セッション履歴のブラウズ）

---

## 14. Claude Code への実装指示

このファイルを読んだ上で、以下の順序で実装を進めること。

**Step 1**: `src/` ディレクトリ構成を作成し、TypeScript の型定義を先に書く
**Step 2**: `src/memoir/reader.ts` と `src/memoir/writer.ts` を実装（ファイル I/O の核心）
**Step 3**: `src/git/info.ts` を実装（`git log`・`git diff` のラッパー）
**Step 4**: `src/commands/init.ts` を実装・動作確認
**Step 5**: `src/commands/snapshot.ts` を実装・動作確認
**Step 6**: `src/commands/inject.ts` を実装・SessionStart hook で動作確認
**Step 7**: `src/commands/status.ts` を実装
**Step 8**: `package.json` の `bin` 設定・ビルド確認・`npx` での動作確認

各ステップ完了後に `git commit` を行うこと（memoir 自身がそのコミットを記録する動作確認になる）。

**テスト方針**: 単体テストより E2E を優先する。
`test/e2e/` に実際の git リポジトリを作成して init → commit → inject の一連フローをテストするスクリプトを書くこと。

---

*このファイルは git-memoir プロジェクトの実装仕様書です。*
*Claude Code はこのファイルを参照しながら実装を進めてください。*
