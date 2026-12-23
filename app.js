const $ = s => document.querySelector(s);
function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
async function api(path, data) {
  const res = await fetch('/api/' + path, data === undefined ? {} : {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
  });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'Request failed.');
  return json;
}
function card(parent, title, lines) {
  const c = el('article', undefined, 'card');
  c.append(el('h3', title));
  for (const line of lines) c.append(el('p', line));
  parent.append(c);
  return c;
}
function showCampaign(record) {
  const root = $('#result');
  root.replaceChildren();
  const c = record.campaign;
  card(root, 'Campaign brief · ' + record.mode, [c.summary, 'Suggested keywords: ' + c.keywords.join(', ')]);
  for (const p of c.posts) card(root, p.day + ' · ' + p.channel, [p.caption]);
  card(root, 'Suggested workflow', c.workflow.map((s, i) => (i + 1) + '. ' + s));
}
async function refresh() {
  const state = await api('workspace');
  $('#mode').textContent = state.mode === 'demo' ? 'Local demo · templates' : 'OpenAI connected';
  const leads = $('#leads');
  leads.replaceChildren();
  if (!state.leads.length) leads.append(el('p', 'No leads captured yet.'));
  for (const l of state.leads) {
    const c = card(leads, l.name + ' · ' + l.status, [l.email, l.interest, ...(l.draft ? [l.draft] : [])]);
    if (l.status !== 'approved') {
      const action = l.status === 'new' ? 'draft' : 'approve';
      const b = el('button', action === 'draft' ? 'Draft follow-up' : 'Approve draft');
      b.onclick = () => run(b, async () => { await api('leads/' + l.id + '/' + action, {}); await refresh(); });
      c.append(b);
    } else {
      const b = el('button', 'Copy approved draft');
      b.onclick = () => run(b, async () => { await navigator.clipboard.writeText(l.draft); $('#notice').textContent = 'Draft copied. Send it manually if appropriate.'; });
      c.append(b);
    }
  }
  const history = $('#history');
  history.replaceChildren();
  if (!state.campaigns.length) history.append(el('p', 'Generated campaigns will appear here.'));
  for (const r of state.campaigns) {
    const c = card(history, r.brief.brand, [r.brief.goal + ' · ' + new Date(r.createdAt).toLocaleString()]);
    const b = el('button', 'View campaign');
    b.onclick = () => { showCampaign(r); $('#result').scrollIntoView({ behavior: 'smooth' }); };
    c.append(b);
  }
}
async function run(button, fn) {
  button.disabled = true;
  $('#notice').textContent = '';
  try { await fn(); } catch (e) { $('#notice').textContent = e.message; }
  finally { button.disabled = false; }
}
$('#campaign').onsubmit = e => {
  e.preventDefault();
  const form = e.currentTarget;
  run(form.querySelector('button'), async () => {
    const record = await api('campaigns', Object.fromEntries(new FormData(form)));
    showCampaign(record);
    await refresh();
  });
};
$('#lead').onsubmit = e => {
  e.preventDefault();
  const form = e.currentTarget;
  run(form.querySelector('button'), async () => {
    await api('leads', { ...Object.fromEntries(new FormData(form)), consent: form.elements.consent.checked });
    form.reset();
    await refresh();
  });
};
refresh().catch(e => { $('#notice').textContent = e.message; });
