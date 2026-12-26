---
name: production-release
description: Anytime Agent 拡張の本番リリース手順。「リリース」「本番リリース」「拡張機能をリリース」「Marketplace に公開」「バージョンを上げてリリース」などの指示で使用する。VSIX を手元で作るだけの依頼には使わない（`scripts/vscode-extension/build-agent.sh` で足りる）。
---

# Anytime Agent 本番リリース

更新日: 2026-12-26

Anytime Agent 拡張（`anytime-trial.anytime-agent`）を Marketplace へ公開する手順。公開は `main` への push で CI（`.github/workflows/ci.yml` の `publish-agent`）が行う。設計書は `<docsRoot>/spec/32.agent/01.vscode-agent-extension/release-pipeline.ja.md`。

## 実行モデル

- メインの既定モデルで実施する。高コストのモデルへ切り替わっていれば、既定へ戻してから始める。作業の中心はコマンド実行と結果の突合で、モデルを上げても検出力は変わらない。
- 失敗の調査など判断が要る局面で、effort を一時的に上げてよい。
- 「リリースして」「公開して」と明示した指示を、本手順の push（段 8）と PR のマージ（段 9）の承認とみなす。VSIX の作成や版上げだけの依頼、スキルの起動そのものは承認にならない。他の push・破壊的操作にも及ばない。
- 段 8 の push の前に、ブランチ・版・コミットの SHA を人へ示す。

## 手順

### 段 1: 事前確認

```bash
git branch --show-current   # develop であること
git status                  # 未コミットの変更が無いこと
git fetch origin main       # main は GitHub 上のマージで進む。以降は origin/main を基準にする
git pull origin develop     # 最新にする（origin に develop が無ければ段 8 の push で作られる）
git switch -c feature/release-agent-v<version>   # 版と CHANGELOG はこの作業ブランチで直す
```

- 永続ブランチへ直接コミットしない。版上げも例外ではなく、ゲートの脱出口（`ANYTIME_ALLOW_PERSISTENT_BRANCH_COMMIT`）は使わない。
- 未コミットの変更があれば、コミット・退避・破棄のどれにするかを人へ聞く。
- **切り出し元の版を確かめる。** anytime-markdown に agent 拡張と `publish-agent` ジョブが残っている間は、両方で別々に版を上げない。

  ```bash
  gh api "repos/anytime-trial/anytime-markdown/contents/packages/vscode-agent-extension/package.json?ref=develop" \
    -H "Accept: application/vnd.github.raw" | grep '"version"'
  ```

  404 なら切り出し元から除かれている。本リポジトリより新しい版が返ったら止めて、人へ報告する。

### 段 2: バージョン更新

公開の判定は `packages/vscode-agent-extension/package.json` の `version` で行う（タグ `agent-v<version>`）。

| 同期セット（同じ版にする） | 上げないもの |
| --- | --- |
| `package.json`（root）、`packages/vscode-agent-extension/package.json` | `agent-core`・`process-core`・`section-lock-core`・`vscode-common`（独立した版。webpack が同梱する） |

- 版は `x.y.z` の形にする。prerelease（`-beta.1` など）は判定スクリプトが拒む。
- 2 つの `package.json` を手で直したあと、`npm install --package-lock-only --ignore-scripts` で `package-lock.json` を合わせる。差分が版の行だけであることを `git diff package-lock.json` で確かめる。依存の版が動いたら止めて、人へ聞く（パッケージの更新は都度承認）。
- 同梱スキルを直していれば、`packages/vscode-agent-extension/skills/manifest.json` の版が上がっていることを確かめる。上がっていないスキルは、導入済みの環境で置き換わらない。

### 段 3: CHANGELOG 更新

`packages/vscode-agent-extension/CHANGELOG.md`（英語）と `CHANGELOG.ja.md`（日本語）を同時に直す。

