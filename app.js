/* My Day: vanilla JS, no build step. Saves on this device; syncs to your own Supabase project if you sign in. */
const app = document.getElementById('app'), dlg = document.getElementById('dlg');
let items = [], tab = 'Today', day = iso(new Date()), month = day.slice(0, 7);
let skip = 0, installEv, toastTimer;
const openFolds = new Set();

/* ---------- small helpers ---------- */
function iso(d){return new Date(d - d.getTimezoneOffset()*6e4).toISOString().slice(0,10)}
const esc = s => String(s??'').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const of = k => items.filter(i => i.kind===k);
const get = id => items.find(i => i.id===id);
const uid = () => crypto.randomUUID();
const today = () => iso(new Date());
const addDays = (d,n) => { const x=new Date(d+'T12:00'); x.setDate(x.getDate()+n); return iso(x) };
const addMonths = (m,n) => { const x=new Date(m+'-01T12:00'); x.setMonth(x.getMonth()+n); return iso(x).slice(0,7) };
const prev = d => addDays(d,-1);
const mins = t => { const [h,m]=(t||'0:0').split(':'); return +h*60 + +m };
const clock = m => String(Math.floor(m%1440/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const num = n => (+n||0).toLocaleString();
const nb = s => s.replace(/ /g, '\u00a0');   // keep values like "PKR 120,000" and "Thu, Dec 31" on one line
const fmtDate = d => d ? new Date(d+'T12:00').toLocaleDateString(undefined, {weekday:'short', day:'numeric', month:'short', ...(d.slice(0,4)!==today().slice(0,4) && {year:'numeric'})}) : '';
const rel = d => d===today() ? 'Today' : d===addDays(today(),1) ? 'Tomorrow' : d===prev(today()) ? 'Yesterday' : fmtDate(d);
const fmtTime = t => t ? new Date(2000,0,1,...t.split(':').map(Number)).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'}) : '';
const monthName = m => new Date(m+'-01T12:00').toLocaleDateString(undefined,{month:'long',year:'numeric'});
const hello = () => { const h=new Date().getHours(); return h<12 ? 'Good morning' : h<18 ? 'Good afternoon' : 'Good evening' };

const ICONS = {
  today:'<rect x="3" y="4.5" width="18" height="16" rx="3.5"/><path d="M3 9.5h18M8 3v3M16 3v3"/><path d="m9 15 2 2 4-4"/>',
  work:'<rect x="3" y="7" width="18" height="13" rx="3"/><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3 13h18"/>',
  clients:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.6-3.4 3.2-5.5 6.5-5.5s5.9 2.1 6.5 5.5"/><path d="M16 4.7a3.5 3.5 0 0 1 0 6.6M18.2 14.8c1.9.7 3 2.4 3.3 5.2"/>',
  money:'<rect x="2.5" y="6" width="19" height="12" rx="3"/><circle cx="12" cy="12" r="2.6"/><path d="M6 12h.01M18 12h.01"/>',
  grow:'<path d="M12 21v-9"/><path d="M12 12c0-4 2.5-6.5 7-6.5 0 4-2.5 6.5-7 6.5Z"/><path d="M12 15.5c0-3-2-5-6-5 0 3 2 5 6 5Z"/>',
  routine:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  edit:'<path d="M4 20h4L19 9a2.1 2.1 0 0 0-3-3L5 17v3Z"/><path d="m14.5 7.5 3 3"/>',
  up:'<path d="m6 15 6-6 6 6"/>', down:'<path d="m6 9 6 6 6-6"/>', left:'<path d="m15 6-6 6 6 6"/>', right:'<path d="m9 6 6 6-6 6"/>',
  plus:'<path d="M12 5v14M5 12h14"/>', check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>', arrow:'<path d="M5 12h14M13 6l6 6-6 6"/>',
  alert:'<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5M12 16h.01"/>',
  download:'<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', upload:'<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>',
  out:'<path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3M16 8l4 4-4 4M20 12H9"/>'
};
const ic = (n, s=20) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${ICONS[n]}</svg>`;
const chip = (html, tone='') => `<span class="chip ${tone}">${html}</span>`;
const chk = (attr, on, label, off) => `<label class="chk"><input type="checkbox" ${attr} aria-label="${esc(label)}" ${on?'checked':''} ${off?'disabled':''}></label>`;

function toast(msg, bad){
  const t = document.getElementById('toast');
  t.textContent = msg; t.className = 'show' + (bad ? ' bad' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.className = '', 4500);
}

/* ---------- what you can store ---------- */
const F = (n,label,type='text',opts,req) => ({n,label,type,opts,req});
const cur = F('currency','Currency','select',['PKR','USD','CAD','AED','SAR','GBP','EUR']);
const client = F('client','Client','client');
const KINDS = {
  routine: {title:'Daily routine', f:[F('title','Activity'),F('start','Start','time'),F('end','End','time')]},
  task:    {title:'Tasks', f:[F('title','Task'),F('date','Date','date',0,1),F('priority','Priority','select',['Normal','Urgent','Low']),client]},
  client:  {title:'Clients', f:[F('title','Name'),F('type','New or old','select',['New','Old']),F('status','Status','select',['Lead','Active','On hold','Finished']),F('contact','Contact'),F('note','Notes','textarea')]},
  revision:{title:'Revisions', f:[F('title','What to revise'),client,F('date','Due','date'),F('status','Status','select',['Pending','In progress','Sent'])]},
  payment: {title:'Client payments', f:[F('title','For'),client,F('amount','Amount','number'),cur,F('date','Due','date'),F('status','Status','select',['Pending','Received'])]},
  bill:    {title:'Payments to make', f:[F('title','Pay to / for'),F('amount','Amount','number'),cur,F('date','Due','date'),F('repeat','Repeat','select',['Once','Monthly']),F('status','Status','select',['Unpaid','Paid'])]},
  expense: {title:'Expenses', f:[F('title','Spent on'),F('amount','Amount','number'),cur,F('date','Date','date'),F('type','Type','select',['Household','Personal'])]},
  habit:   {title:'Habits', f:[F('title','Habit'),F('group','Type','select',['Worship','Habit','Self care','Learning'])]},
  learn:   {title:'Self learning', f:[F('title','Skill or topic'),F('step','Next small step'),F('status','Status','select',['To learn','Learning','Done'])]},
  goal:    {title:'Savings goals', f:[F('title','Goal'),F('target','Target','number'),F('saved','Saved so far','number'),cur]}
};
const ONE = {routine:'routine activity', task:'task', client:'client', revision:'revision', payment:'payment', bill:'bill', expense:'expense', habit:'habit', learn:'topic', goal:'savings goal'};
const DONE = {revision:['Sent','Pending'], payment:['Received','Pending'], bill:['Paid','Unpaid']};
const FIN = {revision:'Sent', payment:'Received', bill:'Paid', learn:'Done'};
const isDone = o => o.kind==='task' ? !!o.done : !!FIN[o.kind] && o.status===FIN[o.kind];

/* ---------- saving: always on this device first, then synced if you sign in ---------- */
const KEY = 'myday:items', META = 'myday:sync';
let tomb = [], dirty = new Set(), pullTs = -1, owner = '', lastU = 0;   // deleted items, ids not yet uploaded, last pull time, account
const stamp = () => (lastU = Math.max(Date.now(), lastU + 1));          // every change gets a rising timestamp; the newest edit wins
const readJSON = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } };
const FULL = "Not saved: this browser's storage is full or blocked.";

function write(){
  const keys = [KEY, META], prev = keys.map(k => localStorage.getItem(k));
  try {
    localStorage.setItem(KEY, JSON.stringify(items));
    localStorage.setItem(META, JSON.stringify({tomb, dirty:[...dirty], pull:pullTs, owner}));
    return true;
  } catch {
    try { keys.forEach((k,i) => prev[i]===null ? localStorage.removeItem(k) : localStorage.setItem(k, prev[i])) } catch {}
    return false;
  }
}
// Run a change; if it cannot be stored, undo it so the screen never shows something that was not kept.
function commit(fn){
  const snap = [items, tomb, new Set(dirty)];
  fn();
  if(write()) return true;
  [items, tomb, dirty] = snap; toast(FULL, true); return false;
}
function loadState(){
  const a = readJSON(KEY, []), m = readJSON(META, {});
  items = Array.isArray(a) ? a : []; tomb = Array.isArray(m.tomb) ? m.tomb : [];
  dirty = new Set(Array.isArray(m.dirty) ? m.dirty : []); pullTs = typeof m.pull==='number' ? m.pull : -1; owner = m.owner || '';
  let fix = false;
  items.forEach(o => {   // items saved before sync existed have no timestamp
    if(o._u!==undefined) return;
    fix = true;
    if(/^default-\d+$/.test(o.id) && !(o.days||[]).length){ o._u = 0; o._seed = true } else o._u = stamp();
  });
  if(fix) write();
}
function saveMany(list){
  if(!list.length) return true;
  const ok = commit(() => {
    const next = items.slice(), at = new Map(next.map((o,i) => [o.id,i])), ids = new Set(list.map(o => o.id));
    tomb = tomb.filter(t => !ids.has(t.id));
    for(const o of list){
      const {_seed, _del, ...rest} = o, n = {...rest, _u:stamp()}, i = at.get(o.id);
      if(i===undefined){ at.set(o.id, next.length); next.push(n) } else next[i] = n;
      dirty.add(o.id);
    }
    items = next;
  });
  render(); if(ok) syncSoon();
  return ok;
}
const save = o => saveMany([o]);
function remove(id){
  const o = get(id); if(!o) return;
  const ok = commit(() => { items = items.filter(i => i.id!==id); tomb = [...tomb.filter(t => t.id!==id), {id, kind:o.kind, _u:stamp(), _del:true}]; dirty.add(id) });
  render(); if(ok) syncSoon();
}

/* ---------- optional sync with your own Supabase project ---------- */
const CFG = window.CONFIG || {};
const configured = !!(CFG.url && CFG.anonKey && !/YOUR-/.test(CFG.url + CFG.anonKey));
let sb, session, authReady = false, syncing = false, again = false, syncTimer;
const st = {s: configured ? 'out' : 'off', at: 0, err: ''};
const softRender = () => { if(!document.activeElement?.matches?.('#sync input')) render() };   // never wipe a half-typed sign-in form

function setSt(s, err=''){
  const wasErr = st.s==='err';
  st.s = s; st.err = err; if(s==='ok') st.at = Date.now();
  if(wasErr !== (s==='err')) softRender();
  const e = document.getElementById('syncline'); if(e) e.innerHTML = syncLine();
}
const syncSoon = () => { clearTimeout(syncTimer); if(sb && session) syncTimer = setTimeout(sync, 1200) };
const errMsg = e => e?.message || String(e);

async function sync(){
  if(!sb || !session) return;
  if(syncing){ again = true; return }
  if(!navigator.onLine) return setSt('offline');
  syncing = true; setSt('busy');
  let changed = false;
  try {
    const user_id = session.user.id;
    // 1. Pull what changed elsewhere. The newest edit of each item wins; deletions arrive as markers.
    const since = pullTs < 0 ? -1 : pullTs - 36e5, rows = [];
    for(let from=0;;from+=1000){
      const r = await sb.from('items').select('id,kind,data,u,del').gt('u', since).order('u').order('id').range(from, from+999);
      if(r.error) throw r.error;
      rows.push(...r.data); if(r.data.length<1000) break;
    }
    const byId = new Map(items.map(o => [o.id,o])), dead = new Map(tomb.map(o => [o.id,o]));
    let maxU = pullTs;
    for(const r of rows){
      maxU = Math.max(maxU, r.u);
      const l = byId.get(r.id) || dead.get(r.id);
      if(l && !l._seed && r.u <= (l._u ?? 0)) continue;           // ours is newer or the same
      changed = true; dirty.delete(r.id);
      if(r.del){ byId.delete(r.id); dead.set(r.id, {id:r.id, kind:r.kind, _u:r.u, _del:true}) }
      else { dead.delete(r.id); byId.set(r.id, {...r.data, id:r.id, kind:r.kind, _u:r.u}) }   // set() keeps an existing item's position
    }
    items = [...byId.values()];
    tomb = [...dead.values()].filter(t => dirty.has(t.id) || Date.now() - t._u < 400*864e5);   // forget old deletions after a year
    pullTs = maxU;
    // 2. Push this device's unsent changes.
    const mine = new Map([...items, ...tomb].map(o => [o.id,o])), sent = new Map(), out = [];
    for(const id of [...dirty]){
      const o = mine.get(id); if(!o){ dirty.delete(id); continue }
      sent.set(id, o._u);
      if(o._del) out.push({user_id, id, kind:o.kind, data:{}, u:o._u, del:true});
      else { const {id:_i, kind, _u, _seed, ...data} = o; out.push({user_id, id, kind, data, u:_u, del:false}) }
    }
    for(let n=0; n<out.length; n+=200){
      const r = await sb.from('items').upsert(out.slice(n, n+200), {onConflict:'user_id,id'});
      if(r.error) throw r.error;
    }
    const now = new Map([...items, ...tomb].map(o => [o.id,o]));
    sent.forEach((u,id) => { if(now.get(id)?._u === u) dirty.delete(id) });   // edited again meanwhile: stays queued
    if(!write()) toast(FULL, true);
    setSt('ok');
  } catch(e) {
    write(); setSt('err', errMsg(e));
  } finally {
    syncing = false;
    if(changed) softRender();
    if(again){ again = false; syncSoon() }
  }
}
function onSignedIn(){
  const id = session.user.id;
  if(owner !== id){   // first time this account is used on this device: upload everything that is here
    owner = id; pullTs = -1;
    items.forEach(o => { if(!o._seed) dirty.add(o.id) }); tomb.forEach(t => dirty.add(t.id));
    write();
  }
  sync();
}
// Pinned version with an integrity hash. Loaded only when sync is set up, so it can never slow down or break opening the app.
const LIB = ['https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js', 'sha384-0w2KAL2YHP6wKOkUDzkCDGgVvfmHnj02DHeQ6XcHOgTfFsGyonKOpShMH1x6nk9o'];
const loadLib = () => new Promise(done => {
  if(window.supabase) return done(true);
  const s = document.createElement('script');
  s.src = LIB[0]; s.integrity = LIB[1]; s.crossOrigin = 'anonymous';
  s.onload = () => done(true); s.onerror = () => done(false);
  document.head.append(s);
});
async function initSync(){
  if(!configured) return;
  if(!await loadLib() || typeof supabase==='undefined'){ setSt('nolib'); return softRender() }
  sb = supabase.createClient(CFG.url, CFG.anonKey);
  sb.auth.onAuthStateChange((ev, s) => {
    session = s; authReady = true;
    setTimeout(() => { if(s) onSignedIn(); else setSt('out'); softRender() }, 0);   // not inside the callback: the library may deadlock
  });
}
async function signIn(f){
  const msg = f.querySelector('.msg'), btn = f.querySelector('button');
  if(!sb) return msg.textContent = 'Sync is still loading. Try again in a moment.';
  btn.disabled = true; msg.textContent = '';
  const {error} = await sb.auth.signInWithPassword({email:f.email.value.trim(), password:f.password.value}).catch(error => ({error}));
  btn.disabled = false;
  if(error) return msg.textContent = errMsg(error);
  document.activeElement?.blur(); render(); toast('Signed in. Syncing…');
}
const ago = t => { const m = Math.round((Date.now()-t)/6e4); return m<1 ? 'just now' : m<60 ? m+' min ago' : new Date(t).toLocaleString(undefined,{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}) };
function syncLine(){
  const who = `Signed in as <strong>${esc(session?.user?.email||'')}</strong>. `;
  return who + (st.s==='busy' ? 'Syncing…' : st.s==='err' ? `Could not sync: ${esc(st.err)}. Your changes are safe on this device and will upload on the next try.`
    : st.s==='offline' ? "Offline. Changes are saved on this device and will sync when you're back." : st.at ? 'Last synced '+ago(st.at)+'.' : 'Waiting to sync.');
}
function syncCard(){
  if(!configured) return `<div class="card account" id="sync"><h3>Sync across devices</h3><p>Off. Your plans are saved only on this device. To keep one copy for your phone and your computer, follow the Sync steps in the README.</p></div>`;
  if(st.s==='nolib') return `<div class="card account" id="sync"><h3>Sync across devices</h3><p>The sync library could not load, so the app is running on this device only. Check your connection and reload.</p></div>`;
  if(!session) return `<form class="card account" id="sync"><h3>Sync across devices</h3><p>Sign in to keep one copy of your plans in your own Supabase project, shared by all your devices. Everything here is uploaded the first time you sign in.</p>
    <label><span>Email</span><input type="email" name="email" autocomplete="email" required></label>
    <label><span>Password</span><input type="password" name="password" autocomplete="current-password" required></label>
    <p class="msg" role="alert"></p><button class="main">Sign in and sync</button></form>`;
  return `<div class="card account" id="sync"><h3>Sync across devices</h3><p id="syncline">${syncLine()}</p>
    <div class="btns"><button data-sync>${ic('arrow',18)}Sync now</button><button data-sync-out>${ic('out',18)}Sign out</button></div></div>`;
}

/* ---------- timetable ---------- */
function blocks(){
  const d = get('day-'+day);
  return (d ? d.blocks : of('routine').map(r=>({id:r.id,title:r.title,start:r.start,end:r.end,done:false})))
    .slice().sort((a,b)=>(a.start||'').localeCompare(b.start||''));
}
const saveDay = b => save({id:'day-'+day, kind:'day', blocks:b});
const inBlock = (x, n) => { const s=mins(x.start), e=mins(x.end); return s!==e && (e>s ? n>=s&&n<e : n>=s||n<e) };
const nowMin = () => { const d=new Date(); return d.getHours()*60+d.getMinutes() };

function strip(b){
  const seg = (s,e,d) => `<i class="${d?'d':''}" data-l="${+(s/14.4).toFixed(2)}" data-w="${+((e-s)/14.4).toFixed(2)}"></i>`;
  const n = nowMin();
  return `<div class="stripcard"><div class="strip" role="img" aria-label="Your day from 12 am to 12 am">${b.map(x=>{const s=mins(x.start),e=mins(x.end);
    return e>s ? seg(s,e,x.done) : e<s ? seg(s,1440,x.done)+seg(0,e,x.done) : ''}).join('')}
    ${day===today()?`<b data-l="${+(n/14.4).toFixed(2)}"></b>`:''}</div>
    <div class="hours"><span>12 am</span><span>6 am</span><span>12 pm</span><span>6 pm</span><span>12 am</span></div></div>`;
}
function shift(){
  const now = nowMin();
  saveDay(blocks().map(x => {
    const st=mins(x.start), en=mins(x.end), night=en<st;
    if(x.done || (!night && en<=now)) return x;
    const started = st<=now && (night || now<en);
    return {...x, start: started?x.start:clock(st+30), end: night?x.end:clock(Math.min(en+30,1439))};
  }));
}

/* ---------- rows ---------- */
const sums = list => tally(list).map(([c,v])=>c+' '+v.toLocaleString()).join(', ');
function tally(list){ const t={}; list.forEach(x=>t[x.currency||'']=(t[x.currency||'']||0)+(+x.amount||0)); return Object.entries(t) }
const stat = (label, list) => `<div class="stat"><span>${label}</span>${tally(list).map(([c,v])=>`<strong class="${v<0?'neg':''}">${esc(c)} ${v.toLocaleString()}</strong>`).join('') || '<strong>0</strong>'}</div>`;
function clientSummary(id){
  const r = of('revision').filter(x=>x.client===id && x.status!=='Sent').length;
  const owed = sums(of('payment').filter(x=>x.client===id && x.status!=='Received'));
  return [r&&r+' pending revision(s)', owed&&'owes '+owed].filter(Boolean).join(', ');
}

function row(o){
  const k = KINDS[o.kind], st = k.f.find(f=>f.n==='status'), dl = k.f.find(f=>f.n==='date');
  const done = isDone(o), late = !done && DONE[o.kind] && o.date && o.date < today();
  const text = [get(o.client)?.title, o.amount && nb(`${o.currency} ${num(o.amount)}`),
    o.target && nb(`${o.currency} ${num(o.saved)} of ${num(o.target)}`),
    o.start && nb(`${fmtTime(o.start)} to ${fmtTime(o.end)}`), o.kind==='client' && clientSummary(o.id),
    dl && o.date && nb((dl.label==='Due'?'Due ':'')+rel(o.date)), o.type, o.step, o.repeat==='Monthly'&&'Monthly']
    .filter(Boolean).map(esc).join(' · ');
  const chips = (late ? chip(ic('alert',12)+'Overdue','bad') : '') + (o.priority==='Urgent' ? chip(ic('alert',12)+'Urgent','bad') : o.priority==='Low' ? chip('Low') : '');
  const pct = o.target ? Math.max(0, Math.min(100, (+o.saved||0)/(+o.target)*100)) : null;
  return `<div class="row ${done?'done':''} ${late?'late':''}">
    ${o.kind==='task'||DONE[o.kind] ? chk(`data-check="${o.id}"`, done, 'Done: '+o.title) : ''}
    <div class="t"><span class="ttl">${esc(o.title)}</span><small class="meta">${chips}${text?`<span>${text}</span>`:''}</small>
    ${pct===null?'':`<div class="bar" role="img" aria-label="${Math.round(pct)}% saved"><i data-w="${pct.toFixed(1)}"></i></div>`}</div>
    ${st?`<select data-status="${o.id}" aria-label="Status of ${esc(o.title)}">${st.opts.map(s=>`<option ${s===o.status?'selected':''}>${s}</option>`).join('')}</select>`:''}
    <button class="icon" data-edit="${o.id}" aria-label="Edit ${esc(o.title)}">${ic('edit')}</button></div>`;
}

const rank = t => ({Urgent:0,Low:2}[t.priority] ?? 1);
const sortTasks = l => l.sort((a,b)=>rank(a)-rank(b) || (a.order??1e15)-(b.order??1e15) || (a.date||'').localeCompare(b.date||''));
const dayTasks = () => sortTasks(of('task').filter(t => t.date===day || (day===today() && ((!t.done && t.date<day) || t.doneOn===day))));
function taskRow(t, mv){
  const late = !t.done && t.date<today();
  const chips = (t.priority==='Urgent' && !t.done ? chip(ic('alert',12)+'Urgent','bad') : '')
    + (late ? chip(ic('alert',12)+'Planned '+esc(fmtDate(t.date)),'bad') : '')
    + (t.moved ? chip('Moved '+t.moved+'×','hi') : '')
    + (t.done ? '' : `<button class="pill sm" data-later="${t.id}">Tomorrow ${ic('arrow',14)}</button>`);
  return `<div class="row ${t.done?'done':''} ${late||t.priority==='Urgent'&&!t.done?'late':''}">
  ${chk(`data-check="${t.id}"`, t.done, 'Done: '+t.title)}
  <div class="t"><span class="ttl">${esc(t.title)}</span><small class="meta">${chips}</small></div>
  ${mv&&!t.done?`<span class="mv"><button class="icon" data-up="${t.id}" aria-label="Move up" ${mv.up?'':'disabled'}>${ic('up',18)}</button><button class="icon" data-down="${t.id}" aria-label="Move down" ${mv.down?'':'disabled'}>${ic('down',18)}</button></span>`:''}
  <button class="icon" data-edit="${t.id}" aria-label="Edit ${esc(t.title)}">${ic('edit')}</button></div>`;
}
function taskList(){
  const l = dayTasks(), open = l.filter(t=>!t.done), old = open.filter(t=>t.date<today());
  const mv = t => { const i = open.indexOf(t); return t.done ? null : {up: i>0 && rank(open[i-1])===rank(t), down: i<open.length-1 && rank(open[i+1])===rank(t)} };
  return `<form id="quick" class="quick"><input name="title" placeholder="Add a task…" aria-label="New task" autocomplete="off" required>
    <button class="main" value="Normal">Add</button><button class="warn" value="Urgent">Urgent</button></form>
    <div class="head"><h2>Tasks <span class="count">${l.length-open.length}/${l.length} done</span></h2></div>
    ${old.length?`<button class="pill wide" data-pull>${ic('arrow',16)}Move ${old.length} unfinished to today</button>`:''}
    <div class="list">${l.map(t=>taskRow(t,mv(t))).join('') || '<div class="empty">No tasks for this day. Type one and press Add.</div>'}</div>`;
}
function move(id, step){
  const l = dayTasks().filter(t=>!t.done), i = l.findIndex(t=>t.id===id), j = i+step;
  if(i<0 || !l[j] || rank(l[i])!==rank(l[j])) return;
  [l[i],l[j]] = [l[j],l[i]];
  saveMany(l.map((t,n)=>({...t,order:n})));
}

function section(kind, list=of(kind), title=KINDS[kind].title){
  const key = o => kind==='routine' ? o.start||'' : kind==='client' ? (o.title||'').toLowerCase() : o.date||'9';
  const open = list.filter(o=>!isDone(o)).sort((a,b)=>key(a).localeCompare(key(b)));
  const fin = list.filter(isDone).sort((a,b)=>key(b).localeCompare(key(a)));
  const fk = tab+'-'+kind;
  return `<div class="head"><h2>${title}</h2><button class="pill" data-add="${kind}">${ic('plus',16)}Add</button></div>
    <div class="list">${open.map(row).join('') || `<div class="empty">${fin.length?'Nothing open right now.':'Nothing here. Press Add.'}</div>`}</div>
    ${fin.length?`<details class="fold" data-fold="${fk}" ${openFolds.has(fk)?'open':''}><summary>${FIN[kind]||'Done'} (${fin.length})</summary><div class="list">${fin.map(row).join('')}</div></details>`:''}`;
}

function nowCard(){
  if(day!==today()) return '';
  const n = nowMin(), b = blocks().find(x=>!x.done && inBlock(x,n));
  const all = dayTasks(), t = all.find(t=>!t.done);
  return `<section class="now" aria-label="Right now"><div class="nowtop"><span class="live">Now</span><small>${b?esc(b.title)+' · until '+fmtTime(b.end):'Free time'}</small></div>
    <h2>${t?esc(t.title):all.length?'All tasks done':'Nothing planned yet'}</h2>
    ${t?`<button class="main" data-finish="${t.id}">${ic('check',18)}Done</button>`:`<p>${all.length?'Nothing left on your list. Enjoy the rest of your day.':'Add your first task below and it shows up here.'}</p>`}</section>`;
}
function review(){
  const w = iso(new Date(Date.now()-6*864e5)), t = of('task');
  const stuck = sortTasks(t.filter(x=>!x.done && x.moved>=3));
  const done7 = t.filter(x=>x.done && x.doneOn>=w).length, over = t.filter(x=>!x.done && x.date<today()).length;
  return `<div class="stats"><div class="stat"><span>Tasks done, last 7 days</span><strong>${done7}</strong></div>
    <div class="stat ${over?'bad':''}"><span>Overdue</span><strong>${over}</strong></div></div>
    ${stuck.length?`<div class="head"><h2>Stuck: split, schedule or delete</h2></div><div class="list">${stuck.map(x=>taskRow(x)).join('')}</div>`:''}`;
}

/* ---------- default habits (added once, on first run; edit or delete freely) ---------- */
const DEFAULTS = [
  ['Fajr prayer','Worship'],['Dhuhr prayer','Worship'],['Asr prayer','Worship'],['Maghrib prayer','Worship'],['Isha prayer','Worship'],
  ['Read Quran (at least one page)','Worship'],['Morning adhkar','Worship'],['Evening adhkar','Worship'],['Duha prayer','Worship'],['Give sadaqah, even something small','Worship'],
  ['Walk 20 minutes','Self care'],['Sleep on time','Self care'],['Read 10 pages','Learning']
].map(([title,group],i) => ({id:'default-'+i, kind:'habit', title, group, days:[]}));
const asSeed = o => ({...o, _u:0, _seed:true});   // seeds never overwrite data from another device and are not uploaded until you change them

/* ---------- grow ---------- */
const IDEAS = ['Walk outside for 15 minutes, no phone','Call or message an old friend','Teach someone one thing you learned','Read 5 pages of a non-work book','Clear one small corner of your desk','Stretch for 5 minutes and drink water','Write down three things that went well','Cook or try something new','Sketch an idea just for fun','Spend 30 minutes with family, phones away','Message one old client to say hello','Try one new tool for 20 minutes'];
const idea = () => IDEAS[(Math.floor(new Date(today())/864e5)+skip)%IDEAS.length];
function streak(h){ const s=new Set(h.days||[]); let d=s.has(today())?today():prev(today()), n=0; while(s.has(d)){n++; d=prev(d)} return n }
function habitRow(h){
  const s=new Set(h.days||[]); let d=day, dots='';
  for(let i=0;i<7;i++){ dots=`<i class="${s.has(d)?'on':''}"></i>`+dots; d=prev(d) }
  const n = streak(h);
  return `<div class="row">${chk(`data-habit="${h.id}"`, s.has(day), 'Done: '+h.title, day>today())}
  <div class="t"><span class="ttl">${esc(h.title)}</span><small class="meta"><span class="dots" role="img" aria-label="Last 7 days">${dots}</span><span>${n} day streak</span></small></div>
  <button class="icon" data-edit="${h.id}" aria-label="Edit ${esc(h.title)}">${ic('edit')}</button></div>`;
}
const habits = group => { const l = of('habit').filter(h=>h.group===group); return l.length ? `<div class="head"><h2>${group}</h2></div><div class="list">${l.map(habitRow).join('')}</div>` : '' };
const allHabits = () => ['Worship','Habit','Self care','Learning'].map(habits).join('');

/* ---------- tabs ---------- */
const VIEWS = {
  Today(){
    const b = blocks(), end = day, n = nowMin(), isToday = day===today();
    return `<div class="daynav"><button class="icon" data-day="-1" aria-label="Previous day">${ic('left')}</button>
      <input type="date" id="day" value="${day}" aria-label="Choose a day"><button class="icon" data-day="1" aria-label="Next day">${ic('right')}</button>
      ${isToday?'':'<button class="pill" data-today>Back to today</button>'}</div>
    ${nowCard()}${taskList()}
    <div class="head"><h2>Timetable <span class="count">${b.filter(x=>x.done).length}/${b.length} done</span></h2>
      <span class="btns">${isToday?'<button class="pill" data-shift>Running late +30 min</button>':''}<button class="pill" data-block="new">${ic('plus',16)}Add for this day</button></span></div>
    ${strip(b)}
    <div class="list">${b.map(x=>{const live = isToday && !x.done && inBlock(x,n);
      return `<div class="row ${x.done?'done':''} ${live?'cur':''}">${chk(`data-tick="${x.id}"`, x.done, 'Done: '+x.title)}
      <div class="t"><span class="ttl">${esc(x.title)}</span><small class="meta">${live?chip('Now','hi'):''}<span>${fmtTime(x.start)} to ${fmtTime(x.end)}</span></small></div>
      <button class="icon" data-block="${x.id}" aria-label="Edit ${esc(x.title)}">${ic('edit')}</button></div>`}).join('') || '<div class="empty">Set up your Routine tab once, and it appears here every day.</div>'}</div>
    ${allHabits()}
    ${section('revision', of('revision').filter(r=>r.status!=='Sent'), 'Pending revisions')}
    ${section('bill', of('bill').filter(x=>x.status!=='Paid' && x.date<=end), 'Due to pay')}`;
  },
  Work(){ return review() + section('revision') + section('task') },
  Clients(){ return ['New','Old'].map(t=>section('client', of('client').filter(c=>c.type===t), t+' clients')).join('') },
  Money(){
    const m = month, inM = x => (x.doneOn||x.date||'').startsWith(m);
    const got = of('payment').filter(x=>x.status==='Received' && inM(x)), paid = of('bill').filter(x=>x.status==='Paid' && inM(x));
    const exp = of('expense').filter(x=>x.date?.startsWith(m));
    const net = [...got, ...[...paid, ...exp].map(x=>({...x,amount:-x.amount}))];
    return `<div class="stats">${stat('Received',got)}${stat('Received minus paid and spent',net)}${stat('Bills paid',paid)}${stat('Spent',exp)}</div>
    <div class="head"><h2>Open balances</h2></div>
    <div class="stats">${stat('Clients owe you', of('payment').filter(x=>x.status!=='Received'))}${stat('You still have to pay', of('bill').filter(x=>x.status!=='Paid'))}</div>
    ${section('payment', of('payment').filter(x=>x.status!=='Received' || inM(x)))}${section('bill', of('bill').filter(x=>x.status!=='Paid' || inM(x)))}
    ${section('expense', exp, 'Expenses in '+monthName(m))}${section('goal')}`;
  },
  Grow(){
    return `<section class="now idea"><div class="nowtop"><span class="live">Try today</span></div><h2>${esc(idea())}</h2>
      <div class="btns"><button class="main" data-idea>Add to tasks</button><button class="ghostw" data-another>Another one</button></div></section>
    <div class="head"><h2>Daily checks for ${esc(rel(day))}</h2><button class="pill" data-add="habit">${ic('plus',16)}Add habit</button></div>
    ${allHabits() || `<div class="empty"><p>No habits yet.</p><button class="main" data-starter>Add default habits</button></div>`}
    ${section('learn')}`;
  },
  Routine(){
    return section('routine') + `<p class="note">Changes apply to days you have not edited or ticked yet.</p>
    <div class="head"><h2>Your data</h2></div>
    ${syncCard()}
    <div class="head"><h2>${session ? 'Backup file (optional)' : 'Backup'}</h2></div>
    <div class="card account"><p>${session
      ? 'Your plans sync automatically, so you do not need to do anything. This just saves a copy as a file, which is handy to keep once in a while.'
      : 'Plans are saved on this device only until you sign in above. A backup file is the safety net, so download one now and then.'}</p>
      <div class="btns"><button data-backup>${ic('download',18)}Download backup</button><button data-restore>${ic('upload',18)}Restore backup</button>
      <input type="file" id="restore" accept="application/json,.json" hidden>
      ${installEv?'<button data-install>Install app</button>':''}</div></div>`;
  }
};
const SUB = {Work:'Review, revisions and tasks', Clients:'', Money:'', Grow:'Small steps, every day', Routine:'The day that repeats'};

const ring = (a,b) => `<div class="ring" role="img" aria-label="${a} of ${b} tasks done"><svg viewBox="0 0 36 36"><circle class="rt" cx="18" cy="18" r="15.9" pathLength="100"/>${a?`<circle class="rf" cx="18" cy="18" r="15.9" pathLength="100" stroke-dasharray="${Math.round(a/b*100)} 100"/>`:''}</svg><b>${a}/${b}</b></div>`;
function header(){
  if(tab==='Today'){
    const d = new Date(day+'T12:00'), l = dayTasks(), a = l.filter(t=>t.done).length;
    return `<header class="top"><div><p class="eyebrow">${day===today()?hello():rel(day)}</p>
      <h1>${d.toLocaleDateString(undefined,{weekday:'long'})} <span>${d.toLocaleDateString(undefined,{day:'numeric',month:'long'})}</span></h1></div>${l.length?ring(a,l.length):''}</header>`;
  }
  const sub = tab==='Clients' ? of('client').length+' in total' : SUB[tab];
  const step = tab==='Money' ? `<div class="stepper"><button class="icon" data-month="-1" aria-label="Previous month">${ic('left')}</button><span>${monthName(month)}</span><button class="icon" data-month="1" aria-label="Next month">${ic('right')}</button></div>` : '';
  return `<header class="top"><div>${sub?`<p class="eyebrow">${sub}</p>`:''}<h1>${tab}</h1></div>${step}</header>`;
}
const navBar = () => `<nav aria-label="Main"><div class="brand"><img src="icon.svg" alt="" width="36" height="36"><b>My Day</b></div><div class="tabs">${Object.keys(VIEWS).map(t=>`<button data-tab="${t}" class="${t===tab?'on':''}" ${t===tab?'aria-current="page"':''}>${ic(t.toLowerCase(),22)}<span>${t}</span></button>`).join('')}</div></nav>`;

// Bars and the timeline get their sizes from data attributes (keeps the strict style policy happy).
function paint(){
  app.querySelectorAll('[data-l]').forEach(e => e.style.left = e.dataset.l + '%');
  app.querySelectorAll('[data-w]').forEach(e => e.style.width = e.dataset.w + '%');
}
const focusKey = el => { const k = Object.keys(el.dataset||{})[0];
  return k ? `[data-${k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())}="${CSS.escape(el.dataset[k])}"]` : el.id ? '#'+CSS.escape(el.id) : '' };

function render(){
  if(dlg.open) return;
  const ae = document.activeElement, q = app.querySelector('#quick input'), draft = q?.value, inQuick = ae===q;
  const fk = !inQuick && ae && app.contains(ae) ? focusKey(ae) : '';
  try {
    app.innerHTML = `${configured && authReady && !session && st.s!=='nolib' && tab!=='Routine'?`<p class="banner signin">${ic('alert',16)}<span>Not signed in. Your plans are only on this device.</span> <button class="linkbtn inl" data-signin>Sign in to sync</button></p>`:''}${st.s==='err'?`<p class="banner">${ic('alert',16)}Could not sync. Your changes are saved on this device. <button class="linkbtn inl" data-sync>Try again</button></p>`:''}${header()}${VIEWS[tab]()}${navBar()}`;
  } catch(e) {
    console.error(e);
    return fatal('Something went wrong', e.message, 'data-reload', 'Reload');
  }
  paint();
  const nq = app.querySelector('#quick input');
  if(nq && draft) nq.value = draft;
  if(nq && inQuick) nq.focus();
  else if(fk) app.querySelector(fk)?.focus({preventScroll:true});
}
function fatal(title, msg, attr, label){
  app.innerHTML = `<div class="login card"><img class="logo" src="icon.svg" alt="" width="56" height="56"><h1>${esc(title)}</h1><p class="sub">${esc(msg)}</p><button class="main wide" ${attr}>${label}</button></div>`;
}

/* ---------- add / edit form ---------- */
function form(fields, o, onSave, onDelete, title){
  dlg.innerHTML = `<form method="dialog" aria-labelledby="dlgt"><h3 id="dlgt">${esc(title)}</h3><div class="fields">${fields.map(f=>{
    const v = o[f.n] ?? '';
    const sel = opts => `<select name="${f.n}">${opts.map(([val,l])=>`<option value="${esc(val)}" ${val===v?'selected':''}>${esc(l)}</option>`).join('')}</select>`;
    const el = f.type==='select' ? sel(f.opts.map(x=>[x,x]))
      : f.type==='client' ? sel([['','No client'],...of('client').map(c=>[c.id,c.title])])
      : f.type==='textarea' ? `<textarea name="${f.n}">${esc(v)}</textarea>`
      : `<input name="${f.n}" type="${f.type}" step="any" autocomplete="off" value="${esc(v)}" ${f.n==='title'||f.type==='time'||f.req?'required':''}>`;
    return `<label class="${['date','time','number','select'].includes(f.type)?'half':''}"><span>${f.label}</span>${el}</label>`}).join('')}</div>
    <div class="actions"><button class="main" value="ok">Save</button><button value="x" formnovalidate>Cancel</button>${onDelete?'<button class="danger" value="del" formnovalidate>Delete</button>':''}</div></form>`;
  dlg.returnValue='';
  dlg.onclose = () => {
    if(dlg.returnValue==='ok') onSave({...o, ...Object.fromEntries(new FormData(dlg.querySelector('form')))});
    else if(dlg.returnValue==='del' && confirm(`Delete "${o.title}"?`)) onDelete();
    else render();
  };
  dlg.showModal();
}
dlg.addEventListener('click', e => { if(e.target===dlg) dlg.close() });

function setStatus(o, status){
  const upd = [{...o, status, doneOn: status===DONE[o.kind]?.[0] ? today() : null}];
  if(o.kind==='bill' && status==='Paid' && o.repeat==='Monthly' && o.date && !get(o.id+'-n')){
    const [y,m,d] = o.date.split('-').map(Number), want = o.dom || d;
    const last = new Date(y, m+1, 0).getDate();
    upd.push({...o, id:o.id+'-n', status:'Unpaid', doneOn:null, dom:want, date:iso(new Date(y, m, Math.min(want,last)))});
  }
  saveMany(upd);
}

async function restore(input){
  const f = input.files[0]; input.value = ''; if(!f) return;
  try {
    if(f.size > 8e6) throw Error('That file is too large to be a My Day backup.');
    const a = JSON.parse(await f.text());
    const ok = o => o && typeof o==='object' && typeof o.id==='string' && /^[\w.:-]{1,100}$/.test(o.id)
      && typeof o.kind==='string' && (o.kind==='day' ? Array.isArray(o.blocks) : Object.hasOwn(KINDS,o.kind));
    if(!Array.isArray(a) || !a.length || !a.every(ok)) throw Error('This file is not a My Day backup.');
    if(!confirm(`Restore ${a.length} items from ${f.name}?\nItems with the same id are overwritten. Nothing is deleted.`)) return;
    if(await saveMany(a)) toast(`Restored ${a.length} items.`);
  } catch(e) { toast(e.message, true) }
}

/* ---------- events ---------- */
app.addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset; if(!d) return;
  if(d.tab){tab=d.tab; scrollTo(0,0); render()}
  if(d.day){day=addDays(day,+d.day); render()}
  if('today' in d){day=today(); render()}
  if(d.month){month=addMonths(month,+d.month); render()}
  if('another' in d){skip++; render()}
  if('idea' in d){ save({id:'idea-'+today()+'-'+skip, kind:'task', title:idea(), priority:'Low', date:today()}); toast('Added to today\'s tasks.') }
  if('starter' in d) saveMany(DEFAULTS);
  if(d.finish) save({...get(d.finish),done:true,doneOn:today()});
  if(d.up) move(d.up,-1);
  if(d.down) move(d.down,1);
  if(d.later){const t=get(d.later); save({...t, date:addDays(t.date>today()?t.date:today(),1), moved:(t.moved||0)+1, order:null})}
  if('pull' in d) saveMany(of('task').filter(t=>!t.done && t.date<today()).map(t=>({...t,date:today(),moved:(t.moved||0)+1})));
  if('shift' in d) shift();
  if(d.add){
    const k = KINDS[d.add], o = {id:uid(), kind:d.add};
    if(k.f.some(f=>f.n==='date')) o.date = tab==='Money' ? (month===today().slice(0,7) ? today() : month+'-01') : day;
    form(k.f, o, save, null, 'New '+ONE[d.add]);
  }
  if(d.edit){const o=get(d.edit); form(KINDS[o.kind].f, o, save, ()=>remove(o.id), 'Edit '+ONE[o.kind])}
  if(d.block){
    const b = blocks(), old = b.find(x=>x.id===d.block);
    form(KINDS.routine.f, old || {id:uid(),done:false}, n=>saveDay([...b.filter(x=>x.id!==n.id), n]),
      old && (()=>saveDay(b.filter(x=>x.id!==old.id))), old ? 'Edit timetable block' : 'New timetable block');
  }
  if('backup' in d){
    const url = URL.createObjectURL(new Blob([JSON.stringify(items.map(({_u,_seed,...o})=>o),null,2)],{type:'application/json'})), a = document.createElement('a');
    a.href = url; a.download = `myday-${today()}.json`; a.click(); setTimeout(()=>URL.revokeObjectURL(url), 1000);
  }
  if('restore' in d) document.getElementById('restore').click();
  if('signin' in d){ tab='Routine'; scrollTo(0,0); render(); app.querySelector('#sync input[name=email]')?.focus() }
  if('sync' in d) sync();
  if('syncOut' in d && sb) sb.auth.signOut();
  if('install' in d && installEv){ installEv.prompt(); installEv = null; render() }
  if('reload' in d) location.reload();
});
app.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if(t.id==='day'){day = t.value || today(); render()}
  if(t.id==='restore') restore(t);
  if(d.tick) saveDay(blocks().map(x=>x.id===d.tick?{...x,done:t.checked}:x));
  if(d.habit){const h=get(d.habit); save({...h, days: t.checked ? [...new Set([...(h.days||[]),day])] : (h.days||[]).filter(x=>x!==day)})}
  if(d.status) setStatus(get(d.status), t.value);
  if(d.check){const o=get(d.check); o.kind==='task' ? save({...o,done:t.checked,doneOn:t.checked?today():null}) : setStatus(o, DONE[o.kind][t.checked?0:1])}
});
app.addEventListener('toggle', e => { const k = e.target.dataset?.fold; if(k) e.target.open ? openFolds.add(k) : openFolds.delete(k) }, true);
app.addEventListener('submit', e => {
  if(e.target.id==='sync'){ e.preventDefault(); return signIn(e.target) }
  if(e.target.id!=='quick') return;
  e.preventDefault();
  const title = String(new FormData(e.target).get('title')).trim(); if(!title) return;
  const priority = e.submitter?.value || 'Normal';
  e.target.reset();
  save({id:uid(), kind:'task', title, priority, date:day});
});

/* ---------- start ---------- */
loadState();
try {   // first run only: start with the default habits. Deleting them later never brings them back.
  if(!localStorage.getItem('myday:seeded')){ localStorage.setItem('myday:seeded','1'); if(!items.length){ items = DEFAULTS.map(asSeed); write() } }
} catch {}
render();
initSync();
navigator.storage?.persist?.();   // ask the browser not to clear this data when space runs low

addEventListener('storage', e => { if((e.key===KEY || e.key===META) && !dlg.open){ loadState(); render() } });   // another tab changed it
setInterval(()=>{ if(tab==='Today' && !dlg.open && !document.activeElement?.matches('input,select')) render() }, 60000);
setInterval(sync, 5*60000);
document.addEventListener('visibilitychange', () => { if(!document.hidden) sync() });
addEventListener('online', sync);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEv = e; if(tab==='Routine') render() });
if('serviceWorker' in navigator && (location.protocol==='https:' || location.hostname==='localhost'))
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(()=>{}));
