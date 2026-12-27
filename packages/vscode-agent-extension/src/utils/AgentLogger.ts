import { inspect } from 'node:util';
import * as vscode from 'vscode';

let _channel: vscode.OutputChannel | undefined;

function getChannel(): vscode.OutputChannel {
  _channel ??= vscode.window.createOutputChannel('Anytime Agent');
  return _channel;
}

function ts(): string {
  return new Date().toISOString();
}

/** Error 以外の値が投げられても、`[object Object]` にせず中身を残す。 */
function describeError(err: unknown): string {
  if (!err) return '';
  if (err instanceof Error) return `: ${err.message}`;
  return `: ${typeof err === 'string' ? err : inspect(err)}`;
}

export const AgentLogger = {
  info(msg: string): void {
    getChannel().appendLine(`[${ts()}] [INFO] ${msg}`);
  },
  warn(msg: string): void {
    getChannel().appendLine(`[${ts()}] [WARN] ${msg}`);
  },
  error(msg: string, err?: unknown): void {
    getChannel().appendLine(`[${ts()}] [ERROR] ${msg}${describeError(err)}`);
    if (err instanceof Error && err.stack) {
      getChannel().appendLine(err.stack);
    }
  },
  dispose(): void {
    _channel?.dispose();
    _channel = undefined;
  },
};