- `## [Unreleased]` の下の項目を `## [x.y.z] - YYYY-MM-DD` の節へ移し、`## [Unreleased]` は空で残す。
- 節の見出しは、英語が Added / Changed / Fixed / Removed / Security、日本語が 追加 / 変更 / 修正 / 削除 / セキュリティ。
- `git log origin/main..develop --oneline` と突き合わせ、利用者に見える変更の書き漏れを足す。内容を人に確認してもらう。

### 段 4: セキュリティ監査

```bash
npm audit --audit-level=high
```

critical / high があれば、該当パッケージの更新を人に承認してもらってから直す。直したら段 5 をやり直す。

### 段 5: テスト・ビルド検証

ワークスペースごとに実行する。まとめて流すと、どこで落ちたかが分かりにくい。`HOME` は一時フォルダへ向ける（拡張のテストが `~/.claude` へフックを登録する経路を通るため）。

```bash
(
  export HOME="$(mktemp -d)"
  npm run test:release || exit 1
  for ws in $(node -p "require('./package.json').workspaces.join(' ')"); do
    echo "== $ws"
    npm test -w "$ws" || exit 1
  done
  # 保護領域への副作用が無いこと
  if [ -e "$HOME/.claude" ] || [ -e "$HOME/.vscode-server" ]; then
    echo "protected-path side effect under isolated HOME" >&2
    exit 1
  fi
  npm run package || exit 1
)
echo "exit=$?"   # 0 以外なら段 6 へ進まない
```

- サブシェルで囲むのは、一時フォルダの `HOME` を後の `git`・`gh` へ持ち越さないためである。
- 各行に `|| exit 1` を付けるのは、失敗で確実に止めるためである。`set -e` は、ブロックが `&&` や `if` の中で実行されると効かない。
- 型検査は ts-jest だけが行う。テストを省いてビルドだけで済ませない。
- 失敗したら原因を直す。テストを書き換えて通さない。

### 段 5.5: テスト仕様書の内容確認

対象は、段 3 で CHANGELOG の「追加」（Added）に書いた項目とする。1 項目を 1 つの新機能として数える。自動テストで確かめる振る舞いを持たない項目（スキルの文書だけの追加など）は除き、除いた項目を報告する。対象が 0 件なら「新機能なし」と報告して段 6 へ進む。

1. 新機能ごとに、テスト仕様書を `anytime-doc-authoring` §7 の手順で作る。同じ対象の仕様書があれば更新する。
2. 仕様書のパスと要確認点を人へ示し、自動テストの内容が仕様の意図に合っているかを AskUserQuestion で聞く。結果が全件 PASS でも省かない。
3. 合格なら、`git -C <docsRoot>` で仕様書だけをファイル名を指定してコミットし、SHA を控える。
4. リリースのタスク（`<docsRoot>/records/tasks/TASK-<YYYYMMDD>-agent-production-release/log.md`）に追記してコミットする。

   ```markdown
   - 決定: <機能> のテスト内容は合格（人）。理由: <人が確かめた内容>。テスト仕様書: <パス>@<手順 3 の SHA>、テストの基準: <sourceCommit>
   ```

5. 不合格なら段 6 へ進まない。`git worktree add` で分けた作業ブランチで直し、`develop` へマージして段 5 からやり直す。

### 段 6・7: VSIX の作成と手元への導入

```bash
bash scripts/vscode-extension/build-agent.sh
```

`scripts/vscode-extension/dist/anytime-agent.vsix` ができ、手元の VS Code へ入る。公開されるのは CI が作る VSIX で、この VSIX ではない。

- CLI は `@vscode/vsce` を exact 固定で呼ぶ。別名の `vsce` は凍結された非推奨パッケージで、公開がタイムアウトする。
- 版の正は `ci.yml` の `env.VSCE_SPEC`。`build-agent.sh` の既定値と同じにする。上げるときは両方を同時に直す。

### 段 8: コミット・マージ・push

