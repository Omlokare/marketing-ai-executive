import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

test('local API saves campaigns and enforces lead approval order', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'marketing-test-'));
  const child = spawn(process.execPath, ['server.mjs'], {
    cwd: new URL('.', import.meta.url), env: { ...process.env, PORT: '0', DATA_DIR: dir, OPENAI_API_KEY: '' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  try {
    const base = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Server startup timed out')), 10000);
      child.stdout.on('data', chunk => {
        const match = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);
        if (match) { clearTimeout(timer); resolve(match[0]); }
      });
      child.once('error', e => { clearTimeout(timer); reject(e); });
      child.once('exit', code => { clearTimeout(timer); reject(new Error('Server exited: ' + code)); });
    });
    const post = (route, data = {}) => fetch(base + '/api/' + route, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
    });
    assert.equal((await fetch(base)).status, 200);
    const campaign = await post('campaigns', { brand: 'Brew', offer: 'Coffee', audience: 'Workers', goal: 'Visits' });
    assert.equal(campaign.status, 201);
    assert.equal((await post('leads', { name: 'A', email: 'a@example.com', interest: 'Coffee' })).status, 400);
    const response = await post('leads', { name: 'A', email: 'a@example.com', interest: 'Coffee', consent: true });
    assert.equal(response.status, 201);
    const lead = await response.json();
    assert.equal((await post('leads/' + lead.id + '/approve')).status, 400);
    assert.equal((await post('leads/' + lead.id + '/draft')).status, 200);
    assert.equal((await post('leads/' + lead.id + '/approve')).status, 200);
    const state = await (await fetch(base + '/api/workspace')).json();
    assert.equal(state.campaigns.length, 1);
    assert.equal(state.leads[0].status, 'approved');
  } finally {
    if (child.exitCode === null) {
      const exited = new Promise(resolve => child.once('exit', resolve));
      child.kill();
      await exited;
    }
    await rm(dir, { recursive: true, force: true });
  }
});
