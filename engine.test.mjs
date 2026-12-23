import test from 'node:test';
import assert from 'node:assert/strict';
import { validate, generateCampaign, parseCampaign } from './engine.mjs';
const brief = { brand: 'Brew', offer: 'Coffee', audience: 'Workers', goal: 'Visits' };
test('validates required fields and trims input', () => {
  assert.equal(validate({ ...brief, brand: ' Brew ' }).brand, 'Brew');
  assert.throws(() => validate({ ...brief, offer: '' }));
});
test('demo produces a complete campaign without a key', async () => {
  const r = await generateCampaign(brief);
  assert.equal(r.mode, 'demo');
  assert.equal(r.campaign.posts.length, 3);
  assert.ok(r.campaign.workflow.length);
});
test('rejects malformed AI output', () => {
  assert.throws(() => parseCampaign({ summary: 'x', keywords: [], posts: [{}], workflow: [] }));
});
test('AI response is parsed and key stays in request headers', async () => {
  const demo = (await generateCampaign(brief)).campaign;
  const r = await generateCampaign(brief, { key: 'test', fetcher: async (url, options) => {
    assert.equal(options.headers.Authorization, 'Bearer test');
    return { ok: true, json: async () => ({ output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(demo) }] }] }) };
  } });
  assert.equal(r.mode, 'openai');
  assert.deepEqual(r.campaign, demo);
});
test('handles API failure', async () => {
  await assert.rejects(generateCampaign(brief, { key: 'test', fetcher: async () => ({ ok: false, status: 401 }) }), /401/);
});
