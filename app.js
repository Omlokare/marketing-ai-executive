const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const channels = ['Instagram','Facebook','LinkedIn','Google Ads','Meta Ads','Other'];
const stages = ['new','qualified','contacted','won','lost'];
const titles = { overview:'Overview', campaigns:'Campaigns', calendar:'Content calendar', leads:'Lead manager', reports:'Performance' };
let state = { campaigns:[], leads:[], metrics:[], mode:'demo' };
let view = 'overview';
let month = new Date();
let search = '';
const today = () => {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
};
const fmt = n => new Intl.NumberFormat('en-IN', {maximumFractionDigits:2}).format(n || 0);
const money = n => '₹' + fmt(n);
const pct = (a,b) => b ? (100*a/b).toFixed(1) + '%' : '—';
const options = (items, current) => items.map(x => '<option value="' + esc(x) + '"' + (x === current ? ' selected' : '') + '>' + esc(x) + '</option>').join('');
function notice(message, error = false) {
  const n = $('#notice');
  n.textContent = message;
  n.className = error ? 'error' : '';
  n.hidden = !message;
}
async function api(route, method = 'GET', data) {
  const res = await fetch('/api/' + route, {method, headers: data ? {'Content-Type':'application/json'} : {}, body: data ? JSON.stringify(data) : undefined});
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || 'Request failed.');
  return json;
}
async function refresh() {
  state = await api('workspace');
  state.metrics ||= [];
  render();
}
function go(next) {
  view = next;
  search = '';
  notice('');
  render();
}
function stats(items) {
  return '<div class="grid stats">' + items.map(([label,value]) => '<div class="stat"><span>' + esc(label) + '</span><strong>' + esc(value) + '</strong></div>').join('') + '</div>';
}
function totals() {
  return state.metrics.reduce((a,m) => {
    for (const k of ['impressions','clicks','conversions','spend','revenue']) a[k] += Number(m[k]) || 0;
    return a;
  }, {impressions:0,clicks:0,conversions:0,spend:0,revenue:0});
}
function allPosts() {
  return state.campaigns.flatMap(c => (c.campaign.posts || []).map((p,i) => ({...p, campaignId:c.id, brand:c.brief.brand, index:i})));
}
function empty(text) { return '<div class="empty">' + esc(text) + '</div>'; }
function tag(text) { return '<span class="tag">' + esc(text) + '</span>'; }
function campaignTiles(list) {
  if (!list.length) return empty('No campaigns to show. Create a campaign to get started.');
  return '<div class="grid tiles">' + list.map(c => '<article class="tile"><div class="row"><h3>' + esc(c.brief.brand) + '</h3>' + tag(c.status || 'draft') + '</div><p>' + esc(c.brief.goal) + '</p><p>' + esc(c.brief.audience) + '</p><small class="muted">' + esc(c.mode === 'openai' ? 'OpenAI' : 'Local templates') + ' · ' + esc((c.campaign.posts || []).length) + ' posts</small><div class="actions"><button class="secondary" data-edit="' + esc(c.id) + '">Edit campaign</button></div></article>').join('') + '</div>';
}
function overview() {
  const t = totals();
  const scheduled = allPosts().filter(p => p.status === 'scheduled').length;
  const won = state.leads.filter(l => l.stage === 'won').length;
  return stats([['Campaigns',state.campaigns.length],['Scheduled posts',scheduled],['Leads',state.leads.length],['Won leads',won]]) +
    '<section class="panel"><div class="panel-head"><h2>Campaign workspace</h2><p>Plan content, review drafts and track results in one place.</p></div><div class="actions"><button class="primary" data-action="new">Create campaign</button><button class="secondary" data-go="calendar">Open calendar</button><button class="secondary" data-go="leads">Manage leads</button></div></section>' +
    '<section class="panel"><div class="panel-head"><h2>Recent campaigns</h2><button class="secondary" data-go="campaigns">View all</button></div>' + campaignTiles(state.campaigns.slice(0,6)) + '</section>' +
    '<section class="panel"><h2>Recorded performance</h2><p>Totals from your manually entered results.</p>' + stats([['Impressions',fmt(t.impressions)],['Clicks',fmt(t.clicks)],['Conversions',fmt(t.conversions)]]) + '</section>';
}
function campaigns() {
  return '<section class="panel"><div class="panel-head"><h2>Campaign library</h2><button class="secondary" data-action="export-campaigns">Export CSV</button></div><label>Search campaigns<input id="campaignSearch" placeholder="Brand, goal or audience" value="' + esc(search) + '"></label><div id="campaignList" style="margin-top:16px">' + campaignTiles(filteredCampaigns()) + '</div></section>';
}
function filteredCampaigns() {
  return state.campaigns.filter(c => [c.brief.brand,c.brief.goal,c.brief.audience].join(' ').toLowerCase().includes(search.toLowerCase()));
}
function calendar() {
  const year = month.getFullYear(), m = month.getMonth();
  const key = year + '-' + String(m+1).padStart(2,'0');
  const posts = allPosts().filter(p => p.date && p.date.startsWith(key)).sort((a,b) => a.date.localeCompare(b.date));
  const first = new Date(year,m,1).getDay(), days = new Date(year,m+1,0).getDate();
  const cells = Array.from({length:first}, () => '<div class="calendar-cell blank"></div>');
  for (let day=1; day<=days; day++) {
    const date = key + '-' + String(day).padStart(2,'0');
    cells.push('<div class="calendar-cell"><strong>' + day + '</strong>' +
      posts.filter(p => p.date === date).map(p => '<button class="calendar-post" data-edit="' + esc(p.campaignId) + '">' + esc(p.channel + ' · ' + p.brand) + '</button>').join('') + '</div>');
  }
  return '<section class="panel"><div class="panel-head"><div><h2>' + esc(month.toLocaleDateString('en-IN',{month:'long',year:'numeric'})) + '</h2><p>Posts with a saved date appear here.</p></div><div class="actions"><button class="secondary" data-month="-1">Previous</button><button class="secondary" data-month="1">Next</button></div></div>' +
    '<div class="calendar-grid">' + ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => '<div class="calendar-label">' + d + '</div>').join('') + cells.join('') + '</div>' +
    (posts.length ? '<div class="grid tiles">' + posts.map(p => '<article class="tile">' + tag(p.date) + '<h3>' + esc(p.brand + ' · ' + p.channel) + '</h3><p>' + esc(p.caption) + '</p><div class="actions"><button class="secondary" data-edit="' + esc(p.campaignId) + '">Edit</button></div></article>').join('') + '</div>' : empty('No posts scheduled this month. Edit a campaign and add a date.')) + '</section>';
}
function leads() {
  return '<section class="panel"><div class="panel-head"><div><h2>Lead pipeline</h2><p>Track consent and follow up with interested contacts.</p></div><button class="primary" data-action="lead">+ Add lead</button></div>' +
    (state.leads.length ? '<div class="grid tiles">' + state.leads.map(l => '<article class="tile"><div class="row"><h3>' + esc(l.name) + '</h3>' + tag(l.stage || 'new') + '</div><p>' + esc(l.email) + '</p><p>' + esc(l.interest) + '</p><div class="actions"><button class="secondary" data-lead="' + esc(l.id) + '">Manage lead</button></div></article>').join('') + '</div>' : empty('No leads yet. Add a consenting contact to start the pipeline.')) + '</section>';
}
function reports() {
  const t = totals();
  const byChannel = channels.map(channel => {
    const rows = state.metrics.filter(m => m.channel === channel);
    return {channel, impressions:rows.reduce((a,m)=>a+m.impressions,0), clicks:rows.reduce((a,m)=>a+m.clicks,0), conversions:rows.reduce((a,m)=>a+m.conversions,0), spend:rows.reduce((a,m)=>a+m.spend,0), revenue:rows.reduce((a,m)=>a+m.revenue,0)};
  }).filter(x => x.impressions || x.clicks || x.spend || x.conversions || x.revenue);
  return stats([['Impressions',fmt(t.impressions)],['CTR',pct(t.clicks,t.impressions)],['Conversions',fmt(t.conversions)],['ROAS',t.spend ? (t.revenue/t.spend).toFixed(2)+'x' : '—']]) +
    '<section class="panel"><div class="panel-head"><div><h2>Channel performance</h2><p>Enter results from your ad or social platforms.</p></div><div class="actions"><button class="secondary" data-action="export-metrics">Export CSV</button><button class="primary" data-action="metric">+ Add results</button></div></div>' +
    (byChannel.length ? '<div class="table-wrap"><table><thead><tr><th>Channel</th><th>Impressions</th><th>Clicks</th><th>Conversions</th><th>Spend</th><th>Revenue</th></tr></thead><tbody>' + byChannel.map(m => '<tr><td>' + esc(m.channel) + '</td><td>' + fmt(m.impressions) + '</td><td>' + fmt(m.clicks) + '</td><td>' + fmt(m.conversions) + '</td><td>' + money(m.spend) + '</td><td>' + money(m.revenue) + '</td></tr>').join('') + '</tbody></table></div>' : empty('No results recorded yet. Add results to calculate CTR and ROAS.')) + '</section>';
}
function render() {
  $('#pageTitle').textContent = titles[view];
  document.querySelectorAll('[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  $('#view').innerHTML = ({overview,campaigns,calendar,leads,reports}[view])();
}
function dialog(title, html, handler) {
  $('#dialogTitle').textContent = title;
  $('#dialogBody').innerHTML = html;
  const form = $('#dialogBody form');
  if (form) form.onsubmit = async e => {
    e.preventDefault();
    const button = form.querySelector('[type="submit"]');
    if (button) button.disabled = true;
    try { const next = await handler(new FormData(form)); $('#editor').close(); await refresh(); notice('Saved successfully.'); if (typeof next === 'function') next(); }
    catch (err) { let msg = form.querySelector('.form-error'); if (!msg) { msg = document.createElement('p'); msg.className = 'form-error'; form.append(msg); } msg.textContent = err.message; }
    finally { if (button) button.disabled = false; }
  };
  $('#editor').showModal();
}
function field(label, name, value = '', type = 'text', extra = '') {
  return '<label>' + esc(label) + '<input type="' + type + '" name="' + name + '" value="' + esc(value) + '" ' + extra + '></label>';
}
function submit(label) { return '<button type="submit" class="primary">' + esc(label) + '</button>'; }
function newCampaign() {
  dialog('Create campaign', '<form><div class="fields">' + field('Brand','brand','','text','required maxlength="500"') + field('Offer','offer','','text','required maxlength="500"') + field('Audience','audience','','text','required maxlength="500"') + field('Goal','goal','','text','required maxlength="500"') +
    '</div><label>Generation method<select name="generation"><option value="local">Local templates</option><option value="openai"' + (state.mode === 'demo' ? ' disabled' : '') + '>OpenAI live generation</option></select></label><p>Local templates work without an API key. Live generation requires a valid OpenAI key.</p>' + submit('Generate campaign') + '</form>', async fd => {
      const record = await api('campaigns','POST',Object.fromEntries(fd));
      view = 'campaigns';
      return () => editCampaign(record.id);
    });
}
function editCampaign(id) {
  const c = state.campaigns.find(x => x.id === id);
  if (!c) return;
  const posts = (c.campaign.posts || []).map((p,i) => '<div class="post-edit"><h3>Post ' + (i+1) + '</h3><div class="fields"><label>Channel<select name="channel">' + options(['Instagram','Facebook','LinkedIn','Other'],p.channel) + '</select></label>' + field('Date','date',p.date || '','date') +
    '<label>Status<select name="postStatus">' + options(['draft','scheduled','published'],p.status || 'draft') + '</select></label></div><label>Caption<textarea name="caption" required maxlength="5000">' + esc(p.caption) + '</textarea></label></div>').join('');
  dialog('Edit ' + c.brief.brand, '<form><p>' + esc(c.brief.goal) + '</p><p>Suggested keywords · ' + esc(c.campaign.keywords.join(', ')) + '</p><label>Campaign status<select name="status">' + options(['draft','approved','archived'],c.status || 'draft') + '</select></label>' + posts +
    '<div class="actions"><button type="button" class="secondary" data-add-post="1">+ Add post</button>' + submit('Save changes') + '<button type="button" class="danger" data-delete="' + esc(id) + '">Delete campaign</button></div></form>', async fd => {
      const channelsList = fd.getAll('channel'), dates = fd.getAll('date'), captions = fd.getAll('caption'), statuses = fd.getAll('postStatus');
      const updated = channelsList.map((channel,i) => ({channel, date:dates[i], caption:captions[i], status:statuses[i], day: c.campaign.posts[i]?.day || ''}));
      if (updated.some(p => p.status === 'scheduled' && !p.date)) throw new Error('Scheduled posts need a date.');
      await api('campaigns/' + id,'PATCH',{status:fd.get('status'),posts:updated});
    });
}
function newLead() {
  dialog('Add a lead','<form><div class="fields">' + field('Name','name','','text','required maxlength="200"') + field('Email','email','','email','required maxlength="200"') + field('Interest','interest','','text','required maxlength="200"') +
    '</div><label class="check"><input type="checkbox" name="consent" required> Contact consent obtained</label>' + submit('Save lead') + '</form>', async fd => {
      await api('leads','POST',{name:fd.get('name'),email:fd.get('email'),interest:fd.get('interest'),consent:fd.has('consent')});
    });
}
function manageLead(id) {
  const l = state.leads.find(x => x.id === id);
  if (!l) return;
  dialog(l.name,'<form><p>' + esc(l.email) + ' · ' + esc(l.interest) + '</p><label>Pipeline stage<select name="stage">' + options(stages,l.stage || 'new') +
    '</select></label><label>Notes<textarea name="notes" maxlength="2000">' + esc(l.notes) + '</textarea></label>' + (l.draft ? '<label>Follow-up draft<textarea readonly>' + esc(l.draft) + '</textarea></label>' : '<button type="button" class="secondary" data-draft="' + esc(id) + '">Draft follow-up</button>') +
    (l.status === 'drafted' ? '<button type="button" class="secondary" data-approve="' + esc(id) + '">Approve follow-up</button>' : '') +
    (l.status === 'approved' ? '<button type="button" class="secondary" data-copy="' + esc(id) + '">Copy approved draft</button>' : '') + submit('Save lead') + '</form>', async fd => {
      await api('leads/' + id,'PATCH',{stage:fd.get('stage'),notes:fd.get('notes')});
    });
}
function addMetric() {
  const fields = ['impressions','clicks','conversions','spend','revenue'].map(k => field(k[0].toUpperCase()+k.slice(1) + (['spend','revenue'].includes(k) ? ' (INR)' : ''),k,'0','number','required min="0" step="any"')).join('');
  dialog('Add performance results','<form><div class="fields">' + field('Date','date',today(),'date','required') + '<label>Channel<select name="channel">' + options(channels,'Instagram') + '</select></label>' + fields + '</div>' + submit('Save results') + '</form>', async fd => {
    const data = Object.fromEntries(fd);
    for (const k of ['impressions','clicks','conversions','spend','revenue']) data[k] = Number(data[k]);
    await api('metrics','POST',data);
  });
}
function exportCSV(kind) {
  const rows = kind === 'metrics'
    ? [['Date','Channel','Impressions','Clicks','Conversions','Spend INR','Revenue INR'],...state.metrics.map(m => [m.date,m.channel,m.impressions,m.clicks,m.conversions,m.spend,m.revenue])]
    : [['Brand','Offer','Audience','Goal','Status','Generation'],...state.campaigns.map(c => [c.brief.brand,c.brief.offer,c.brief.audience,c.brief.goal,c.status || 'draft',c.mode])];
  const csv = rows.map(row => row.map(v => '"' + String(v ?? '').replace(/^[=+@-]/, "'$&").replace(/"/g,'""') + '"').join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const a = document.createElement('a'); a.href = url; a.download = kind + '.csv'; a.click(); URL.revokeObjectURL(url);
}
document.addEventListener('input', e => {
  if (e.target.id === 'campaignSearch') { search = e.target.value; $('#campaignList').innerHTML = campaignTiles(filteredCampaigns()); }
});
document.addEventListener('click', async e => {
  const b = e.target.closest('button');
  if (!b) return;
  try {
    if (b.id === 'newCampaign' || b.dataset.action === 'new') return newCampaign();
    if (b.id === 'closeDialog') return $('#editor').close();
    if (b.dataset.view || b.dataset.go) return go(b.dataset.view || b.dataset.go);
    if (b.dataset.edit) return editCampaign(b.dataset.edit);
    if (b.dataset.lead) return manageLead(b.dataset.lead);
    if (b.dataset.month) { month = new Date(month.getFullYear(),month.getMonth()+Number(b.dataset.month),1); return render(); }
    if (b.dataset.action === 'lead') return newLead();
    if (b.dataset.action === 'metric') return addMetric();
    if (b.dataset.action === 'export-metrics') return exportCSV('metrics');
    if (b.dataset.action === 'export-campaigns') return exportCSV('campaigns');
    if (b.dataset.addPost) {
      const block = document.createElement('div');
      block.className = 'post-edit';
      block.innerHTML = '<h3>New post</h3><div class="fields"><label>Channel<select name="channel">' + options(['Instagram','Facebook','LinkedIn','Other'],'Instagram') +
        '</select></label>' + field('Date','date','','date') + '<label>Status<select name="postStatus">' + options(['draft','scheduled','published'],'draft') +
        '</select></label></div><label>Caption<textarea name="caption" required maxlength="5000"></textarea></label>';
      b.closest('.actions').before(block);
      return;
    }
    if (b.dataset.delete && confirm('Delete this campaign permanently?')) {
      await api('campaigns/' + b.dataset.delete,'DELETE'); $('#editor').close(); await refresh(); return notice('Campaign deleted.');
    }
    if (b.dataset.draft || b.dataset.approve) {
      const id = b.dataset.draft || b.dataset.approve;
      await api('leads/' + id + '/' + (b.dataset.draft ? 'draft' : 'approve'),'POST',{});
      $('#editor').close(); await refresh(); return manageLead(id);
    }
    if (b.dataset.copy) {
      const l = state.leads.find(x => x.id === b.dataset.copy);
      await navigator.clipboard.writeText(l.draft); return notice('Approved draft copied.');
    }
  } catch (err) { notice(err.message,true); if ($('#editor').open) { const p = document.createElement('p'); p.className='form-error'; p.textContent=err.message; $('#dialogBody').append(p); } }
});
refresh().catch(e => notice(e.message,true));