```bash
cd "$(git rev-parse --show-toplevel)"
git branch --show-current     # feature/release-agent-v<version> であること
git status --porcelain
git add package.json package-lock.json packages/vscode-agent-extension/package.json \
  packages/vscode-agent-extension/CHANGELOG.md packages/vscode-agent-extension/CHANGELOG.ja.md
git diff --cached --stat      # 上の 5 ファイルだけであること
git commit -m "release: agent v<version>"
# ここでマージ前レビュー（pr-review-toolkit:code-reviewer）を行い、error / warn を直す
git switch develop
git merge --no-ff feature/release-agent-v<version>
git branch -d feature/release-agent-v<version>
RELEASE_SHA="$(git rev-parse HEAD)"   # 以降の CI の確認とマージは、この SHA で絞る
git push origin develop
```

- マージ前レビューは省かない。対象は 5 ファイルで、版の食い違いと CHANGELOG の英日の差を見てもらう。
- 身に覚えのない変更が `git status` に出たら、コミットせず止めて確認する。
- push が拒まれたら `git pull --rebase origin develop` のあと、段 5 からやり直す。

### 段 8.5: CI 検証ゲート

```bash
gh run list --commit "$RELEASE_SHA" --event push
gh run watch <run-id> --exit-status
```

- `--commit` で絞るのは、直近の 1 件が今回の push の実行とは限らないためである。0 件なら登録を待って取り直す。

失敗したら原因を直し、**段 5 からやり直す**。

**ループバックルール**: 段 5 を通ったあと、段 9 のマージまでにコードを直したら、規模に関わらず段 5 へ戻る。

### 段 9: PR 作成・マージ

```bash
gh pr create --base main --head develop --title "release: agent v<version>" --body "agent v<version> リリース"
gh pr checks <番号> --watch
gh pr merge <番号> --merge --match-head-commit "$RELEASE_SHA"
```

- `--match-head-commit` は、検証した後で `develop` に別の変更が入っていたらマージを拒む。拒まれたら段 5 からやり直す。
- `main` 向け PR の CI は `npm audit` も回す。全部通ってからマージする。
- squash と rebase は使わない。`develop` と `main` の履歴が分かれ、次の PR が競合する。
- 競合したら、`git fetch origin main` のあと、`develop` から切った作業ブランチで `git merge origin/main` して解決する。`develop` へマージし、段 5 からやり直す。

マージ後、`main` への push で CI が次を行う。

1. テスト・ビルド・VSIX の作成（`ci` ジョブ）
2. 公開の判定（`release-check` ジョブ。`scripts/release/check-publish.mjs`）
3. Marketplace へ公開（`publish-agent` ジョブ）
4. タグ `agent-v<version>` と GitHub Release の作成（`release-agent` ジョブ。VSIX を添付）

### 段 10: 公開確認

```bash
MERGE_SHA="$(gh pr view <番号> --json mergeCommit --jq .mergeCommit.oid)"
gh run list --commit "$MERGE_SHA" --event push
gh run view <run-id> --log | grep -E "publish=|reason=|release="
git ls-remote --tags origin "agent-v<version>"
gh release view "agent-v<version>"
npx @vscode/vsce@4.1.1 show anytime-trial.anytime-agent --json | grep -m1 '"version"'
```

判定の結果（`reason`）の読み方:

| `reason` | 意味 | 対処 |
| --- | --- | --- |
| `new-version` | 公開した | タグと Marketplace の版を確かめる |
| `tag-exists` | このリポジトリから公開済み | 版を上げ忘れていないかを確かめる |
| `already-on-marketplace` | Marketplace に同じ版があるが、タグが無い | 下の「公開済みでタグが無い」 |

## 失敗時の復旧

`gh run rerun` は、このリポジトリのトークンでは拒まれることがある。その場合は、人が GitHub の画面で Re-run failed jobs を押す。

