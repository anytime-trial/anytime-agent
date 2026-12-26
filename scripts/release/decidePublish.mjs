// 公開するかどうかの判定（純粋関数）。設計書: <docsRoot>/spec/32.agent/01.vscode-agent-extension/release-pipeline.ja.md §3.3

const TAG_PREFIX = 'agent-v';
// Why not prerelease（2.3.1-beta.1 など）: Marketplace は prerelease の識別子を受け付けない。
const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;
// Marketplace の一覧は、過去の版の形（接尾辞つきなど）まで拒まない。版の形でない文字列だけを拒む。
const MARKETPLACE_VERSION_PATTERN = /^\d+\.\d+\.\d+/;

/**
 * @param {unknown} version
 * @returns {string} `agent-v<version>`
 */
export function tagNameFor(version) {
  if (typeof version !== 'string' || !VERSION_PATTERN.test(version)) {
    throw new Error(`version must be x.y.z: ${JSON.stringify(version)}`);
  }
  return `${TAG_PREFIX}${version}`;
}

/**
 * `vsce show <id> --json` の出力から、Marketplace にある版の一覧を取り出す。
 * 読み取れない出力は空の一覧にせず null を返す。空の一覧を「同じ版は無い」と読むと、
 * 照会の失敗がそのまま公開につながるためである。
 * @param {string} json
 * @returns {string[] | null}
 */
export function parseMarketplaceVersions(json) {
  let parsed;
  try {
    parsed = JSON.parse(json);
  } catch {
    return null;
  }
  const versions = parsed?.versions;
  if (!Array.isArray(versions) || versions.length === 0) return null;
  const names = versions.map((v) => v?.version);
  return names.every((n) => typeof n === 'string' && MARKETPLACE_VERSION_PATTERN.test(n)) ? names : null;
}

/**
 * @param {{ version: string, tagExists: boolean, marketplaceVersions: string[] | null }} input
 * @returns {{ publish: boolean, reason: 'tag-exists' | 'already-on-marketplace' | 'new-version', warn: boolean }}
 */
export function decidePublish({ version, tagExists, marketplaceVersions }) {
  tagNameFor(version);
  if (tagExists) {
    return { publish: false, reason: 'tag-exists', warn: false };
  }
  if (marketplaceVersions === null) {
    throw new Error('Marketplace の版の一覧を取得できないため、公開するかを判定できない');
  }
  if (marketplaceVersions.includes(version)) {
    return { publish: false, reason: 'already-on-marketplace', warn: true };
  }
  return { publish: true, reason: 'new-version', warn: false };
}

/**
 * GitHub Release を作るかどうか。公開した場合に加えて、タグの push の後で Release の作成だけが
 * 失敗した実行を再実行で復旧できるよう、タグがこのコミットを指し Release が無い場合も作る。
 * @param {{ publish: boolean, tagExists: boolean, tagSha: string | null, headSha: string, releaseExists: boolean }} input
 * @returns {boolean}
 */
export function decideRelease({ publish, tagExists, tagSha, headSha, releaseExists }) {
  if (publish) return true;
  if (!tagExists || releaseExists) return false;
  return Boolean(tagSha) && Boolean(headSha) && tagSha === headSha;
}
