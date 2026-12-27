import * as vscode from 'vscode';
import { AgentLogger } from '../AgentLogger';

describe('AgentLogger.error', () => {
  const lines: string[] = [];

  beforeEach(() => {
    lines.length = 0;
    const channel = { appendLine: (line: string) => lines.push(line), dispose: () => undefined };
    Object.assign(vscode.window, { createOutputChannel: () => channel });
  });
  afterEach(() => AgentLogger.dispose());

  it.each([
    ['Error', new Error('boom'), 'failed: boom'],
    ['文字列', 'boom', 'failed: boom'],
    ['オブジェクト', { code: 'EACCES' }, "failed: { code: 'EACCES' }"],
    ['値なし', undefined, 'failed'],
  ])('%s の内容を残す', (_name, err, expected) => {
    AgentLogger.error('failed', err);
    expect(lines[0].endsWith(`[ERROR] ${expected}`)).toBe(true);
  });
});
