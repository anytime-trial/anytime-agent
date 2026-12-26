# CLAUDE.md（anytime-agent プロジェクト固有）

更新日: 2026-12-26

> 汎用の作業スタイル・Git・サブエージェント・応答ルールは `~/.claude/CLAUDE.md`（global）、ツール中立規約（リポジトリ構成・モノレポ・検証コマンド・Git 基本）は `AGENTS.md`（重複時はそちらが優先）。本ファイルは Claude 固有の補足のみ。

@AGENTS.md

## ドキュメント保存先（docsRoot）

- docsRoot: /Shared/anytime-markdown-docs
- spec / proposal / plan / review / report は docsRoot 配下へ出力する（コード repo 内に置かない）。
- スキル・ドキュメント内の `<docsRoot>` は本節の値に読み替える。スキル本文へ絶対パスを直接書かない。`anytime-dev-cycle` の preflight.cjs は本節の `- docsRoot:` 行を自動解決する。

## What 承認

- What 承認は人へ聞く。本リポジトリには mcp-trail の登録が無く、ドクトリン接地判断による代行は成立しない。
- 結果はタスクの log.md に `承認` として追記する。書式は `<docsRoot>/guideline/document-definition/judgment-log.ja.md` §4 にある。

## 修正方針の既定: ベストプラクティス案

- 修正方針は提示せず、根本構造を整える方向で実装まで進める。リファクタリング・再設計・抽象化を伴ってよい。
- パッケージ追加・更新、破壊的操作、リモート push・本番リリース、永続データ書込は従来どおり人へ聞く。
- 採った方針、却下した安定性優先案と理由、想定される失敗シナリオを応答またはコミット本文に 1 行以上残す。
- 明らかに割に合わない場合（変更範囲が要求に不釣り合い・受入合格済み機能の作り直し等）は自動選択せず、理由を添えて人へ聞く。

## 並行セッション検知（airspace）

- 台帳は `<git-common-dir>/anytime/claims/*.json`。全 worktree で共有。1 セッション 1 ファイルで `sessionId` / `pid` / `starttime` / `worktree` / `branch` / `updatedAt` を持つ。
- 生存判定は `updatedAt` でなくプロセス実在（`/proc/<pid>` 実在・`comm` が claude・非ゾンビ・`starttime` 一致の 4 条件）。`updatedAt` が古くてもプロセスが生きていれば衝突相手。
- 判定単位は worktree。worktree 作成・長時間タスク前に `claims/` を確認し、自分以外の生存クレームが同一 worktree を保持していれば相手の終了を待つか `git worktree add` で分離する。
- Bash ゲートは破壊的 git を分類し、他者の生存クレームがある対象への作業ツリー破棄系は deny、それ以外は warn。`git worktree remove` は保持者がいれば deny。脱出口はコマンド行の `ANYTIME_AIRSPACE=off`（ユーザー確認済みの場合のみ）。
- `/clear` は `sessionId` だけを変え pid は生きるため、単独作業でも自分の旧クレームと衝突して永久 deny になり得る。その場合は旧クレームファイルの削除を検討する。

## 開発基本スキル

- 開発指示（実装・修正・リファクタ・一気通貫、Codex への委譲、サブエージェント回転）は `anytime-dev-cycle` スキル（`.claude/skills/anytime-dev-cycle/`）を基本として実行する。入口 3 モード・工程ルート・ゲートは同スキルを参照する。
- 本編の前に、毎回プリフライト（`node .claude/skills/anytime-dev-cycle/preflight.cjs --if-needed`）を実行する。環境の検査は初回とスキル更新後だけ行い、並行セッションは毎回調べる。
- `.claude/skills/` に `anytime-dev-cycle` が無ければ、VS Code で本リポジトリを開いて拡張に配置させる。配置前は `packages/vscode-agent-extension/skills/anytime-dev-cycle/` を直接読む。