| 状況 | 対処 |
| --- | --- |
| 公開のステップが認証で失敗 | Trusted Publishing のポリシーが無いか、値が合っていない。下の「Trusted Publishing のポリシー」の 4 項目と突き合わせ、人が直してから、失敗したジョブを再実行する。`main` の VSIX は 30 日残る。過ぎていたら全ジョブを再実行する |
| 公開のステップが途中で失敗 | 先に Marketplace の版を確かめる（段 10 の `vsce show`）。まだ出ていなければ、失敗したジョブを再実行する。OIDC のトークンは 1 回しか交換できず、Marketplace の資格情報は 15 分で切れる。既に出ていれば再実行しない（同じ版の再公開は拒まれる）。下の「公開済みでタグが無く、再実行もできない」へ進む |
| タグはできたが GitHub Release が無い | 失敗したジョブを再実行する。タグがそのコミットを指していれば、Release だけを作る（`release=true`） |
| 判定のステップが失敗（Marketplace の照会） | 時間を置いて再実行する。照会できないまま公開しない作りである |
| 公開済みでタグが無い（`release-agent` ジョブが失敗した） | 失敗したジョブを再実行する。タグと Release を作る。判定の結果は元の実行のものが使われる |
| 公開済みでタグが無く、再実行もできない | 公開されたコミットを確かめたうえで、人の承認を得てタグと Release を手で作る: `git tag agent-v<version> <コミット>` → `git push origin refs/tags/agent-v<version>` → `gh release create agent-v<version> <vsix> --generate-notes --verify-tag` |
| 公開前に CI が失敗 | `develop` から切った作業ブランチで直して `develop` へマージし、段 5 からやり直す。版は上げ直さない |
| 公開後に不具合が分かった | 作業ブランチで直して `develop` へマージし、パッチの版を上げて出し直す。急ぐときは、人が Marketplace の管理画面で該当の版を取り下げる |

再実行は、その実行が始まったときのワークフロー定義で動く。`ci.yml` の公開の手順を直した後は、古い実行を再実行しても直らない。直した `develop` を `main` へマージし直す。

手元からは公開しない。Trusted Publishing は GitHub Actions の中でしか使えず、PAT は 2027-01-27 に廃止されるためである。CI を直せないときは、止めて人へ報告する。

## Trusted Publishing のポリシー（人が行う）

Marketplace への認証は、GitHub Actions の OIDC で行う（`vsce publish --oidc`）。PAT とシークレットは要らない。https://marketplace.visualstudio.com/manage で publisher `anytime-trial` を開き、「Trusted Publishing」に次のポリシーがあることを確かめる。

| 項目 | 値 |
| --- | --- |
| Repository owner | `anytime-trial` |
| Repository | `anytime-agent` |
| Workflow | `ci.yml` |
| Environment | 空 |

- 値は完全一致で照合される。`ci.yml` の名前を変えるか、公開ジョブに environment を付けたら、ポリシーも作り直す。
- `@vscode/vsce` は 4.0.0 以上、Node.js は 22 以上が要る。

## 完了確認

```plaintext
[ ] 切り出し元（anytime-markdown）の agent の版が、本リポジトリより新しくない
[ ] root と拡張の package.json・package-lock.json の版がそろっている
[ ] CHANGELOG（英日）を更新した
[ ] npm audit で critical / high なし
[ ] npm run test:release と全ワークスペースのテストが通過（HOME は一時フォルダ）
[ ] npm run package が通過
[ ] 新機能のテスト仕様書を人が確認し、docsRoot にコミットした（新機能が無ければ対象外）
[ ] VSIX を作り、手元の VS Code へ入れた
[ ] release コミットを作業ブランチで作って develop へマージ・push し、その SHA の CI が通過
[ ] develop → main の PR を、検証した SHA のままマージした
[ ] main の CI が成功し、reason=new-version で公開された（認証は Trusted Publishing）
[ ] タグ agent-v<version> と GitHub Release がある
[ ] 完了を log.md に書き、共有 3 パッケージの未反映があれば報告した
```
