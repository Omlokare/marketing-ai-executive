import http from 'node:http';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { generateCampaign, validate } from './engine.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
try { process.loadEnvFile(path.join(root, '.env')); } catch (e) { if (e.code !== 'ENOENT') throw e; }
const dir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(root, 'data');
const db = path.join(dir, 'workspace.json');
let queue = Promise.resolve();
async function readStore() {
  try { return JSON.parse(await readFile(db, 'utf8')); }
  catch (e) { if (e.code === 'ENOENT') return { campaigns: [], leads: [] }; throw e; }
}
function update(fn) {
  const task = queue.then(async () => {
    const store = await readStore();
    const result = fn(store);
    await mkdir(dir, { recursive: true });
    await writeFile(db + '.tmp', JSON.stringify(store, null, 2));
    await rename(db + '.tmp', db);
    return result;
  });
  queue = task.catch(() => {});
  return task;
}
async function body(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 12000) throw new Error('Request too large.');
  }
  try { return JSON.parse(raw); } catch { throw new Error('Invalid JSON.'); }
}
function send(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}
const files = { '/': ['index.html','text/html'], '/app.js': ['app.js','text/javascript'], '/style.css': ['style.css','text/css'] };
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (req.method === 'GET' && files[url.pathname]) {
      const [file, type] = files[url.pathname];
      res.writeHead(200, { 'Content-Type': type + '; charset=utf-8' });
      return res.end(await readFile(path.join(root, file)));
    }
    if (req.method === 'GET' && url.pathname === '/api/workspace') {
      await queue;
      const store = await readStore();
      return send(res, 200, { ...store, metrics: store.metrics || [], mode: process.env.OPENAI_API_KEY ? 'openai' : 'demo' });
    }
    if (req.method === 'POST' && url.pathname === '/api/campaigns') {
      const input = await body(req);
      const brief = validate(input);
      const useAI = input.generation === 'openai';
      const result = await generateCampaign(brief, { key: useAI ? process.env.OPENAI_API_KEY : undefined, model: process.env.OPENAI_MODEL || undefined });
      if (useAI && !process.env.OPENAI_API_KEY) throw new Error('Live AI needs an OpenAI API key. Select Local templates to continue.');
      const record = { id: randomUUID(), createdAt: new Date().toISOString(), status: 'draft', brief, ...result };
      await update(s => { s.campaigns.unshift(record); });
      return send(res, 201, record);
    }
    const campaignMatch = url.pathname.match(/^\/api\/campaigns\/([a-f0-9-]+)$/);
    if (campaignMatch && ['PATCH','DELETE'].includes(req.method)) {
      const changes = req.method === 'PATCH' ? await body(req) : null;
      const result = await update(s => {
        const index = s.campaigns.findIndex(c => c.id === campaignMatch[1]);
        if (index < 0) throw new Error('Campaign not found.');
        if (req.method === 'DELETE') { s.campaigns.splice(index, 1); return { deleted: true }; }
        const c = s.campaigns[index];
        if (changes.status !== undefined) {
          if (!['draft','approved','archived'].includes(changes.status)) throw new Error('Invalid campaign status.');
          c.status = changes.status;
        }
        if (changes.posts !== undefined) {
          if (!Array.isArray(changes.posts) || changes.posts.length > 30 || !changes.posts.every(p =>
            p && typeof p.channel === 'string' && ['Instagram','Facebook','LinkedIn','Other'].includes(p.channel) &&
            typeof p.caption === 'string' && p.caption.length <= 5000 &&
            typeof p.day === 'string' && p.day.length <= 30 &&
            (!p.date || /^\d{4}-\d{2}-\d{2}$/.test(p.date)) &&
            (!p.status || ['draft','scheduled','published'].includes(p.status))))
            throw new Error('Invalid post details.');
          c.campaign.posts = changes.posts.map(p => ({ channel: p.channel, caption: p.caption, day: p.day, date: p.date || '', status: p.status || 'draft' }));
        }
        return c;
      });
      return send(res, 200, result);
    }
    const leadMatch = url.pathname.match(/^\/api\/leads\/([a-f0-9-]+)$/);
    if (leadMatch && req.method === 'PATCH') {
      const changes = await body(req);
      const lead = await update(s => {
        const l = s.leads.find(x => x.id === leadMatch[1]);
        if (!l) throw new Error('Lead not found.');
        if (changes.stage !== undefined) {
          if (!['new','qualified','contacted','won','lost'].includes(changes.stage)) throw new Error('Invalid lead stage.');
          l.stage = changes.stage;
        }
        if (typeof changes.notes === 'string' && changes.notes.length <= 2000) l.notes = changes.notes.trim();
        return l;
      });
      return send(res, 200, lead);
    }
    if (req.method === 'POST' && url.pathname === '/api/metrics') {
      const m = await body(req);
      if (!m || !['Instagram','Facebook','LinkedIn','Google Ads','Meta Ads','Other'].includes(m.channel) ||
          !/^\d{4}-\d{2}-\d{2}$/.test(m.date || '') ||
          !['impressions','clicks','conversions','spend','revenue'].every(k => typeof m[k] === 'number' && Number.isFinite(m[k]) && m[k] >= 0))
        throw new Error('Enter a date, channel and nonnegative metrics.');
      const record = { id: randomUUID(), date: m.date, channel: m.channel,
        ...Object.fromEntries(['impressions','clicks','conversions','spend','revenue'].map(k => [k,m[k]])) };
      await update(s => { (s.metrics ||= []).unshift(record); });
      return send(res, 201, record);
    }
    if (req.method === 'POST' && url.pathname === '/api/leads') {
      const data = await body(req);
      for (const k of ['name','email','interest'])
        if (typeof data[k] !== 'string' || !data[k].trim() || data[k].length > 200) throw new Error('Enter a name, email and interest (up to 200 characters each).');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) || data.consent !== true) throw new Error('A valid email and consent are required.');
      const lead = { id: randomUUID(), name: data.name.trim(), email: data.email.trim(), interest: data.interest.trim(), consent: true, status: 'new', createdAt: new Date().toISOString() };
      await update(s => {
        if (s.leads.some(l => l.email.toLowerCase() === lead.email.toLowerCase())) throw new Error('This email is already recorded.');
        s.leads.unshift(lead);
      });
      return send(res, 201, lead);
    }
    const match = url.pathname.match(/^\/api\/leads\/([a-f0-9-]+)\/(draft|approve)$/);
    if (req.method === 'POST' && match) {
      const lead = await update(s => {
        const l = s.leads.find(x => x.id === match[1]);
        if (!l) throw new Error('Lead not found.');
        if (match[2] === 'draft') {
          if (l.status !== 'new') throw new Error('Only new leads can be drafted.');
          l.draft = `Hi ${l.name},\n\nThanks for your interest in ${l.interest}. Would you like to discuss your requirements?\n\nBest regards`;
          l.status = 'drafted';
        } else {
          if (l.status !== 'drafted') throw new Error('Create a draft first.');
          l.status = 'approved';
        }
        return l;
      });
      return send(res, 200, lead);
    }
    send(res, 404, { error: 'Not found.' });
  } catch (e) { send(res, 400, { error: e.message }); }
});
server.listen(Number(process.env.PORT || 3030), '127.0.0.1', () => console.log('Marketing Executive running at http://127.0.0.1:' + server.address().port));
