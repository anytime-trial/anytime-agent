import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { AiNoteProvider } from '../AiNoteProvider';

describe('AiNoteProvider のタイトル表示', () => {
  let dir: string;

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-note-'));
  });
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const labelFor = (frontmatter: string): unknown => {
    fs.writeFileSync(path.join(dir, 'anytime-note-1.md'), `---\n${frontmatter}\n---\n本文\n`);
    return new AiNoteProvider(dir).getChildren()[0].label;
  };

  it.each([
    ['title: 設計メモ', '設計メモ'],
    ['title: "設計: メモ"  ', '設計: メモ'],
    ["title: '設計メモ'", '設計メモ'],
    ['title: 設計メモ\r', '設計メモ'],
  ])('%j から引用符と空白を除く', (frontmatter, expected) => {
    expect(labelFor(frontmatter)).toContain(expected);
    expect(labelFor(frontmatter)).not.toMatch(/["']/);
  });

  it('値が空の title は、次の行や引用符をタイトルにしない', () => {
    const untitled = labelFor('date: 2026-12-27');
    expect(labelFor('title:\ndate: 2026-12-27')).toBe(untitled);
    expect(labelFor('title: ""')).toBe(untitled);
  });
});
