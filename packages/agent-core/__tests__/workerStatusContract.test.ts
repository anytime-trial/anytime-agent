// この取り決めはコードを共有せずに守っており、変えるとエディタのロックが黙って効かなくなる。
// 読み手は別リポジトリ（anytime-markdown の vscode-markdown-extension/src/claude/WorkerStatusSource.ts）にある。
// 実装を import できないので、読み手が頼る通信の形（ファイルの場所・port・パス・認証なし・エンベロープ）を
// ここに書き写して固定する。読み手の側を変えるときは、このテストも合わせる。
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { AgentStatusStore } from '../src/status/AgentStatusStore';
import { AgentStatusWorker } from '../src/status/AgentStatusWorker';
import { agentWorkerJsonPath, writeWorkerInfo, AGENT_WORKER_SCHEMA_VERSION } from '../src/status/agentWorkerInfo';

test('ワーカーの編集状況を markdown 拡張が同じ契約で読む', async () => {
  const root = mkdtempSync(join(tmpdir(), 'worker-status-contract-'));
  const dbPath = join(root, 'agent-status.db');
  const store = new AgentStatusStore(dbPath);
  const token = 'contract-token';
  const worker = new AgentStatusWorker(store, token);
  try {
    await worker.start(0);
    writeWorkerInfo(agentWorkerJsonPath(root), {
      schemaVersion: AGENT_WORKER_SCHEMA_VERSION,
      pid: process.pid,
      host: '127.0.0.1',
      port: worker.port,
      url: worker.url,
      startedAt: '2026-12-22T00:00:00.000Z',
      dbPath,
      token,
    });
    const expected = [
      { sessionId: 'editing', editing: true, file: '/ws/editing.md', updatedAt: '2026-12-22T01:02:03.000Z' },
      { sessionId: 'idle', editing: false, file: '/ws/idle.md', updatedAt: '2026-12-22T01:02:04.000Z' },
    ];
    for (const row of expected) {
      const response = await fetch(`${worker.url}/api/agent-status/edit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(row),
      });
      expect(response.status).toBe(200);
    }
    const { port } = JSON.parse(readFileSync(join(root, '.anytime', 'agent', 'agent-worker.json'), 'utf8')) as { port?: unknown };
    expect(typeof port).toBe('number');
    const read = await fetch(`http://127.0.0.1:${String(port)}/api/agent-status`);
    expect(read.ok).toBe(true);
    const envelope = (await read.json()) as { data?: Array<Record<string, unknown>> };
    const rows = envelope.data ?? [];
    expect(rows).toHaveLength(2);
    for (const expectedRow of expected) {
      const row = rows.find((value) => value.sessionId === expectedRow.sessionId);
      expect(row).toBeDefined();
      expect(typeof row?.sessionId).toBe('string');
      expect(typeof row?.editing).toBe('boolean');
      expect(typeof row?.file).toBe('string');
      expect(typeof row?.updatedAt).toBe('string');
      expect(row).toMatchObject(expectedRow);
    }
  } finally {
    await worker.stop();
    store.close();
    rmSync(root, { recursive: true, force: true });
  }
});
