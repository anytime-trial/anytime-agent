# anytime-agent

VS Code 拡張 **Anytime Agent**（`anytime-trial.anytime-agent`）のリポジトリ。

拡張の説明は [packages/vscode-agent-extension/README.ja.md](packages/vscode-agent-extension/README.ja.md)（[English](packages/vscode-agent-extension/README.md)）にある。

## 構成

npm workspace で 4 パッケージを持つ。

| パッケージ | 内容 |
| --- | --- |
| `packages/vscode-agent-extension` | 拡張本体と、同梱するスキル（`skills/`） |
| `packages/agent-core` | 拡張のロジック（状態ワーカー・記憶層・airspace） |
| `packages/section-lock-core` | セクションロックの判定 |
| `packages/vscode-common` | 日時整形・スキル配布・atomic write |

`section-lock-core`・`vscode-common` は、[anytime-markdown](https://github.com/anytime-trial/anytime-markdown) にある同名パッケージの複製である。片方を直したら、もう片方へ手で反映する。

git 実行ファイルの解決は、anytime-markdown が npm へ公開している `@anytime-trial/process-core` を使う。

## 開発

### devcontainer

VS Code でこのフォルダを開き、「Dev Containers: Reopen in Container」を実行する。初回はイメージを作り、`npm ci` まで自動で行う。

イメージには Node.js 24、git、gh、Claude Code、Codex、Gemini CLI、Kiro CLI、uv（Serena 用）が入る。

ホストの次のフォルダをコンテナへ渡す。無いフォルダは Docker が root 所有で作るので、起動前に `mkdir -p` で作っておく。

| ホスト | コンテナ | 用途 |
| --- | --- | --- |
| `~/.ssh` | `/home/user/.ssh` | git の push と pull |
| `~/.claude` | `/home/user/.claude` | Claude Code の設定と認証 |
| `~/.codex` | `/home/user/.codex` | Codex の設定と認証 |
| `~/.gemini` | `/home/user/.gemini` | Gemini CLI の設定 |
| `~/.kiro` | `/home/user/.kiro` | Kiro CLI の設定とサインイン |
| `~/Shared` | `/Shared` | 他のリポジトリ（anytime-markdown-docs など） |

`gh` はホストの環境変数 `GH_TOKEN` を使う。値はコンテナの作成時に決まるので、差し替えたら「Dev Containers: Rebuild Container」で作り直す。

### コマンド

devcontainer を使わない場合、Node.js は `.node-version` の版を使う。

```bash
npm ci
npm test            # 全パッケージの jest
npm run package     # vscode-common をビルドし、拡張を webpack する
bash scripts/vscode-extension/build-agent.sh   # VSIX を作り、開いている VS Code へ入れる
```

拡張のテストは `~/.claude` へフックを登録する経路を通る。手元で回すときも、CI と同じく `HOME` を一時フォルダへ向ける。

## anytime-markdown との取り決め

次の 2 つはコードを共有せずに両リポジトリで同じ規則を持つ。こちらを変えるときは相手も変える。

- 編集状況の読み出し（`packages/agent-core/__tests__/workerStatusContract.test.ts`）。読み手は markdown 拡張。
- 判断ログ `log.md` の置き場所（`packages/vscode-agent-extension/src/hooks/__tests__/taskRecordsDirContract.test.ts`）。読み手は Trail の取り込み。

## ライセンス

MIT
