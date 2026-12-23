import http from 'node:http';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { generateCampaign } from './engine.mjs';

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
      return send(res, 200, { ...await readStore(), mode: process.env.OPENAI_API_KEY ? 'openai' : 'demo' });
    }
    if (req.method === 'POST' && url.pathname === '/api/campaigns') {
      const brief = await body(req);
      const result = await generateCampaign(brief, { key: process.env.OPENAI_API_KEY, model: process.env.OPENAI_MODEL || undefined });
      const record = { id: randomUUID(), createdAt: new Date().toISOString(), brief, ...result };
      await update(s => { s.campaigns.unshift(record); });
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
