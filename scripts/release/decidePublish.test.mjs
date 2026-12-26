import assert from 'node:assert/strict';
import { test } from 'node:test';

import { decidePublish, parseMarketplaceVersions, tagNameFor } from './decidePublish.mjs';

test('tagNameFor: 版から agent-v 接頭辞のタグ名を作る', () => {
  assert.equal(tagNameFor('2.3.1'), 'agent-v2.3.1');
});

test('tagNameFor: semver の形でない版は例外にする', () => {
  for (const bad of ['', '2.3', 'v2.3.1', '2.3.1-beta.1', '2.3.1; rm -rf /', undefined]) {
    assert.throws(() => tagNameFor(bad), /version/);
  }
});

test('decidePublish: タグがあれば公開しない', () => {
  const d = decidePublish({ version: '2.3.1', tagExists: true, marketplaceVersions: [] });
  assert.deepEqual(d, { publish: false, reason: 'tag-exists', warn: false });
});

test('decidePublish: タグがあれば Marketplace の一覧が無くても公開しない', () => {
  const d = decidePublish({ version: '2.3.1', tagExists: true, marketplaceVersions: null });
  assert.equal(d.publish, false);
  assert.equal(d.reason, 'tag-exists');
});

test('decidePublish: タグが無く Marketplace に同じ版があれば、警告つきで公開しない', () => {
  const d = decidePublish({ version: '2.3.0', tagExists: false, marketplaceVersions: ['2.3.0', '2.2.0'] });
  assert.deepEqual(d, { publish: false, reason: 'already-on-marketplace', warn: true });
});

test('decidePublish: タグも Marketplace の同じ版も無ければ公開する', () => {
  const d = decidePublish({ version: '2.3.1', tagExists: false, marketplaceVersions: ['2.3.0', '2.2.0'] });
  assert.deepEqual(d, { publish: true, reason: 'new-version', warn: false });
});

test('decidePublish: タグが無く Marketplace の一覧を得られなければ例外にする', () => {
  assert.throws(
    () => decidePublish({ version: '2.3.1', tagExists: false, marketplaceVersions: null }),
    /Marketplace/,
  );
});

test('decidePublish: 版の前方一致では同じ版とみなさない', () => {
  const d = decidePublish({ version: '2.3.1', tagExists: false, marketplaceVersions: ['2.3.10', '12.3.1'] });
  assert.equal(d.publish, true);
});

test('parseMarketplaceVersions: vsce show --json の versions から版を取り出す', () => {
  const json = JSON.stringify({ versions: [{ version: '2.3.0' }, { version: '2.2.0' }] });
  assert.deepEqual(parseMarketplaceVersions(json), ['2.3.0', '2.2.0']);
});

test('parseMarketplaceVersions: JSON でない・versions が配列でない・空なら null を返す', () => {
  assert.equal(parseMarketplaceVersions('not json'), null);
  assert.equal(parseMarketplaceVersions(JSON.stringify({ versions: 'x' })), null);
  assert.equal(parseMarketplaceVersions(JSON.stringify({})), null);
  assert.equal(parseMarketplaceVersions(JSON.stringify({ versions: [] })), null);
  assert.equal(parseMarketplaceVersions(''), null);
});

test('parseMarketplaceVersions: version が文字列でない要素があれば null を返す', () => {
  assert.equal(parseMarketplaceVersions(JSON.stringify({ versions: [{ version: '2.3.0' }, {}] })), null);
});
