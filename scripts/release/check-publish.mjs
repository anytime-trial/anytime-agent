#!/usr/bin/env node
// publish-agent ジョブの判定ステップ。入力を集めて decidePublish に渡し、結果を GITHUB_OUTPUT へ書く。
//
// 使い方:
//   node scripts/release/check-publish.mjs tag
//   node scripts/release/check-publish.mjs decide --tag-exists <true|false> [--marketplace-json <file>]

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { decidePublish, parseMarketplaceVersions, tagNameFor } from './decidePublish.mjs';

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const EXTENSION_MANIFEST = path.join(REPO_ROOT, 'packages', 'vscode-agent-extension', 'package.json');

const MESSAGES = {
  'tag-exists': (tag) => `タグ ${tag} が既にあるため、公開しない。`,
  'already-on-marketplace': (tag, version) =>
    `Marketplace に ${version} が既にあるが、タグ ${tag} が無い。公開しない。` +
    '切り出し元から公開済みか、公開後のタグ付けに失敗している。',
  'new-version': (tag) => `${tag} を公開する。`,
};

function readVersion() {
  return JSON.parse(fs.readFileSync(EXTENSION_MANIFEST, 'utf8')).version;
}

function writeOutputs(outputs) {
  const lines = Object.entries(outputs).map(([key, value]) => `${key}=${value}`);
  const file = process.env.GITHUB_OUTPUT;
  if (file) fs.appendFileSync(file, `${lines.join('\n')}\n`);
  for (const line of lines) console.log(line);
}

function optionValue(args, name) {
  const index = args.indexOf(name);
  return index === -1 ? undefined : args[index + 1];
}

function parseTagExists(raw) {
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  throw new Error(`--tag-exists must be true or false: ${JSON.stringify(raw)}`);
}

function readMarketplaceVersions(file) {
  if (!file) return null;
  if (!fs.existsSync(file)) return null;
  return parseMarketplaceVersions(fs.readFileSync(file, 'utf8'));
}

function main(argv) {
  const [command, ...args] = argv;
  const version = readVersion();
  const tag = tagNameFor(version);

  if (command === 'tag') {
    writeOutputs({ version, tag });
    return;
  }
  if (command !== 'decide') {
    throw new Error(`unknown command: ${JSON.stringify(command)}`);
  }

  const decision = decidePublish({
    version,
    tagExists: parseTagExists(optionValue(args, '--tag-exists')),
    marketplaceVersions: readMarketplaceVersions(optionValue(args, '--marketplace-json')),
  });
  const message = MESSAGES[decision.reason](tag, version);
  console.log(decision.warn ? `::warning title=publish-agent::${message}` : message);
  writeOutputs({ publish: decision.publish, reason: decision.reason });
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(`::error title=publish-agent::${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
