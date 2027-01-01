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
  out:'<path d="M9 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3M16 8l4 4-4 4M20 12H9"/>',
  bell:'<path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15L6 17Z"/><path d="M10 21h4"/>',
  reports:'<path d="M5 20V11M12 20V4M19 20v-6"/>', x:'<path d="M6 6l12 12M18 6 6 18"/>', lock:'<rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/>'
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
const F = (n,label,type='text',opts,req,x) => ({n,label,type,opts,req,...x});
const cur = F('currency','Currency','select',['PKR','USD','CAD','AED','SAR','GBP','EUR']);
const CATS = ['Food','Transport','Bills','Rent','Health','Education','Family','Shopping','Work','Charity','Other'];
const client = F('client','Client','client');
const clientHalf = F('client','Client','client',0,0,{half:true});

/* ---------- paid work: budget, upfront and the live PKR/USD rate ---------- */
const C2 = ['PKR','USD'], other = c => c==='USD' ? 'PKR' : 'USD';
const PAYS = [['','No payment (personal task)'],['unpaid','Not paid yet'],['upfront','Upfront received'],['paid','Paid in full'],['stages','Paid in stages (milestones)'],['retainer','Covered by a monthly retainer']];
const paidWork = v => !!v.pay && v.pay!=='retainer';   // a retainer client pays monthly, not per task: no budget to ask for
const payFields = [
  F('pay','Is this paid work?','select',PAYS,0,{wide:true}),
  F('budget','Total budget','number',0,0,{when:v=>paidWork(v) && v.pay!=='stages',must:true,min:0}),
  F('bcur','Currency','select',C2,0,{when:paidWork}),
  {n:'plan',type:'plan',when:v=>v.pay==='stages'},
  F('expect','Client promised to pay on (optional)','date',0,0,{when:v=>paidWork(v) && v.pay!=='paid'}),
  F('upfront','Upfront received','number',0,0,{when:v=>v.pay==='upfront',must:true,min:0}),
  F('ucur','Received in','select',C2,0,{when:v=>v.pay==='upfront'}),
  F('rate','Rate: 1 USD = how many PKR?','number',0,0,{when:v=>v.pay==='upfront' && (v.ucur||'PKR')!==(v.bcur||'PKR'),must:true,min:0}),
  {n:'_sum',type:'sum',when:paidWork}
];
const KINDS = {
  routine: {title:'Daily routine', f:[F('title','Activity'),F('start','Start','time'),F('end','End','time')]},
  task:    {title:'Tasks', f:[F('title','Task'),F('date','Date','date',0,1),F('time','Time (optional)','time',0,0,{opt:true}),F('priority','Priority','select',['Normal','Urgent','Low']),clientHalf,...payFields]},
  client:  {title:'Clients', f:[F('title','Name'),F('type','New or old','select',['New','Old']),F('status','Status','select',['Lead','Active','On hold','Finished']),
    F('retainer','Monthly retainer (leave empty if none)','number',0,0,{opt:true,min:0,wide:true}),
    F('rcur','Retainer currency','select',['PKR','USD','CAD','AED','SAR','GBP','EUR'],0,{when:v=>+v.retainer>0}),
    F('rday','Paid on day of month','number',0,0,{opt:true,min:1,when:v=>+v.retainer>0}),
    F('contact','Contact'),F('note','Notes','textarea')]},
  revision:{title:'Revisions', f:[F('title','What to revise'),client,F('date','Due','date'),F('status','Status','select',['Pending','In progress','Sent'])]},
  payment: {title:'Client payments', f:[F('title','For'),client,F('amount','Amount','number'),cur,F('date','Due','date'),F('status','Status','select',['Pending','Received'])]},
  bill:    {title:'Payments to make', f:[F('title','Pay to / for'),F('amount','Amount','number'),cur,F('date','Due','date'),F('repeat','Repeat','select',['Once','Monthly']),F('status','Status','select',['Unpaid','Paid'])]},
  expense: {title:'Expenses', f:[F('title','Spent on'),F('amount','Amount','number'),cur,F('date','Date','date'),F('cat','What was it for?','select',[['','Choose one'],...CATS],1,{wide:true}),F('type','Type','select',['Household','Personal'])]},
  habit:   {title:'Habits', f:[F('title','Habit'),F('group','Type','select',['Worship','Habit','Self care','Learning']),F('time','Remind at (optional)','time',0,0,{opt:true})]},
  learn:   {title:'Self learning', f:[F('title','Skill or topic'),F('step','Next small step'),F('status','Status','select',['To learn','Learning','Done'])]},
  goal:    {title:'Savings goals', f:[F('title','Goal'),F('target','Target','number'),F('saved','Already saved','number',0,0,{opt:true}),cur,
    F('freq','Save regularly','select',[['','No plan, I update the figure myself'],['Weekly','Every week'],['Monthly','Every month']],0,{wide:true}),
    F('each','Amount each time','number',0,0,{when:v=>!!v.freq,must:true,min:0}),
    F('begin','Starting','date',0,0,{when:v=>!!v.freq,must:true})]}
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
      if(i===undefined){ if(n.kind==='habit' && !n.since) n.since = today(); at.set(o.id, next.length); next.push(n) } else next[i] = n;   // habits remember when they began, for reports
      dirty.add(o.id);
    }
    items = next;
  });
  render(); if(ok) syncSoon();
  if(ok && list.some(o => o.kind==='client')) ensureRetainers();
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
const softRender = () => { if(!document.activeElement?.matches?.('#sync input, #notif input')) render() };   // never wipe a half-typed sign-in form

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
    ensureRetainers();   // a retainer set up on another device may need this month's payment here
    scheduleRemote().catch(() => {});
  } catch(e) {
    write(); setSt('err', errMsg(e));
  } finally {
    syncing = false;
    if(changed) softRender();
    if(again){ again = false; syncSoon() }
  }
}
async function onSignedIn(){
  if(notifOK()) pushSub().then(s => { pushState = s; softRender() });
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

/* ---------- live exchange rate (PKR per 1 USD) ---------- */
const RATE_KEY = 'myday:rate';
const RATE_SRC = [
  ['https://open.er-api.com/v6/latest/USD', j => j?.rates?.PKR, 'ExchangeRate-API'],
  ['https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json', j => j?.usd?.pkr, 'fawazahmed0/currency-api']
];
let rate = readJSON(RATE_KEY, null);                     // {v, at, src}: the last rate we managed to fetch
const liveRate = () => rate?.v > 1 ? rate.v : 0;
async function ensureRate(force){
  if(!force && rate && Date.now() - rate.at < 6*36e5) return rate;
  for(const [url, pick, src] of RATE_SRC){
    try {
      const r = await fetch(url, {cache:'no-store', signal:AbortSignal.timeout(7000)});
      const v = r.ok && +pick(await r.json());
      if(v > 1 && v < 1e5){ rate = {v, at:Date.now(), src}; try { localStorage.setItem(RATE_KEY, JSON.stringify(rate)) } catch {} return rate }
    } catch {}
  }
  return rate;   // offline or both sources down: keep the last known rate
}
const toCur = (v, from, to, r) => from===to ? v : !r ? null : from==='USD' ? v*r : v/r;
// Every total is added up in PKR: dollars are converted at the rate saved on the job, or else the live rate.
// A currency with no known rate (CAD, AED ...) is left as it is rather than guessed.
const toPKR = x => { const c = x.currency || 'PKR'; if(c==='PKR') return x.currency ? x : {...x, currency:'PKR'};
  const r = +x.rate || liveRate(); return c==='USD' && r ? {...x, currency:'PKR', amount:round2((+x.amount||0)*r)} : x };
const allPKR = list => list.map(toPKR);
const rateNote = () => liveRate() ? `<p class="note">Totals are in PKR. Dollar amounts are converted at 1 USD = PKR ${round2(liveRate()).toLocaleString()} (the live rate, or the rate saved on the job).</p>` : '';
const money = (v, c) => nb(`${c} ${(+v||0).toLocaleString(undefined,{maximumFractionDigits: c==='USD' ? 2 : 0})}`);
const round2 = n => Math.round(n*100)/100;

// What a paid job is worth, how much of it has arrived, and what is still due on completion.
function payInfo(t){
  if(!t.pay || t.pay==='retainer') return null;
  const b = t.bcur || 'PKR', r = +t.rate || liveRate();
  let budget = +t.budget || 0, got = 0, st = [];
  if(t.pay==='paid') got = budget;
  else if(t.pay==='upfront'){ const uc = t.ucur || 'PKR'; got = toCur(+t.upfront || 0, uc, b, r) }
  else if(t.pay==='stages'){   // the budget of a job paid in stages IS its stages added up, so it can never disagree with them
    st = stagesOf(t); budget = round2(st.reduce((a,x) => a + x.amt, 0)); got = round2(st.filter(x => x.got).reduce((a,x) => a + x.amt, 0)) }
  const left = got===null ? null : round2(Math.max(0, budget - got));
  return {pay:t.pay, b, budget, got, left, rate:r, stages:st, eq: left===null || !r ? null : toCur(left, b, other(b), r)};
}
// Paid in stages (milestones): a few instalments, for example upfront, midway, on delivery and on full acceptance.
// The budget is the sum of the stage amounts. (Jobs saved by an older version may have a stage with no amount: that one
// still takes the rest of its old budget until the job is opened and saved, which writes the amount down.)
const STAGES = ['Upfront','Midway','On delivery','On full acceptance'];
function stagesOf(t){
  const raw = Array.isArray(t.plan) ? t.plan : [], blank = x => x.amount==='' || x.amount==null;
  const fixed = raw.reduce((a,x) => a + (blank(x) ? 0 : +x.amount || 0), 0), blanks = raw.filter(blank).length;
  const share = blanks ? Math.max(0, (+t.budget || 0) - fixed) / blanks : 0;
  return raw.map(x => ({...x, amt: round2(blank(x) ? share : +x.amount || 0)}));
}
// Fully paid: either marked so, or every stage has arrived and nothing of the budget is left.
function settled(t){
  if(t.pay==='paid') return true;
  if(t.pay!=='stages') return false;
  const p = payInfo(t); return !!p && p.budget > 0 && p.stages.length > 0 && p.left === 0;
}
// The money that actually arrived in a stage job, one entry per received stage (for Reports and the Money tab).
// What is still to come, grouped by when it is due: "On delivery", "On full acceptance", ... and "On completion" for jobs that
// are not paid in stages. One entry per stage name, each with the jobs behind it, so every figure can be traced to a job.
function dueByStage(list){
  const groups = new Map(), add = (label, t, amount, cur) => {
    if(!(amount > 0)) return;
    const key = label.toLowerCase(), g = groups.get(key) || groups.set(key, {label, rank:Math.max(STAGES.findIndex(x => x.toLowerCase()===key), -1), items:[]}).get(key);
    g.items.push({title:t.title, currency:cur, amount});
  };
  for(const t of list){
    if(!t.pay || t.pay==='retainer' || settled(t)) continue;
    const p = payInfo(t); if(!p) continue;
    if(p.pay==='stages') p.stages.filter(x => !x.got).forEach(x => add((x.label || 'Other stage').trim() || 'Other stage', t, x.amt, p.b));
    else add('On completion', t, p.left ?? p.budget, p.b);
  }
  return [...groups.values()].sort((a,b) => (a.rank<0 ? 99 : a.rank) - (b.rank<0 ? 99 : b.rank) || a.label.localeCompare(b.label));
}
// An upfront is money that arrived before the job was paid off: it counts on the day it came in (upfrontOn), in the budget's currency.
// Once the job is paid in full, only the rest counts on the paid day. (Jobs paid in full before the day was recorded keep counting whole.)
function upfrontPart(t){
  if(t.pay!=='upfront' && !(t.pay==='paid' && t.upfrontOn)) return null;
  const up = +t.upfront || 0; if(!(up > 0)) return null;
  const b = t.bcur || 'PKR', v = toCur(up, t.ucur || 'PKR', b, +t.rate || liveRate()); if(v===null) return null;
  return {currency:b, amount: round2(t.pay==='paid' ? Math.min(v, +t.budget || 0) : v), d: t.upfrontOn || t.date || ''};
}
// Every amount that actually arrived from paid jobs, with the day it came in: upfronts, received stages and jobs paid in full.
// Reports, the Money tab and the charts all add this up, so they can never disagree.
function jobIn(list){
  const out = [], add = (d, currency, amount, rate) => { if(d && amount > 0) out.push({d, currency, amount, rate: +rate || 0}) };
  for(const t of list){
    const when = t.paidOn || t.doneOn || t.date || '';   // jobs saved by an older version may have no paid day
    if(t.pay==='stages') stagesOf(t).filter(x => x.got).forEach(x => add(x.on || when, t.bcur || 'PKR', x.amt, t.rate));
    else if(t.pay==='paid' || t.pay==='upfront'){
      const u = upfrontPart(t), p = payInfo(t);
      if(u) add(u.d, u.currency, u.amount, t.rate);
      if(t.pay==='paid') add(when, p.b, round2(p.budget - (u ? u.amount : 0)), t.rate);
    }
  }
  return out;
}
function waitingLine(t){   // "Waiting: On delivery PKR 20,000 · On full acceptance PKR 30,000"
  if(t.pay!=='stages') return '';
  const p = payInfo(t), w = p ? p.stages.filter(x => !x.got && x.amt > 0) : [];
  return w.length ? 'Waiting: ' + w.map(x => nb(`${x.label || 'Stage'} ${money(x.amt, p.b)}`)).join(' · ') : '';   // wraps between stages, never inside one
}
function payChip(t){
  if(t.pay==='retainer') return chip('Retainer');
  const p = payInfo(t); if(!p) return '';
  const amt = p.budget ? ' · '+money(p.budget, p.b) : '';
  if(settled(t)) return chip(ic('check',12)+'Paid'+amt, 'good');
  const tone = t.done ? 'bad' : 'hi';   // work is finished but the money is not in
  if(p.pay==='unpaid') return chip(ic('alert',12)+'Not paid'+amt, tone);
  if(p.pay==='stages'){ const n = p.stages.length, k = p.stages.filter(x => x.got).length;
    return chip(n ? `${k} of ${n} stages in` + (p.budget ? ' · '+money(p.left, p.b)+' due' : '') : 'No stages yet', tone) }
  return chip('Upfront in'+(p.left!==null && p.budget ? ' · '+money(p.left, p.b)+' due' : ''), tone);
}
// Retainer clients pay a fixed amount each month, not per project. Each month gets one "Monthly retainer" payment
// (a normal client payment, so reminders, Money and Reports all just work). The id is fixed per client and month,
// so two devices creating it at once end up with one copy. A copy you delete is never brought back.
const retainerClients = () => of('client').filter(c => +c.retainer > 0 && c.status!=='Finished');
function ensureRetainers(){
  const m = today().slice(0,7), out = [];
  for(const c of retainerClients()){
    const amount = +c.retainer, currency = c.rcur || 'PKR', mine = of('payment').filter(x => x.auto && x.id.startsWith(`ret-${c.id}-`)).map(x => x.id.slice(-7)).sort();
    // from the first retainer month we know of (at most 24 months back) up to this month, so a month you never opened the app is filled in
    let first = mine[0] || m; if(first < addMonths(m, -24)) first = addMonths(m, -24);
    for(let k = first; k <= m; k = addMonths(k, 1)){
      const [y, mo] = k.split('-').map(Number), last = new Date(y, mo, 0).getDate(), id = `ret-${c.id}-${k}`, ex = get(id);
      const date = `${k}-${String(Math.min(Math.max(Math.round(+c.rday) || 1, 1), last)).padStart(2,'0')}`;
      if(ex){ if(k===m && ex.auto && ex.status==='Pending' && (+ex.amount!==amount || ex.currency!==currency || ex.date!==date || ex.client!==c.id)) out.push({...ex, amount, currency, date}); continue }
      if(tomb.some(t => t.id===id)) continue;
      out.push({id, kind:'payment', auto:true, title:'Monthly retainer · '+monthName(k), client:c.id, amount, currency, date, status:'Pending'});
    }
  }
  if(out.length) saveMany(out);
}
const normPay = o => o.kind!=='task' ? o : {...o, paidOn: settled(o) ? (o.paidOn || (o.pay==='stages' ? stagesOf(o).map(x => x.on || '').sort().pop() : '') || today()) : '',
  upfrontOn: o.pay==='upfront' && +o.upfront > 0 ? (o.upfrontOn || today()) : o.pay==='paid' ? (o.upfrontOn || '') : ''};   // the day the upfront came in
function paySummary(v){
  const p = payInfo(v); if(!p) return '';
  const row = (k, val, cls='') => `<div class="${cls}"><span>${k}</span><b>${val}</b></div>`;
  if(v.pay==='stages'){
    if(!p.stages.length) return '<p class="hint">Add the stages this job is paid in. For example only “On full acceptance” if nothing is paid before that. The total budget is all the stages added up.</p>';
    let h = p.stages.map(x => row(esc(x.label || 'Stage') + (x.got ? ' · received' + (x.on ? ' ' + esc(fmtDate(x.on)) : '') : ' · waiting'), money(x.amt, p.b))).join('');
    h += row('Total budget (all stages)', money(p.budget, p.b), 'tot') + row('Received so far', money(p.got, p.b));
    return h + row('Total still due', money(p.left, p.b) + (p.eq!==null ? ` ≈ ${money(p.eq, other(p.b))}` : ''), 'due');
  }
  if(!p.budget) return '<p class="hint">Enter the total budget to see what is due on completion.</p>';
  const uc = v.ucur || 'PKR';
  let h = row('Total budget', money(p.budget, p.b));
  if(v.pay==='upfront') h += row('Upfront received', money(+v.upfront||0, uc) + (uc!==p.b && p.got!==null ? ` ≈ ${money(p.got, p.b)}` : ''));
  h += v.pay==='paid' ? row('Due on completion', 'Nothing, paid in full', 'due')
    : row('Due on completion', p.left===null ? 'Enter the rate above' : money(p.left, p.b) + (p.eq!==null ? ` ≈ ${money(p.eq, other(p.b))}` : ''), 'due');
  const live = liveRate(), r = +v.rate;
  if(v.pay==='upfront' && uc!==p.b){
    h += `<p class="hint">${live ? `Live rate: 1 USD = ${live.toFixed(2)} PKR (${esc(rate.src)}, checked ${new Date(rate.at).toLocaleTimeString(undefined,{hour:'numeric',minute:'2-digit'})}).`
      : 'No live rate available (offline?). Type the rate you got.'}${live && r && Math.abs(r-live) > .005 ? ` <button type="button" class="linkbtn inl" data-userate>Use the live rate</button>` : ''} Change it to the rate you actually received.</p>`;
  }
  return h;
}

/* ---------- charts: one tooltip for every chart, shown on hover, tap and keyboard focus ---------- */
// A chart mark carries data-tip='{"t":"Title","r":[["Label","Value","s1"]]}' (s1/s2 draw the series key). Text only, never HTML.
const tip = (t, r=[]) => `tabindex="0" data-tip="${esc(JSON.stringify({t, r}))}"`;
const compact = n => { const a = Math.abs(n); return a >= 1e6 ? +(n/1e6).toFixed(1)+'M' : a >= 1e4 ? Math.round(n/1e3)+'K' : Math.round(n).toLocaleString() };
const tipEl = document.createElement('div'); tipEl.id = 'tip'; tipEl.setAttribute('role','tooltip'); tipEl.hidden = true; document.body.appendChild(tipEl);
function hideTip(){ tipEl.hidden = true }
function showTip(el, x, y){
  let d; try { d = JSON.parse(el.dataset.tip) } catch { return }
  tipEl.textContent = '';
  const h = document.createElement('div'); h.className = 'tt'; h.textContent = d.t; tipEl.append(h);
  (d.r||[]).forEach(([k, v, c]) => {
    const r = document.createElement('div'); r.className = 'tr';
    if(c){ const i = document.createElement('i'); i.className = 'k '+c; r.append(i) }
    const a = document.createElement('span'), b = document.createElement('b'); a.textContent = k; b.textContent = v; r.append(a, b); tipEl.append(r);
  });
  tipEl.hidden = false;
  const w = tipEl.offsetWidth, hh = tipEl.offsetHeight;
  tipEl.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w/2)) + 'px';
  tipEl.style.top = (y - hh - 14 < 8 ? y + 18 : y - hh - 14) + 'px';
}
const tipAt = e => e.target.closest?.('[data-tip]');
app.addEventListener('pointermove', e => { const el = tipAt(e); el ? showTip(el, e.clientX, e.clientY) : hideTip() });
app.addEventListener('pointerdown', e => { const el = tipAt(e); el ? showTip(el, e.clientX, e.clientY) : hideTip() });   // a tap on a phone
app.addEventListener('pointerleave', hideTip);
app.addEventListener('focusin', e => { const el = tipAt(e); if(el){ const r = el.getBoundingClientRect(); showTip(el, r.left + r.width/2, r.top) } });
app.addEventListener('focusout', hideTip);
addEventListener('scroll', hideTip, {passive:true});
addEventListener('keydown', e => { if(e.key==='Escape') hideTip() });

// Every money movement with its date and currency: positive came in, negative went out. Reports and the Money tab chart this.
function moneyEvents(){
  const T = of('task'), ev = [];
  of('payment').filter(x => x.status==='Received').forEach(x => ev.push({d:x.doneOn||x.date||'', c:x.currency||'PKR', a:+x.amount||0}));
  jobIn(T).forEach(x => ev.push({d:x.d, c:x.currency, a:x.amount, rate:x.rate}));
  of('bill').filter(x => x.status==='Paid').forEach(x => ev.push({d:x.doneOn||x.date||'', c:x.currency||'PKR', a:-(+x.amount||0)}));
  of('expense').forEach(x => ev.push({d:x.date||'', c:x.currency||'PKR', a:-(+x.amount||0)}));
  return ev.filter(e => e.d && e.a).map(e => { const p = toPKR({currency:e.c, amount:e.a, rate:e.rate}); return {d:e.d, c:p.currency, a:p.amount} });
}
// Money in and out per day or month, all in PKR.
function flowChart(bk, from, to, title){
  const all = moneyEvents().filter(e => e.d >= from && e.d <= to), ev = all.filter(e => e.c==='PKR'), skipped = all.length - ev.length;
  if(!ev.length) return `<div class="card chart"><h3>${esc(title)}</h3><p class="hint">${all.length ? 'Waiting for the PKR rate to load. Connect to the internet once.' : 'No money moved in this period.'}</p></div>`;
  const c = 'PKR';
  const rows = bk.map(b => { const e = ev.filter(x => x.c===c && b.test(x.d)); return {b, i:round2(e.filter(x => x.a>0).reduce((a,x) => a+x.a, 0)), o:round2(-e.filter(x => x.a<0).reduce((a,x) => a+x.a, 0))} });
  const max = Math.max(1, ...rows.flatMap(r => [r.i, r.o])), many = bk.length > 12, sum = k => rows.reduce((a,r) => a + r[k], 0);
  const f = v => money(v, c);
  return `<div class="card chart"><h3>${esc(title)}</h3>
    <div class="legend"><span><i class="k s1"></i>Money in ${f(sum('i'))}</span><span><i class="k s2"></i>Money out ${f(sum('o'))}</span></div>
    <div class="bars flow ${many?'dense':''}" role="img" aria-label="${esc(`Money in and out in ${c}: ` + rows.filter(r => r.i||r.o).map(r => `${r.b.name} in ${r.i}, out ${r.o}`).join('; '))}">${rows.map(r =>
      `<div class="bcol" ${tip(r.b.name, [['Money in', f(r.i), 's1'], ['Money out', f(r.o), 's2'], ['Net', (r.i>=r.o?'':'−') + f(Math.abs(r.i-r.o))]])}><div class="pair"><i class="s1" data-h="${(r.i/max*100).toFixed(1)}"></i><i class="s2" data-h="${(r.o/max*100).toFixed(1)}"></i></div><span>${r.b.label}</span></div>`).join('')}</div>
    <p class="axis">All in PKR, dollars at the live rate. Tallest bar ${f(max)}. Hover or tap a bar for the exact figures.${skipped ? ` ${skipped} amount${skipped===1?'':'s'} in other currencies ${skipped===1?'is':'are'} not shown.` : ''}</p>
    <details class="fold"><summary>Show as a table</summary><table class="tbl"><thead><tr><th>${rep.range==='year'||bk.length<=12?'Month':'Day'}</th><th>In</th><th>Out</th></tr></thead><tbody>${rows.filter(r => r.i||r.o).map(r => `<tr><td>${esc(r.b.name)}</td><td>${f(r.i)}</td><td>${f(r.o)}</td></tr>`).join('')}</tbody></table></details></div>`;
}
// Project deadlines: one stacked bar says how many are late / this week / later, then the projects are listed by urgency, soonest first.
function deadlineChart(){
  const t0 = today(), list = of('task').filter(t => t.pay && t.pay!=='retainer' && !t.done && t.date).map(t => ({t, n:daysBetween(t0, t.date)})).sort((a,b) => a.n-b.n);
  if(!list.length) return '';
  const tone = n => n<0 ? 'late' : n<=7 ? 'soon' : 'ok';
  const groups = [['late','Late'], ['soon','Next 7 days'], ['ok','Later']].map(([k, name]) => ({k, name, items:list.filter(x => tone(x.n)===k)})).filter(g => g.items.length);
  const when = n => n===0 ? 'Due today' : n===1 ? 'Due tomorrow' : n>1 ? `Due in ${n} days` : n===-1 ? '1 day late' : `${-n} days late`;
  const cd = n => n===0 ? ['Today',''] : [String(Math.abs(n)), (Math.abs(n)===1 ? 'day' : 'days') + (n<0 ? ' late' : ' left')];
  const mon = d => new Date(d+'T12:00').toLocaleDateString(undefined, {month:'short'});
  return `<div class="card chart dl"><h3>Project deadlines</h3>
    <div class="dlsum"><strong>${list.length}</strong><span>open ${list.length===1?'project':'projects'}</span></div>
    <div class="dlbar" role="img" aria-label="${esc(groups.map(g => `${g.items.length} ${g.name.toLowerCase()}`).join(', '))}">${groups.map(g => `<i class="${g.k}" data-w="${(g.items.length/list.length*100).toFixed(2)}"></i>`).join('')}</div>
    <div class="legend dlkey">${groups.map(g => `<span><i class="k ${g.k}"></i>${g.name} <b>${g.items.length}</b></span>`).join('')}</div>
    ${groups.map(g => `<div class="dlgrp"><h4 class="${g.k}">${g.name}</h4>${g.items.map(({t, n}) => { const pi = payInfo(t), [big, small] = cd(n), due = pi?.budget ? money(pi.left ?? pi.budget, pi.b) : '';
      return `<div class="dlr ${g.k}" ${tip(t.title, [['Deadline', fmtDate(t.date)], ['', when(n)], ...(due ? [['Still due', due]] : [])])}>
        <div class="dlc"><small>${esc(mon(t.date))}</small><b>${+t.date.slice(8,10)}</b></div>
        <div class="dlm"><span class="dln">${esc(t.title)}</span><span class="dld">${esc(new Date(t.date+'T12:00').toLocaleDateString(undefined, {weekday:'long'}))}${due ? ' · ' + due + ' due' : ''}</span></div>
        <div class="dlk"><b>${big}</b>${small ? `<small>${small}</small>` : ''}</div></div>`}).join('')}</div>`).join('')}</div>`;
}
// The last 28 days, a week per row: the darker the cell, the more of your habits you did that day.
function habitHeat(){
  const hs = of('habit'); if(!hs.length) return '';
  const t = today(), start = addDays(t, -((new Date(t+'T12:00').getDay()+6)%7) - 21);
  const cells = daysIn(start, addDays(start, 27)).map(d => {
    if(d > t) return '<i class="hc fut"></i>';
    const poss = hs.filter(h => !h.since || h.since <= d || (h.days||[]).includes(d)), n = poss.filter(h => (h.days||[]).includes(d)).length;
    const lv = !n ? 0 : Math.max(1, Math.ceil(n/poss.length*4));
    return `<i class="hc l${lv}" ${tip(fmtDate(d), [['Habits done', `${n} of ${poss.length}`]])}></i>`;
  }).join('');
  return `<div class="head"><h2>Last 4 weeks</h2></div><div class="card chart"><div class="hm" role="img" aria-label="Habits done each day over the last four weeks">${['M','T','W','T','F','S','S'].map(x => `<b>${x}</b>`).join('')}${cells}</div>
    <div class="legend end"><span>Less</span>${[0,1,2,3,4].map(l => `<i class="hc l${l} sw"></i>`).join('')}<span>More</span></div></div>`;
}

/* ---------- timetable ---------- */
function blocksOf(dd){
  const d = get('day-'+dd);
  return (d ? d.blocks : of('routine').map(r=>({id:r.id,title:r.title,start:r.start,end:r.end,done:false})))
    .slice().sort((a,b)=>(a.start||'').localeCompare(b.start||''));
}
const blocks = () => blocksOf(day);
const saveDay = b => save({id:'day-'+day, kind:'day', blocks:b});
const inBlock = (x, n) => { const s=mins(x.start), e=mins(x.end); return s!==e && (e>s ? n>=s&&n<e : n>=s||n<e) };
const nowMin = () => { const d=new Date(); return d.getHours()*60+d.getMinutes() };

function strip(b){
  const seg = (s,e,x) => `<i class="${x.done?'d':''}" data-l="${+(s/14.4).toFixed(2)}" data-w="${+((e-s)/14.4).toFixed(2)}" ${tip(x.title, [['Time', `${fmtTime(x.start)} to ${fmtTime(x.end)}`], ['Status', x.done ? 'Done' : 'Not done yet']])}></i>`;
  const n = nowMin();
  return `<div class="stripcard"><div class="strip" role="img" aria-label="Your day from 12 am to 12 am">${b.map(x=>{const s=mins(x.start),e=mins(x.end);
    return e>s ? seg(s,e,x) : e<s ? seg(s,1440,x)+seg(0,e,x) : ''}).join('')}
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
const sums = list => tally(allPKR(list)).map(([c,v])=>c+' '+v.toLocaleString()).join(', ');
function tally(list){ const t={}; list.forEach(x=>t[x.currency||'']=(t[x.currency||'']||0)+(+x.amount||0)); return Object.entries(t) }
const stat = (label, list, parts) => `<div class="stat" ${parts ? tip(label, parts.map(([k, l]) => [k, sums(l) || 'None'])) : ''}><span>${label}</span>${tally(allPKR(list)).map(([c,v])=>`<strong class="${v<0?'neg':''}">${esc(c)} ${v.toLocaleString()}</strong>`).join('') || '<strong>0</strong>'}</div>`;
const jobAmounts = (list, k) => list.map(t => { const p = payInfo(t); return {currency:p.b, amount: round2(p[k] ?? p.budget)} });
// Everything a client owes or has paid, in one list: paid jobs, monthly retainers and one-off payments, each tagged.
function clientMoney(m){
  const inM = x => (x.doneOn||x.date||'').startsWith(m), jobs = of('task').filter(t => t.pay && t.pay!=='retainer'), pays = of('payment');
  const tagOf = o => o.kind==='task' ? 'Job' : o.auto ? 'Retainer' : 'One-off';
  const open = [...jobs.filter(t => !settled(t)), ...pays.filter(x => x.status!=='Received')].sort((a,b) => (a.date||'9').localeCompare(b.date||'9'));
  const fin = [...jobs.filter(settled), ...pays.filter(x => x.status==='Received' && inM(x))].sort((a,b) => (b.paidOn||b.doneOn||b.date||'').localeCompare(a.paidOn||a.doneOn||a.date||''));
  const none = !open.length && !fin.length;
  return `<div class="head ${none?'slim':''}"><h2>Money from clients</h2><button class="pill" data-add-money>${ic('plus',16)}Add</button></div>
    ${none ? '' : `<div class="list">${open.map(o => row(o, tagOf(o))).join('') || '<div class="empty">Nothing is waiting to be paid.</div>'}</div>`}
    ${fin.length?`<details class="fold" data-fold="money-in" ${openFolds.has('money-in')?'open':''}><summary>Received (${fin.length})</summary><div class="list">${fin.map(o => row(o, tagOf(o))).join('')}</div></details>`:''}`;
}
function dueCard(due){   // what is still to come from jobs, by when it is due: a bar per stage, the jobs behind it on hover
  if(!due.length) return '';
  const top = {}; due.forEach(g => tally(g.items).forEach(([c,v]) => top[c] = Math.max(top[c]||0, v)));
  return `<div class="card duecard"><h3>Still to come, by stage</h3>${due.map(g => `<div class="dueg"><div class="dueh"><span>${esc(g.label)}</span><small>${g.items.length} job${g.items.length===1?'':'s'}</small></div>
    ${tally(g.items).map(([c,v]) => `<div class="hbar" ${tip(g.label, [...g.items.filter(i => i.currency===c).map(i => [i.title, money(i.amount, c)]), ['Total', money(v, c)]])}><span class="track"><i data-w="${(v/top[c]*100).toFixed(1)}"></i></span><b>${money(v, c)}</b></div>`).join('')}
    <small>${g.items.map(i => `${esc(i.title)} ${nb(esc(i.currency)+' '+i.amount.toLocaleString(undefined,{maximumFractionDigits:2}))}`).join(' · ')}</small></div>`).join('')}</div>`;
}
/* ---------- savings goals: a plan of weekly or monthly amounts you tick off like tasks ---------- */
const mondayOf = d => addDays(d, -((new Date(d+'T12:00').getDay()+6)%7));
const goalSaved = g => round2((+g.saved||0) + Object.values(g.paid||{}).reduce((a,v) => a + (+v||0), 0));
// The instalments still needed to reach the target, plus the ones already ticked. Each is keyed by its week (Monday) or month.
function goalPlan(g){
  if(!g.freq || !(+g.each > 0) || !g.begin || !(+g.target > 0)) return [];
  const weekly = g.freq==='Weekly', paid = g.paid||{}, last = Object.keys(paid).sort().pop() || '', out = [];
  let key = weekly ? mondayOf(g.begin) : g.begin.slice(0,7), left = Math.max(0, round2(+g.target - goalSaved(g)));
  for(let i=0; i<520; i++){
    const got = Object.hasOwn(paid, key);
    if(!got && left <= 0 && key > last) break;
    if(got) out.push({key, amt:+paid[key]||0, got:true});
    else if(left > 0){ const a = round2(Math.min(+g.each, left)); left = round2(left - a); out.push({key, amt:a, got:false}) }
    key = weekly ? addDays(key, 7) : addMonths(key, 1);
  }
  return out;
}
function goalRow(g){
  const saved = goalSaved(g), target = +g.target || 0, c = g.currency || 'PKR', pct = target ? Math.max(0, Math.min(100, saved/target*100)) : 0;
  const plan = goalPlan(g), weekly = g.freq==='Weekly', now = weekly ? mondayOf(today()) : today().slice(0,7);
  const name = k => weekly ? (k===now ? 'This week' : 'Week of ' + SHORT(k)) : (k===now ? 'This month' : monthName(k));
  const inst = p => `<label class="chk2 inst ${p.got?'got':''}"><input type="checkbox" data-gcheck="${g.id}|${p.key}" ${p.got?'checked':''}><span>${esc(name(p.key))}</span>
    ${!p.got && p.key < now ? chip('Missed','bad') : ''}<b>${esc(money(p.amt, c))}</b></label>`;
  const open = plan.filter(p => !p.got), show = new Set([...open.filter(p => p.key <= now), ...open.filter(p => p.key > now).slice(0,2), ...plan.filter(p => p.got && p.key >= now)].map(p => p.key));
  const shown = plan.filter(p => show.has(p.key)), end = open.length ? open[open.length-1].key : '';
  const reached = target > 0 && saved >= target;
  const text = [nb(`${c} ${num(saved)} of ${num(target)}`), plan.length && `${g.freq==='Weekly' ? 'Every week' : 'Every month'} ${nb(money(+g.each, c))}`, end && !reached && 'Done by ' + (weekly ? SHORT(end) : monthName(end))].filter(Boolean).map(esc).join(' · ');
  return `<div class="row goal"><div class="t"><span class="ttl">${esc(g.title)}</span><small class="meta">${reached ? chip(ic('check',12)+'Reached','good') : ''}<span>${text}</span></small>
    <div class="bar" role="img" aria-label="${Math.round(pct)}% saved"><i data-w="${pct.toFixed(1)}"></i></div>
    ${shown.length ? `<div class="insts">${shown.map(inst).join('')}</div>` : ''}
    ${plan.length > shown.length ? `<details class="fold" data-fold="goal-${g.id}" ${openFolds.has('goal-'+g.id)?'open':''}><summary>All ${plan.length} instalments</summary><div class="insts">${plan.map(inst).join('')}</div></details>` : ''}</div>
    <button class="icon" data-edit="${g.id}" aria-label="Edit ${esc(g.title)}">${ic('edit')}</button></div>`;
}
// Where the money went: one bar per reason, biggest first, per currency (they are never added together).
function spendCard(exp, title){
  if(!exp.length) return '';
  const by = {}; exp.forEach(x => { const c = x.currency||'PKR', k = x.cat || 'Not sorted yet'; ((by[c] ||= {})[k] ||= []).push(x) });
  return `<div class="card chart"><h3>${esc(title)}</h3>${Object.entries(by).map(([c, cats]) => {
    const rows = Object.entries(cats).map(([k, l]) => [k, l, round2(l.reduce((a,x) => a + (+x.amount||0), 0))]).sort((a,b) => b[2]-a[2]), tot = rows.reduce((a,r) => a + r[2], 0) || 1, top = rows[0][2] || 1;
    return `<div class="spg">${Object.keys(by).length > 1 ? `<h4>${esc(c)}</h4>` : ''}${rows.map(([k, l, v]) => `<div class="hbar" ${tip(k, [...l.slice().sort((a,b) => (+b.amount||0)-(+a.amount||0)).slice(0,6).map(x => [x.title, money(+x.amount||0, c)]), ['Total', money(v, c)], ['Share', Math.round(v/tot*100)+'%']])}>
      <span class="lbl">${esc(k)}</span><span class="track"><i data-w="${(v/top*100).toFixed(1)}"></i></span><b>${money(v, c)}</b></div>`).join('')}</div>`;
  }).join('')}</div>`;
}
// Money you are waiting for: finished jobs that are not fully paid, and client payments that have come due. Oldest first.
function waitingList(){
  const t0 = today();
  const jobs = of('task').filter(t => t.done && t.pay && t.pay!=='retainer' && !settled(t)).map(t => { const p = payInfo(t);
    return {o:t, title:t.title, who:get(t.client)?.title || '', cur:p.b, amt:p.left ?? p.budget, since:t.doneOn || t0, expect:t.expect || '', job:true,
      more:[p.budget && p.got > 0 ? `Received ${money(p.got, p.b)} of ${money(p.budget, p.b)}` : '', waitingLine(t)].filter(Boolean)} });
  // a monthly retainer counts as waiting from the 1st, even if its pay day is later
  const pays = of('payment').filter(x => x.status!=='Received' && x.date && (x.date <= t0 || (x.auto && x.date.slice(0,7) <= t0.slice(0,7)))).map(x =>
    ({o:x, title:x.title, who:get(x.client)?.title || '', cur:x.currency || 'PKR', amt:+x.amount || 0, since:x.date, expect:'', job:false, more:[]}));
  return [...jobs, ...pays].sort((a,b) => a.since.localeCompare(b.since));
}
function waitingCard(){
  const l = waitingList(); if(!l.length) return '';
  const t0 = today(), plural = n => n===1 ? '' : 's';
  const rows = l.map(w => {
    const n = daysBetween(w.since, t0), late = n >= 7 || (w.expect && w.expect < t0);
    const how = w.job ? (n<=0 ? 'Finished today' : `Finished ${n} day${plural(n)} ago`) : (n<0 ? `Due ${fmtDate(w.since)}` : n===0 ? 'Due today' : `Due ${n} day${plural(n)} ago`);
    const exp = w.expect ? (w.expect < t0 ? `Promised ${fmtDate(w.expect)}, late` : `Expected ${rel(w.expect)}`) : '';
    return `<div class="dlr wr ${late?'late':''}"><div class="dlm"><span class="dln">${esc(w.title)}</span><span class="dld">${[w.who, how, exp].filter(Boolean).map(esc).join(' · ')}</span>${w.more.map(x => `<span class="dld">${esc(x)}</span>`).join('')}</div>
      <b class="wa">${w.amt ? esc(money(w.amt, w.cur)) : 'No amount'}</b><button class="pill sm" data-gotpaid="${w.o.id}" aria-label="Mark ${esc(w.title)} as paid">${ic('check',14)}Got paid</button></div>`;
  }).join('');
  return `<div class="card chart wait"><h3>Waiting for payment</h3><div class="dlsum"><strong>${l.length}</strong><span>${l.length===1?'payment':'payments'} · ${esc(sums(l.map(w => ({currency:w.cur, amount:w.amt}))) || 'no amount set')}</span></div>${rows}</div>`;
}
function markPaid(t){
  const p = payInfo(t); if(!p) return;
  if(p.pay==='stages' && p.stages.some(x => !x.got)) return askStages(t, p);
  if(save(normPay({...t, pay:'paid'}))) toast('Marked as paid.');
}
const withBills = (exp, bills) => [...exp, ...bills.map(b => ({...b, cat:'Bills'}))];
const spentParts = exp => [...new Set(exp.map(x => x.cat || 'Not sorted yet'))].map(k => [k, exp.filter(x => (x.cat || 'Not sorted yet')===k)]).sort((a,b) => b[1].length-a[1].length);
function clientSummary(id){
  const r = of('revision').filter(x=>x.client===id && x.status!=='Sent').length;
  const owed = sums(of('payment').filter(x=>x.client===id && x.status!=='Received'));
  return [r&&r+' pending revision(s)', owed&&'owes '+owed].filter(Boolean).join(', ');
}

function row(o, tag=''){
  if(o.kind==='goal') return goalRow(o);
  const k = KINDS[o.kind], st = k.f.find(f=>f.n==='status'), dl = k.f.find(f=>f.n==='date');
  const done = isDone(o), late = !done && DONE[o.kind] && o.date && o.date < today();
  const text = [get(o.client)?.title, o.amount && nb(`${o.currency} ${num(o.amount)}`),
    o.target && nb(`${o.currency} ${num(o.saved)} of ${num(o.target)}`),
    o.start && nb(`${fmtTime(o.start)} to ${fmtTime(o.end)}`), o.kind!=='routine' && o.time && nb(fmtTime(o.time)), o.kind==='client' && +o.retainer>0 && nb(`Retainer ${o.rcur||'PKR'} ${num(o.retainer)}/month`), o.kind==='client' && clientSummary(o.id),
    dl && o.date && nb((dl.label==='Due'?'Due ':'')+rel(o.date)), o.kind==='expense' && o.cat, o.type, o.step, o.repeat==='Monthly'&&'Monthly', o.kind==='task' && waitingLine(o)]
    .filter(Boolean).map(esc).join(' · ');
  const chips = (tag ? chip(tag, tag==='Retainer' ? 'hi' : '') : '') + (o.kind==='task' ? payChip(o) : '') + (late ? chip(ic('alert',12)+'Overdue','bad') : '') + (o.priority==='Urgent' ? chip(ic('alert',12)+'Urgent','bad') : o.priority==='Low' ? chip('Low') : '');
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
// A pending revision is a task too: it shows here until you tick it (which marks it Sent). Today lists every pending one; other days list the ones due then.
const dayTasks = () => sortTasks([...of('task'), ...of('revision')].filter(t => t.kind==='revision'
  ? (isDone(t) ? t.doneOn===day || t.date===day : day===today() || t.date===day)
  : t.date===day || (day===today() && ((!t.done && t.date<day) || t.doneOn===day))));
function taskRow(t, mv){
  const fin = isDone(t), rev = t.kind==='revision', late = !fin && t.date<today();
  const chips = (rev ? chip('Revision','hi') + (get(t.client) ? chip(esc(get(t.client).title)) : '') : '') + (t.priority==='Urgent' && !fin ? chip(ic('alert',12)+'Urgent','bad') : '')
    + (late ? chip(ic('alert',12)+'Planned '+esc(fmtDate(t.date)),'bad') : '')
    + (t.moved ? chip('Moved '+t.moved+'×','hi') : '')
    + (t.time && !fin ? chip(fmtTime(t.time)) : '') + payChip(t)
    + (fin ? '' : `<button class="pill sm" data-later="${t.id}">Tomorrow ${ic('arrow',14)}</button>`);
  return `<div class="row ${fin?'done':''} ${late||t.priority==='Urgent'&&!fin?'late':''}">
  ${chk(`data-check="${t.id}"`, fin, (rev ? 'Sent: ' : 'Done: ')+t.title)}
  <div class="t"><span class="ttl">${esc(t.title)}</span><small class="meta">${chips}</small></div>
  ${mv&&!fin?`<span class="mv"><button class="icon" data-up="${t.id}" aria-label="Move up" ${mv.up?'':'disabled'}>${ic('up',18)}</button><button class="icon" data-down="${t.id}" aria-label="Move down" ${mv.down?'':'disabled'}>${ic('down',18)}</button></span>`:''}
  <button class="icon" data-edit="${t.id}" aria-label="Edit ${esc(t.title)}">${ic('edit')}</button></div>`;
}
function taskList(){
  const l = dayTasks(), open = l.filter(t=>!isDone(t)), old = open.filter(t=>t.date<today());
  const mv = t => { const i = open.indexOf(t); return isDone(t) ? null : {up: i>0 && rank(open[i-1])===rank(t), down: i<open.length-1 && rank(open[i+1])===rank(t)} };
  return `<form id="quick" class="quick"><input name="title" placeholder="Add a task…" aria-label="New task" autocomplete="off" required>
    <select name="pay" aria-label="Is this paid work?">${PAYS.map(([v,l])=>`<option value="${v}">${esc(v ? l : 'No payment')}</option>`).join('')}</select>
    <button class="main" value="Normal">Add</button><button class="warn" value="Urgent">Urgent</button></form>
    <div class="head"><h2>Tasks <span class="count">${l.length-open.length}/${l.length} done</span></h2></div>
    ${old.length?`<button class="pill wide" data-pull>${ic('arrow',16)}Move ${old.length} unfinished to today</button>`:''}
    <div class="list">${l.map(t=>taskRow(t,mv(t))).join('') || '<div class="empty">No tasks for this day. Type one and press Add.</div>'}</div>`;
}
function move(id, step){
  const l = dayTasks().filter(t=>!isDone(t)), i = l.findIndex(t=>t.id===id), j = i+step;
  if(i<0 || !l[j] || rank(l[i])!==rank(l[j])) return;
  [l[i],l[j]] = [l[j],l[i]];
  saveMany(l.map((t,n)=>({...t,order:n})));
}

function section(kind, list=of(kind), title=KINDS[kind].title){
  const key = o => kind==='routine' ? o.start||'' : kind==='client' ? (o.title||'').toLowerCase() : o.date||'9';
  const open = list.filter(o=>!isDone(o)).sort((a,b)=>key(a).localeCompare(key(b)));
  const fin = list.filter(isDone).sort((a,b)=>key(b).localeCompare(key(a)));
  const fk = tab+'-'+kind;
  const none = !open.length && !fin.length && ['payment','bill','expense'].includes(kind);   // nothing yet: just the title and Add, no empty box
  return `<div class="head ${none?'slim':''}"><h2>${title}</h2><button class="pill" data-add="${kind}">${ic('plus',16)}Add</button></div>
    ${none ? '' : `<div class="list">${open.map(row).join('') || `<div class="empty">${fin.length?'Nothing open right now.':'Nothing here. Press Add.'}</div>`}</div>`}
    ${fin.length?`<details class="fold" data-fold="${fk}" ${openFolds.has(fk)?'open':''}><summary>${FIN[kind]||'Done'} (${fin.length})</summary><div class="list">${fin.map(row).join('')}</div></details>`:''}`;
}

function nowCard(){
  if(day!==today()) return '';
  const n = nowMin(), b = blocks().find(x=>!x.done && inBlock(x,n));
  const all = dayTasks(), t = all.find(t=>!isDone(t));
  return `<section class="now" aria-label="Right now"><div class="nowtop"><span class="live">Now</span><small>${b?esc(b.title)+' · until '+fmtTime(b.end):'Free time'}</small></div>
    <h2>${t?esc(t.title):all.length?'All tasks done':'Nothing planned yet'}</h2>
    ${t?`<button class="main" data-finish="${t.id}">${ic('check',18)}Done</button>`:`<p>${all.length?'Nothing left on your list. Enjoy the rest of your day.':'Add your first task below and it shows up here.'}</p>`}</section>`;
}
function review(){
  const w = iso(new Date(Date.now()-6*864e5)), t = of('task');
  const stuck = sortTasks(t.filter(x=>!x.done && x.moved>=3));
  const last7 = daysIn(addDays(today(), -6), today()), done7 = t.filter(x=>x.done && x.doneOn>=w).length, over = t.filter(x=>!x.done && x.date<today()).length;
  return waitingCard() + deadlineChart() + `<div class="stats"><div class="stat"><span>Tasks done, last 7 days</span><strong>${done7}</strong></div>
    <div class="stat ${over?'bad':''}"><span>Overdue</span><strong>${over}</strong></div></div>
    <div class="card chart"><h3>Tasks done each day, last 7 days</h3>${done7 ? bars(last7.map(d => t.filter(x => x.done && x.doneOn===d).length), last7.map(d => ({name:fmtDate(d), label:new Date(d+'T12:00').toLocaleDateString(undefined,{weekday:'narrow'})})), 'Tasks done', true) : '<p class="hint">Finish a task and it shows here.</p>'}</div>
    ${stuck.length?`<div class="head"><h2>Stuck: split, schedule or delete</h2></div><div class="list">${stuck.map(x=>taskRow(x)).join('')}</div>`:''}`;
}

/* ---------- default habits (added once, on first run; edit or delete freely) ---------- */
const DEFAULTS = [
  ['Fajr prayer','Worship'],['Dhuhr prayer','Worship'],['Asr prayer','Worship'],['Maghrib prayer','Worship'],['Isha prayer','Worship'],
  ['Read Quran (at least one page)','Worship'],['Morning adhkar','Worship'],['Evening adhkar','Worship'],['Duha prayer','Worship'],['Give sadaqah, even something small','Worship'],
  ['Walk 20 minutes','Self care'],['Sleep on time','Self care'],['Read 10 pages','Learning']
].map(([title,group],i) => ({id:'default-'+i, kind:'habit', title, group, days:[], since:today()}));
const asSeed = o => ({...o, _u:0, _seed:true});   // seeds never overwrite data from another device and are not uploaded until you change them

/* ---------- grow ---------- */
const IDEAS = ['Walk outside for 15 minutes, no phone','Call or message an old friend','Teach someone one thing you learned','Read 5 pages of a non-work book','Clear one small corner of your desk','Stretch for 5 minutes and drink water','Write down three things that went well','Cook or try something new','Sketch an idea just for fun','Spend 30 minutes with family, phones away','Message one old client to say hello','Try one new tool for 20 minutes'];
const idea = () => IDEAS[(Math.floor(new Date(today())/864e5)+skip)%IDEAS.length];
// A streak counts the days you did it. One missed day in a row is forgiven (it does not count, but it does not break the streak);
// two in a row end it. Today never counts against you until it is over.
function streak(h){
  const s = new Set(h.days||[]); let d = s.has(today()) ? today() : prev(today()), n = 0;
  for(;;){ if(s.has(d)){ n++; d = prev(d) } else if(s.has(prev(d))) d = prev(d); else break }
  return n;
}
// History stays honest: a habit can be ticked for today and yesterday only. A tick made after the day has ended is saved as
// "late" (hollow dot, counted in Reports). Older days are locked, but a mistake can always be unticked.
const habitLocked = (h, d) => d > today() || (!(h.days||[]).includes(d) && d < prev(today()));
function tickHabit(h, d, on){
  if(on && habitLocked(h, d)) return;
  const days = new Set(h.days||[]), late = new Set(h.late||[]);
  if(on){ days.add(d); d < today() ? late.add(d) : late.delete(d) } else { days.delete(d); late.delete(d) }
  save({...h, days:[...days], late:[...late]});
}
const lockNote = () => day < prev(today()) && of('habit').length ? '<p class="hint">This day is locked: only today and yesterday can be ticked. You can still untick a mistake.</p>' : '';
function habitRow(h){
  const s=new Set(h.days||[]), lt=new Set(h.late||[]); let d=day, dots='';
  for(let i=0;i<7;i++){ const on=s.has(d), late=on&&lt.has(d);
    dots=`<button type="button" class="dot ${on?'on':''} ${late?'late':''}" data-hd="${h.id}|${d}" aria-pressed="${on}" aria-label="${esc(h.title)}, ${esc(fmtDate(d))}${late?', ticked late':''}" ${habitLocked(h,d)?'disabled':''}></button>`+dots; d=prev(d) }
  const n = streak(h);
  return `<div class="row">${chk(`data-habit="${h.id}"`, s.has(day), 'Done: '+h.title, habitLocked(h, day))}
  <div class="t"><span class="ttl">${esc(h.title)}</span><small class="meta"><span class="dots" role="group" aria-label="Last 7 days. Tap a day to tick or untick it.">${dots}</span><span>${n} day streak</span></small></div>
  <button class="icon" data-edit="${h.id}" aria-label="Edit ${esc(h.title)}">${ic('edit')}</button></div>`;
}
const habits = group => { const l = of('habit').filter(h=>h.group===group); return l.length ? `<div class="head"><h2>${group}</h2></div><div class="list">${l.map(habitRow).join('')}</div>` : '' };
const allHabits = () => ['Worship','Habit','Self care','Learning'].map(habits).join('');

/* ---------- reports: a week, a month or a year at a glance ---------- */
const rep = {range:'week', off:0};
const SHORT = d => new Date(d+'T12:00').toLocaleDateString(undefined,{day:'numeric',month:'short'});
const daysIn = (from, to) => { const l = []; for(let d=from; d<=to; d=addDays(d,1)) l.push(d); return l };
function period(){
  const t = today(), n = rep.off;
  if(rep.range==='week'){   // Monday to Sunday
    const mon = addDays(t, -((new Date(t+'T12:00').getDay()+6)%7) + n*7), to = addDays(mon, 6);
    return {from:mon, to, label: n===0 ? 'This week' : n===-1 ? 'Last week' : SHORT(mon)+' to '+SHORT(to), sub:SHORT(mon)+' to '+SHORT(to)};
  }
  if(rep.range==='month'){
    const m = addMonths(t.slice(0,7), n), to = addDays(addMonths(m,1)+'-01', -1);
    return {from:m+'-01', to, label: n===0 ? 'This month' : n===-1 ? 'Last month' : monthName(m), sub:monthName(m)};
  }
  const y = +t.slice(0,4) + n;
  return {from:y+'-01-01', to:y+'-12-31', label: n===0 ? 'This year' : n===-1 ? 'Last year' : String(y), sub:String(y)};
}
function buckets(P){
  if(rep.range==='year') return Array.from({length:12}, (_,i) => { const m = P.from.slice(0,5)+String(i+1).padStart(2,'0'); return {label:'JFMAMJJASOND'[i], test:d => d.slice(0,7)===m, name:monthName(m)} });
  return daysIn(P.from, P.to).map((d,i) => ({label: rep.range==='week' ? new Date(d+'T12:00').toLocaleDateString(undefined,{weekday:'narrow'}) : ((i+1)%5===0 || i===0 ? String(i+1) : ''), test:x => x===d, name:fmtDate(d)}));
}
function bars(counts, bk, what='Tasks done', yr=rep.range==='year'){
  const max = Math.max(1, ...counts), many = counts.length > 12 && !yr;
  return `<div class="bars ${many?'dense':''}" role="img" aria-label="${esc(what)}: ${esc(counts.map((c,i)=>bk[i].name+' '+c).join(', '))}">${counts.map((c,i)=>
    `<div class="bcol" ${tip(bk[i].name, [[what, String(c), 's1']])}>${many?'':`<b>${c||''}</b>`}<i class="${c?'':'zero'}" data-h="${(c/max*(many?100:80)).toFixed(1)}"></i><span>${bk[i].label}</span></div>`).join('')}</div>`;   // leave room above the tallest bar for its number
}
function habitStats(P){
  const to = P.to < today() ? P.to : today();
  return of('habit').map(h => {
    const first = (h.days||[]).slice().sort()[0], start = h.since || first || P.from, from = start > P.from ? start : P.from;
    if(from > to) return null;
    const ds = daysIn(from, to), set = new Set(h.days||[]);
    let best = 0, run = 0; ds.forEach(d => { run = set.has(d) ? run+1 : 0; best = Math.max(best, run) });
    const got = ds.filter(d => set.has(d)).length, lt = new Set(h.late||[]), late = ds.filter(d => set.has(d) && lt.has(d)).length;
    return {h, poss:ds.length, got, late, best, pct:Math.round(got/ds.length*100)};
  }).filter(Boolean);
}
function reportView(){
  const P = period(), inP = d => !!d && d >= P.from && d <= P.to, T = of('task');
  const doneT = T.filter(t => t.done && inP(t.doneOn)), planned = T.filter(t => inP(t.date)), plannedDone = planned.filter(t => t.done);
  const bk = buckets(P), counts = bk.map(b => doneT.filter(t => b.test(t.doneOn)).length);
  const hs = habitStats(P), hGot = hs.reduce((s,x)=>s+x.got,0), hPoss = hs.reduce((s,x)=>s+x.poss,0), hLate = hs.reduce((s,x)=>s+x.late,0);
  const dayItems = of('day').filter(x => inP(x.id.slice(4))), bl = dayItems.flatMap(x => x.blocks||[]);
  const got = of('payment').filter(x => x.status==='Received' && inP(x.doneOn||x.date));
  const jobsRecv = jobIn(T).filter(x => inP(x.d));
  const bills = of('bill').filter(x => x.status==='Paid' && inP(x.doneOn||x.date)), exp = of('expense').filter(x => inP(x.date));
  const spent = withBills(exp, bills);
  const net = [...got, ...jobsRecv, ...[...bills, ...exp].map(x=>({...x, amount:-x.amount}))];
  const pc = (a,b) => b ? Math.round(a/b*100)+'%' : 'none';
  const tile = (l,v,s='') => `<div class="stat"><span>${l}</span><strong>${v}</strong>${s?`<small>${s}</small>`:''}</div>`;
  const sent = of('revision').filter(r => r.status==='Sent' && inP(r.doneOn||r.date)).length;
  return `<div class="seg" role="group" aria-label="Report range">${['week','month','year'].map(r=>`<button data-range="${r}" class="${rep.range===r?'on':''}" aria-pressed="${rep.range===r}">${r[0].toUpperCase()+r.slice(1)}</button>`).join('')}</div>
  <div class="head"><h2>Tasks</h2></div>
  <div class="stats">${tile('Tasks done', doneT.length)}${tile('Planned and finished', pc(plannedDone.length, planned.length), planned.length ? `${plannedDone.length} of ${planned.length}` : 'nothing was planned')}
    ${tile('Still open', planned.length-plannedDone.length, 'planned in this period')}${tile('Revisions sent', sent)}</div>
  <div class="card chart"><h3>Tasks done ${rep.range==='year'?'per month':'per day'}</h3>${doneT.length ? bars(counts, bk) : '<p class="hint">No tasks were completed in this period.</p>'}</div>
  <div class="head"><h2>Habits</h2></div>
  <div class="stats">${tile('Habit consistency', pc(hGot, hPoss), hPoss ? `${hGot} of ${hPoss} daily checks` + (hLate ? `, ${hLate} ticked late` : '') : 'no habits yet')}${tile('Timetable', pc(bl.filter(b=>b.done).length, bl.length), bl.length ? `${bl.filter(b=>b.done).length} of ${bl.length} blocks ticked` : 'no days with a timetable')}</div>
  ${hs.length ? `<div class="list">${hs.sort((x,y)=>y.pct-x.pct).map(x=>`<div class="row"><div class="t"><span class="ttl">${esc(x.h.title)}</span>
    <small class="meta"><span>${x.got} of ${x.poss} days${x.best>1?' · best run '+x.best:''}</span></small><div class="bar" role="img" aria-label="${x.pct}%"><i data-w="${x.pct}"></i></div></div><span class="pct">${x.pct}%</span></div>`).join('')}</div>` : ''}
  <div class="head"><h2>Money</h2></div>
  ${flowChart(bk, P.from, P.to, 'Money in and out '+(rep.range==='year'?'per month':'per day'))}
  <div class="stats">${stat('Received from clients', [...got, ...jobsRecv], [['Paid jobs', jobsRecv], ['Retainers', got.filter(x=>x.auto)], ['Other payments', got.filter(x=>!x.auto)]])}${stat('Spent (expenses and bills paid)', spent, spentParts(spent))}</div>
  <div class="stats one">${stat('Net: received and jobs paid, minus bills and spending', net)}</div>
  ${spendCard(spent, 'Where the money went')}
  ${rateNote()}<p class="note">Weeks run Monday to Sunday. Habit percentages count from the day each habit was added.</p>`;
}

/* ---------- tabs ---------- */
const VIEWS = {
  Today(){
    const b = blocks(), end = day, n = nowMin(), isToday = day===today();
    return `<div class="daynav"><button class="icon" data-day="-1" aria-label="Previous day">${ic('left')}</button>
      <input type="date" id="day" value="${day}" aria-label="Choose a day"><button class="icon" data-day="1" aria-label="Next day">${ic('right')}</button>
      ${isToday?'':'<button class="pill" data-today>Back to today</button>'}</div>
    ${nowCard()}${taskList()}${day===today() ? waitingCard() : ''}
    <div class="head"><h2>Timetable <span class="count">${b.filter(x=>x.done).length}/${b.length} done</span></h2>
      <span class="btns">${isToday?'<button class="pill" data-shift>Running late +30 min</button>':''}<button class="pill" data-block="new">${ic('plus',16)}Add for this day</button></span></div>
    ${strip(b)}
    <div class="list">${b.map(x=>{const live = isToday && !x.done && inBlock(x,n);
      return `<div class="row ${x.done?'done':''} ${live?'cur':''}">${chk(`data-tick="${x.id}"`, x.done, 'Done: '+x.title)}
      <div class="t"><span class="ttl">${esc(x.title)}</span><small class="meta">${live?chip('Now','hi'):''}<span>${fmtTime(x.start)} to ${fmtTime(x.end)}</span></small></div>
      <button class="icon" data-block="${x.id}" aria-label="Edit ${esc(x.title)}">${ic('edit')}</button></div>`}).join('') || '<div class="empty">Set up your Routine tab once, and it appears here every day.</div>'}</div>
    ${lockNote()}${allHabits()}
    ${section('bill', of('bill').filter(x=>x.status!=='Paid' && x.date<=end), 'Due to pay')}`;
  },
  Work(){ return review() + section('revision') + section('task') },
  Clients(){ return ['New','Old'].map(t=>section('client', of('client').filter(c=>c.type===t), t+' clients')).join('') },
  Money(){
    const m = month, inM = x => (x.doneOn||x.date||'').startsWith(m);
    const got = of('payment').filter(x=>x.status==='Received' && inM(x)), paid = of('bill').filter(x=>x.status==='Paid' && inM(x));
    const exp = of('expense').filter(x=>x.date?.startsWith(m));
    const jobsIn = jobIn(of('task')).filter(x => x.d.startsWith(m));
    const spent = withBills(exp, paid);
    const net = [...got, ...jobsIn, ...[...paid, ...exp].map(x=>({...x,amount:-x.amount}))];
    const open = of('task').filter(t=>t.pay && t.pay!=='retainer' && !settled(t)), due = dueByStage(open);
    return `<div class="stats">${stat('Received from clients',[...got, ...jobsIn],[['Paid jobs', jobsIn], ['Retainers', got.filter(x=>x.auto)], ['Other payments', got.filter(x=>!x.auto)]])}${stat('Spent (expenses and bills paid)',spent,spentParts(spent))}</div>
    <div class="stats one">${stat('Net: received and jobs paid, minus bills and spending',net)}</div>${rateNote()}
    ${(() => { const ms = Array.from({length:6}, (_,i) => addMonths(m, i-5)); return flowChart(ms.map(x => ({label:monthName(x).slice(0,3), name:monthName(x), test:d => d.slice(0,7)===x})), ms[0]+'-01', addDays(addMonths(m,1)+'-01', -1), 'Money in and out, last 6 months') })()}
    <div class="head"><h2>Open balances</h2></div>
    <div class="stats">${(() => { const pend = of('payment').filter(x=>x.status!=='Received'), jobsOwed = jobAmounts(open, 'left');
      return stat('Clients owe you', [...pend, ...jobsOwed], [['Paid jobs', jobsOwed], ['Retainers', pend.filter(x=>x.auto)], ['Other payments', pend.filter(x=>!x.auto)]]) })()}${stat('You still have to pay', of('bill').filter(x=>x.status!=='Paid'))}</div>
    ${waitingCard()}${dueCard(due)}
    ${clientMoney(m)}
    ${section('bill', of('bill').filter(x=>x.status!=='Paid' || inM(x)))}
    ${section('expense', exp, 'Expenses in '+monthName(m))}${spendCard(spent, 'Where the money went in '+monthName(m))}${section('goal')}`;
  },
  Grow(){
    return `<section class="now idea"><div class="nowtop"><span class="live">Try today</span></div><h2>${esc(idea())}</h2>
      <div class="btns"><button class="main" data-idea>Add to tasks</button><button class="ghostw" data-another>Another one</button></div></section>
    <div class="head"><h2>Daily checks for ${esc(rel(day))}</h2><button class="pill" data-add="habit">${ic('plus',16)}Add habit</button></div>
    <p class="hint">Missed ticking yesterday? Tap yesterday's dot. It counts, but shows as a hollow dot so it is clear it was ticked late. Older days are locked. One missed day in a row will not break your streak.</p>
    ${lockNote()}${allHabits() || `<div class="empty"><p>No habits yet.</p><button class="main" data-starter>Add default habits</button></div>`}
    ${habitHeat()}
    ${section('learn')}`;
  },
  Reports(){ return reportView() },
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
      ${installEv?'<button data-install>Install app</button>':''}</div></div>
    <div class="head"><h2>Notifications</h2></div>${notifCard()}
    <div class="head"><h2>Security</h2></div>${lockCard()}`;
  }
};
const SUB = {Reports:'', Work:'Review, revisions and tasks', Clients:'', Money:'', Grow:'Small steps, every day', Routine:'The day that repeats'};

const ring = (a,b) => `<div class="ring" role="img" aria-label="${a} of ${b} tasks done"><svg viewBox="0 0 36 36"><circle class="rt" cx="18" cy="18" r="15.9" pathLength="100"/>${a?`<circle class="rf" cx="18" cy="18" r="15.9" pathLength="100" stroke-dasharray="${Math.round(a/b*100)} 100"/>`:''}</svg><b>${a}/${b}</b></div>`;
function header(){
  if(tab==='Today'){
    const d = new Date(day+'T12:00'), l = dayTasks(), a = l.filter(isDone).length;
    return `<header class="top"><div><p class="eyebrow">${day===today()?hello():rel(day)}</p>
      <h1>${d.toLocaleDateString(undefined,{weekday:'long'})} <span>${d.toLocaleDateString(undefined,{day:'numeric',month:'long'})}</span></h1></div>${l.length?ring(a,l.length):''}</header>`;
  }
  const sub = tab==='Clients' ? of('client').length+' in total' : SUB[tab];
  if(tab==='Reports'){ const P = period();
    return `<header class="top"><div><p class="eyebrow">${esc(P.sub)}</p><h1>Reports</h1></div><div class="stepper"><button class="icon" data-rep="-1" aria-label="Earlier">${ic('left')}</button><span>${esc(P.label)}</span><button class="icon" data-rep="1" aria-label="Later" ${rep.off>=0?'disabled':''}>${ic('right')}</button></div></header>` }
  const step = tab==='Money' ? `<div class="stepper"><button class="icon" data-month="-1" aria-label="Previous month">${ic('left')}</button><span>${monthName(month)}</span><button class="icon" data-month="1" aria-label="Next month">${ic('right')}</button></div>` : '';
  return `<header class="top"><div>${sub?`<p class="eyebrow">${sub}</p>`:''}<h1>${tab}</h1></div>${step}</header>`;
}
const navBar = () => `<nav aria-label="Main"><div class="brand"><img src="icon.svg" alt="" width="36" height="36"><b>My Day</b></div><div class="tabs">${Object.keys(VIEWS).map(t=>`<button data-tab="${t}" class="${t===tab?'on':''}" ${t===tab?'aria-current="page"':''}>${ic(t.toLowerCase(),22)}<span>${t}</span></button>`).join('')}</div></nav>`;

// Bars and the timeline get their sizes from data attributes (keeps the strict style policy happy).
function paint(){
  hideTip();
  app.querySelectorAll('[data-l]').forEach(e => e.style.left = e.dataset.l + '%');
  app.querySelectorAll('[data-w]').forEach(e => e.style.width = e.dataset.w + '%');
  app.querySelectorAll('[data-h]').forEach(e => e.style.height = e.dataset.h + '%');
}
const focusKey = el => { const k = Object.keys(el.dataset||{})[0];
  return k ? `[data-${k.replace(/[A-Z]/g,c=>'-'+c.toLowerCase())}="${CSS.escape(el.dataset[k])}"]` : el.id ? '#'+CSS.escape(el.id) : '' };

function render(){
  if(locked){ if(!app.querySelector('.lockscreen')) showLock(); return }
  if(dlg.open) return;
  const ae = document.activeElement, q = app.querySelector('#quick input'), draft = q?.value, inQuick = ae===q, qpay = app.querySelector('#quick select')?.value;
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
  if(qpay) app.querySelector('#quick select').value = qpay;
  if(nq && inQuick) nq.focus();
  else if(fk) app.querySelector(fk)?.focus({preventScroll:true});
}
function fatal(title, msg, attr, label){
  app.innerHTML = `<div class="login card"><img class="logo" src="icon.svg" alt="" width="56" height="56"><h1>${esc(title)}</h1><p class="sub">${esc(msg)}</p><button class="main wide" ${attr}>${label}</button></div>`;
}

/* ---------- add / edit form ---------- */
function form(fields, o, onSave, onDelete, title){
  const vis = (f, v) => !f.when || f.when(v);
  dlg.innerHTML = `<form method="dialog" aria-labelledby="dlgt"><h3 id="dlgt">${esc(title)}</h3><div class="fields">${fields.map(f=>{
    if(f.type==='sum') return `<div class="paysum" data-f="${f.n}" aria-live="polite"></div>`;
    if(f.type==='plan') return `<div class="plan" data-f="${f.n}"></div>`;
    const v = o[f.n] ?? '';
    const sel = opts => `<select name="${f.n}" ${f.req?'required':''}>${opts.map(([val,l])=>`<option value="${esc(val)}" ${val===v?'selected':''}>${esc(l)}</option>`).join('')}</select>`;
    const el = f.type==='select' ? sel(f.opts.map(x=>Array.isArray(x)?x:[x,x]))
      : f.type==='client' ? sel([['','No client'],...of('client').map(c=>[c.id,c.title])])
      : f.type==='textarea' ? `<textarea name="${f.n}">${esc(v)}</textarea>`
      : `<input name="${f.n}" type="${f.type}" step="any" autocomplete="off" value="${esc(v)}" ${f.min!==undefined?`min="${f.min}"`:''} ${f.n==='title'||(f.type==='time'&&!f.opt)||f.req?'required':''}>`;
    return `<label data-f="${f.n}" class="${!f.wide && (f.half || ['date','time','number','select'].includes(f.type))?'half':''}"><span>${f.label}</span>${el}</label>`}).join('')}</div>
    <div class="actions"><button class="main" value="ok">Save</button><button value="x" formnovalidate>Cancel</button>${onDelete?'<button class="danger" value="del" formnovalidate>Delete</button>':''}</div></form>`;
  const fe = dlg.querySelector('form');
  let lastSum = '';
  let plan = Array.isArray(o.plan) ? stagesOf(o).map(({amt, ...x}) => ({...x, amount: amt})) : [];   // payment stages being edited (an old blank stage becomes its real amount)
  const hasPlan = fields.some(f => f.type==='plan');
  const read = () => { const v = {...o}; [...fe.elements].forEach(x => { if(x.name) v[x.name] = x.value }); if(hasPlan){ v.plan = plan; if(v.pay==='stages') v.budget = '' } return v };   // the budget of a staged job is its stages added up
  const planBox = fe.querySelector('.plan');
  const drawPlan = () => {
    planBox.innerHTML = `<span class="lbl">Payment stages</span>${plan.map((x,i) => `<div class="stage"><input data-i="${i}" data-k="label" list="stagelist" placeholder="Stage name" aria-label="Stage name" value="${esc(x.label||'')}">
      <input data-i="${i}" data-k="amount" type="number" step="any" min="0" inputmode="decimal" placeholder="Amount" required aria-label="Stage amount" value="${esc(x.amount ?? '')}">
      <label class="chk2"><input type="checkbox" data-i="${i}" data-k="got" ${x.got?'checked':''}> Received</label>
      ${x.got ? `<input data-i="${i}" data-k="on" type="date" required aria-label="Received on" value="${esc(x.on||'')}">` : ''}
      <button type="button" class="icon" data-rm="${i}" aria-label="Remove stage">${ic('x',18)}</button></div>`).join('')}
      <datalist id="stagelist">${STAGES.map(s => `<option value="${s}">`).join('')}</datalist>
      <div class="addstage">${[...STAGES,'Other'].map(s => `<button type="button" class="pill sm" data-stage="${s}">${ic('plus',14)}${s}</button>`).join('')}</div>
      <p class="hint">The total budget is the stages added up. A job with no upfront is just one stage, “On full acceptance”.</p>`;
  };
  if(planBox){
    drawPlan();
    planBox.addEventListener('input', e => { const i = e.target.dataset.i, k = e.target.dataset.k; if(i===undefined || !plan[i] || e.target.type==='checkbox') return; plan[i][k] = e.target.value });   // amounts and dates are read as typed
    planBox.addEventListener('change', e => { const i = e.target.dataset.i; if(i!==undefined && plan[i] && e.target.type==='checkbox'){ plan[i].got = e.target.checked; plan[i].on = e.target.checked ? (plan[i].on || today()) : ''; drawPlan(); refresh(); planBox.querySelector(`[data-k="got"][data-i="${i}"]`)?.focus() } });
    planBox.addEventListener('click', e => {
      const add = e.target.closest('[data-stage]'), rm = e.target.closest('[data-rm]');
      if(add){ const label = add.dataset.stage==='Other' ? '' : add.dataset.stage, rank = x => { const k = STAGES.indexOf(x.label); return k<0 ? 1.5 : k };
        plan.push({id:uid(), label, amount:'', got:false, on:''}); plan = plan.map((x,i) => [x,i]).sort((a,b) => rank(a[0])-rank(b[0]) || a[1]-b[1]).map(a => a[0]);
        drawPlan(); refresh(); if(!label) planBox.querySelector('[data-k="label"][data-i="'+plan.findIndex(x => !x.label)+'"]')?.focus() }
      else if(rm){ plan.splice(+rm.dataset.rm, 1); drawPlan(); refresh() }
    });
  }
  // Show only the fields that apply to the answers so far, and keep the "due on completion" summary current.
  const refresh = () => {
    const v = read();
    fields.forEach(f => {
      const el = fe.querySelector(`[data-f="${f.n}"]`), show = vis(f, v);
      el.hidden = !show;
      el.querySelectorAll('input,select,textarea').forEach(x => { x.disabled = !show; if(f.must) x.required = show });
    });
    const sum = fe.querySelector('.paysum');   // only rewrite it when it changed, or a tap on its button would land on a replaced element
    if(sum && !sum.hidden){ const h = paySummary(v); if(h !== lastSum){ lastSum = h; sum.innerHTML = h } }
    const rt = fe.elements.rate; if(rt && !rt.disabled && !rt.value && !rt.dataset.t && liveRate()) rt.value = round2(liveRate());
  };
  if(fields.some(f => f.when)){
    fe.addEventListener('input', e => { if(e.target.name==='rate') e.target.dataset.t = '1' });
    fe.addEventListener('input', refresh); fe.addEventListener('change', refresh);
    fe.addEventListener('click', e => { if(e.target.closest('[data-userate]')){ fe.elements.rate.value = round2(liveRate()); fe.elements.rate.dataset.t = '1'; refresh() } });
    refresh(); ensureRate().then(() => dlg.open && refresh());
  }
  dlg.returnValue='';
  dlg.onclose = () => {
    if(dlg.returnValue==='ok'){
      const v = read(); fields.forEach(f => { if(f.type!=='sum' && !vis(f, v)) v[f.n] = '' });   // answers that no longer apply are cleared
      onSave(v);
    }
    else if(dlg.returnValue==='del' && confirm(`Delete "${o.title}"?`)) onDelete();
    else render();
  };
  dlg.showModal();
}
dlg.addEventListener('click', e => { if(e.target===dlg) dlg.close() });

// One Add for money from clients: a payment (a retainer is added for you each month) or a paid job (which lives in Tasks).
function addMoney(){
  dlg.innerHTML = `<form method="dialog" aria-labelledby="dlgt"><h3 id="dlgt">What are you adding?</h3>
    <div class="actions col"><button class="main" value="payment">A payment from a client</button><button value="job">A paid job</button><button value="x" formnovalidate>Cancel</button></div></form>`;
  dlg.returnValue = '';
  dlg.onclose = () => {
    const v = dlg.returnValue;
    if(v==='payment') form(KINDS.payment.f, {id:uid(), kind:'payment', date: month===today().slice(0,7) ? today() : month+'-01'}, n => save(normPay(n)), null, 'New client payment');
    else if(v==='job') form(KINDS.task.f, {id:uid(), kind:'task', date:today(), pay:'unpaid'}, n => save(normPay(n)), null, 'New paid job');
    else render();
  };
  dlg.showModal();
}
const editItem = id => { const o = get(id); if(o) form(KINDS[o.kind].f, o, n => save(normPay(n)), () => remove(o.id), 'Edit '+ONE[o.kind]) };
// When a paid job is ticked off, ask the one question that matters: has the rest been paid?
function askPaid(t){
  const p = payInfo(t); if(!p || settled(t)) return;
  if(p.pay==='stages' && p.stages.some(x => !x.got)) return askStages(t, p);
  const due = p.budget ? `Still due on completion: <b>${money(p.left ?? p.budget, p.b)}</b>${p.eq!==null ? ` (≈ ${money(p.eq, other(p.b))})` : ''}.` : 'No budget was entered for this job.';
  dlg.innerHTML = `<form method="dialog" aria-labelledby="dlgt"><h3 id="dlgt">“${esc(t.title)}” is done. Is the payment in?</h3><p class="ask">${due}</p>
    ${expectField(t)}
    <div class="actions"><button class="main" value="paid">Payment received</button><button value="wait">Still waiting</button><button value="edit">Edit payment</button></div></form>`;
  dlg.returnValue = '';
  dlg.onclose = () => {
    const v = dlg.returnValue, cur = get(t.id);
    if(v==='paid' && cur) save(normPay({...cur, pay:'paid'}));
    else if(v==='wait' && cur) waitFor(cur);
    else if(v==='edit') editItem(t.id);
    else render();
  };
  noEnter();
  dlg.showModal();
}
// "Still waiting": remember when the client said they would pay, and the job shows under Waiting for payment until it does.
const expectField = t => `<div class="fields"><label><span>If still waiting: when will the client pay? (optional)</span><input type="date" name="expect" value="${esc(t.expect||'')}"></label></div>`;
const noEnter = () => dlg.querySelector('[name=expect]')?.addEventListener('keydown', e => { if(e.key==='Enter') e.preventDefault() });   // Enter must not pick "Payment received"
function waitFor(cur){
  const expect = dlg.querySelector('[name=expect]')?.value || '';
  if(expect!==(cur.expect||'') ? save({...cur, expect}) : (render(), true)) toast('It stays under Waiting for payment until it arrives.');
}
// A job paid in stages: delivering it usually releases one or more stages, so ask which ones arrived.
function askStages(t, p){
  const open = p.stages.filter(x => !x.got);
  dlg.innerHTML = `<form method="dialog" aria-labelledby="dlgt"><h3 id="dlgt">Which payments came in for “${esc(t.title)}”?</h3>
    <p class="ask">Still due: <b>${money(p.left, p.b)}</b>${p.eq!==null ? ` (≈ ${money(p.eq, other(p.b))})` : ''}. Tick what you have received.</p>
    <div class="stagepick">${open.map(x => `<label class="chk2"><input type="checkbox" value="${esc(x.id)}"> ${esc(x.label || 'Stage')} · ${money(x.amt, p.b)}</label>`).join('')}</div>
    ${expectField(t)}
    <div class="actions"><button class="main" value="save">Save what came in</button><button value="wait">Still waiting</button><button value="edit">Edit payment</button></div></form>`;
  dlg.returnValue = '';
  dlg.onclose = () => {
    const v = dlg.returnValue, cur = get(t.id);
    if(v==='save' && cur){
      const ids = new Set([...dlg.querySelectorAll('.stagepick input:checked')].map(x => x.value));
      save(normPay({...cur, plan:(cur.plan||[]).map(x => ids.has(x.id) ? {...x, got:true, on:today()} : x)}));
    }
    else if(v==='wait' && cur) waitFor(cur);
    else if(v==='edit') editItem(t.id);
    else render();
  };
  noEnter();
  dlg.showModal();
}
function setDone(o, done){
  const n = {...o, done, doneOn: done ? today() : null};
  save(n); if(done) askPaid(n);
}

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
      && typeof o.kind==='string' && (o.kind==='day' ? Array.isArray(o.blocks) : o.kind==='settings' ? typeof o.rem==='object' : Object.hasOwn(KINDS,o.kind));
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
  if(d.range){rep.range=d.range; rep.off=0; render()}
  if(d.rep){rep.off=Math.min(0, rep.off+ +d.rep); render()}
  if('another' in d){skip++; render()}
  if('idea' in d){ save({id:'idea-'+today()+'-'+skip, kind:'task', title:idea(), priority:'Low', date:today()}); toast('Added to today\'s tasks.') }
  if('starter' in d) saveMany(DEFAULTS);
  if(d.finish){ const o = get(d.finish); o.kind==='task' ? setDone(o, true) : setStatus(o, DONE[o.kind][0]) }
  if(d.hd){ const [id, dd] = d.hd.split('|'), h = get(id); if(h) tickHabit(h, dd, !(h.days||[]).includes(dd)) }
  if(d.gotpaid){ const o = get(d.gotpaid); if(o) o.kind==='task' ? markPaid(o) : setStatus(o, 'Received') }
  if(d.up) move(d.up,-1);
  if(d.down) move(d.down,1);
  if(d.later){const t=get(d.later); save({...t, date:addDays(t.date>today()?t.date:today(),1), moved:(t.moved||0)+1, order:null})}
  if('pull' in d) saveMany([...of('task').filter(t=>!t.done && t.date<today()), ...of('revision').filter(t=>!isDone(t) && t.date<today())].map(t=>({...t,date:today(),moved:(t.moved||0)+1})));
  if('shift' in d) shift();
  if(d.add){
    const k = KINDS[d.add], o = {id:uid(), kind:d.add};
    if(k.f.some(f=>f.n==='date')) o.date = tab==='Money' ? (month===today().slice(0,7) ? today() : month+'-01') : day;
    if(d.add==='goal') o.begin = today();
    form(k.f, o, n => save(normPay(n)), null, 'New '+ONE[d.add]);
  }
  if('addMoney' in d) addMoney();
  if(d.edit) editItem(d.edit);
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
  if('unlockBio' in d) unlockBio();
  if('lockBio' in d) enableBio();
  if('lockPin' in d) pinDialog();
  if('lockOff' in d && confirm('Turn off the app lock on this device?')){ saveLock(null); render() }
  if('lockForgot' in d){
    e.target.closest('.lockscreen').insertAdjacentHTML('beforeend', `<form id="forgot"><label><span>Account password for ${esc(session.user.email)}</span><input name="pw" type="password" autocomplete="current-password" required></label><button class="wide">Unlock and remove the lock</button></form>`);
    e.target.closest('button').remove(); app.querySelector('#forgot input').focus();
  }
  if('notifOn' in d) enableNotifs();
  if('notifOff' in d) disableNotifs();
  if('notifTest' in d) testNotif();
  if('sync' in d) sync();
  if('syncOut' in d && sb) sb.auth.signOut();
  if('install' in d && installEv){ installEv.prompt(); installEv = null; render() }
  if('reload' in d) location.reload();
});
app.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if(t.id==='day'){day = t.value || today(); render()}
  if(t.id==='restore') restore(t);
  if(d.rem) saveRem({[d.rem]: t.checked});
  if(d.quiet!==undefined){ const q = remCfg().quiet.slice(); q[+d.quiet] = t.value || q[+d.quiet]; saveRem({quiet:q}) }
  if(d.lockAfter!==undefined && lockCfg){ saveLock({...lockCfg, after:+t.value}); toast('Saved.') }
  if(d.tick) saveDay(blocks().map(x=>x.id===d.tick?{...x,done:t.checked}:x));
  if(d.habit){ const h = get(d.habit); if(h) tickHabit(h, day, t.checked) }
  if(d.gcheck){
    const [id, key] = d.gcheck.split('|'), g = get(id); if(!g) return;
    const paid = {...(g.paid||{})};
    if(t.checked) paid[key] = goalPlan(g).find(p => p.key===key)?.amt ?? (+g.each||0); else delete paid[key];
    const n = {...g, paid}, was = goalSaved(g) >= +g.target;
    if(save(n) && t.checked && !was && +g.target > 0 && goalSaved(n) >= +g.target) toast(`Goal reached: ${g.title}. Well done.`);
  }
  if(d.status) setStatus(get(d.status), t.value);
  if(d.check){const o=get(d.check); o.kind==='task' ? setDone(o, t.checked) : setStatus(o, DONE[o.kind][t.checked?0:1])}
});
app.addEventListener('toggle', e => { const k = e.target.dataset?.fold; if(k) e.target.open ? openFolds.add(k) : openFolds.delete(k) }, true);
app.addEventListener('submit', e => {
  if(e.target.id==='sync'){ e.preventDefault(); return signIn(e.target) }
  if(e.target.id==='pinform'){ e.preventDefault(); return tryPin(e.target) }
  if(e.target.id==='forgot'){
    e.preventDefault(); const f = e.target;
    return sb.auth.signInWithPassword({email:session.user.email, password:f.pw.value}).then(({error}) => {
      if(error) return lockMsg('That password is not right.');
      saveLock(null); unlock(); toast('Lock removed. Set it up again in Routine.');
    });
  }
  if(e.target.id!=='quick') return;
  e.preventDefault();
  const title = String(new FormData(e.target).get('title')).trim(); if(!title) return;
  const priority = e.submitter?.value || 'Normal', pay = String(new FormData(e.target).get('pay') || '');
  e.target.reset();
  const o = {id:uid(), kind:'task', title, priority, date:day, ...(pay && {pay})};
  pay ? form(KINDS.task.f, o, n => save(normPay(n)), null, 'New paid task') : save(o);   // paid work needs its budget first
});

/* ---------- app lock: fingerprint, face or phone screen lock, or a PIN. Per device. ---------- */
const LOCK_KEY = 'myday:lock';
let lockCfg = readJSON(LOCK_KEY, null), locked = !!lockCfg, hiddenAt = 0, lockBusy = false, bioOK = false;
const b64 = u => btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')), c => c.charCodeAt(0));
const rnd = n => crypto.getRandomValues(new Uint8Array(n));
const saveLock = c => { lockCfg = c; try { c ? localStorage.setItem(LOCK_KEY, JSON.stringify(c)) : localStorage.removeItem(LOCK_KEY) } catch {} };
const pinHash = async (pin, salt, iter) => b64(await crypto.subtle.deriveBits({name:'PBKDF2', hash:'SHA-256', salt, iterations:iter},
  await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']), 256));
const lockMsg = t => { const e = document.getElementById('lockmsg'); if(e) e.textContent = t };

function showLock(){
  const bio = !!lockCfg.cred, pin = !!lockCfg.pin;
  app.innerHTML = `<div class="login card lockscreen"><img class="logo" src="icon.svg" alt="" width="56" height="56"><h1>My Day is locked</h1>
    <p class="sub">${bio ? 'Use your fingerprint, face or phone screen lock.' : 'Enter your PIN to open it.'}</p>
    ${bio ? `<button class="main wide" data-unlock-bio>${ic('lock',18)}Unlock</button>` : ''}
    ${pin ? `<form id="pinform"><label><span>${bio ? 'Or enter your PIN' : 'PIN'}</span><input name="pin" type="password" inputmode="numeric" autocomplete="off" minlength="4" maxlength="12" required></label>
      <button class="${bio ? '' : 'main '}wide">Unlock with PIN</button></form>` : ''}
    <p class="msg" role="alert" id="lockmsg"></p>
    ${session ? `<button class="linkbtn" data-lock-forgot>Can't unlock? Use your account password</button>` : ''}</div>`;
}
function lock(){ if(!lockCfg) return; locked = true; if(dlg.open) dlg.close(); showLock(); if(lockCfg.cred) setTimeout(unlockBio, 250) }
function unlock(){ locked = false; hiddenAt = 0; render() }
async function unlockBio(){
  if(!lockCfg?.cred || lockBusy || !locked) return;
  lockBusy = true;
  try {
    await navigator.credentials.get({publicKey:{challenge:rnd(32), allowCredentials:[{type:'public-key', id:unb64(lockCfg.cred), transports:['internal']}], userVerification:'required', timeout:60000}});
    unlock();
  } catch(e) { lockMsg(e.name==='NotAllowedError' ? 'Not unlocked. Tap Unlock to try again.' : 'Could not unlock: '+errMsg(e)) }
  finally { lockBusy = false }
}
async function tryPin(f){
  const c = lockCfg, now = Date.now();
  if(c.until > now) return lockMsg(`Too many tries. Wait ${Math.ceil((c.until-now)/1000)} seconds.`);
  const ok = await pinHash(f.pin.value, unb64(c.pin.s), c.pin.i) === c.pin.h;
  if(ok){ saveLock({...c, fails:0, until:0}); return unlock() }
  const fails = (c.fails||0)+1; saveLock({...c, fails: fails>=5 ? 0 : fails, until: fails>=5 ? now+30000 : 0});
  f.pin.value = ''; lockMsg(fails>=5 ? 'Too many tries. Wait 30 seconds.' : 'Wrong PIN.');
}
async function enableBio(){
  try {
    const cred = await navigator.credentials.create({publicKey:{rp:{name:'My Day'}, user:{id:rnd(16), name:'my-day', displayName:'My Day'}, challenge:rnd(32),
      pubKeyCredParams:[{type:'public-key',alg:-7},{type:'public-key',alg:-257}],
      authenticatorSelection:{authenticatorAttachment:'platform', userVerification:'required', residentKey:'discouraged'}, timeout:60000}});
    saveLock({after:60, ...lockCfg, cred:b64(cred.rawId)}); toast('Locked with your phone security.'); render();
  } catch(e) { toast(e.name==='NotAllowedError' ? 'Cancelled.' : 'Could not set that up: '+errMsg(e), true) }
}
function pinDialog(){
  dlg.innerHTML = `<form method="dialog" aria-labelledby="dlgt"><h3 id="dlgt">${lockCfg?.pin ? 'Change PIN' : 'Set a PIN'}</h3>
    <div class="fields"><label><span>New PIN (4 to 12 digits)</span><input name="a" type="password" inputmode="numeric" pattern="[0-9]{4,12}" autocomplete="off" required></label>
    <label><span>Type it again</span><input name="b" type="password" inputmode="numeric" pattern="[0-9]{4,12}" autocomplete="off" required></label></div>
    <p class="msg" id="pinmsg" role="alert"></p><div class="actions"><button class="main" value="ok">Save PIN</button><button value="x" formnovalidate>Cancel</button></div></form>`;
  const f = dlg.querySelector('form'); dlg.returnValue = '';
  f.addEventListener('submit', async e => {
    if(e.submitter?.value!=='ok') return;
    e.preventDefault();
    if(f.a.value !== f.b.value) return f.querySelector('#pinmsg').textContent = 'The two PINs do not match.';
    const s = rnd(16); saveLock({after:60, ...lockCfg, pin:{s:b64(s), h:await pinHash(f.a.value, s, 150000), i:150000}, fails:0, until:0});
    dlg.close('done'); toast('PIN saved.');
  });
  dlg.onclose = () => render(); dlg.showModal();
}
const AFTER = [[0,'right away'],[60,'1 minute'],[300,'5 minutes'],[900,'15 minutes']];
function lockCard(){
  const c = lockCfg;
  return `<div class="card account" id="lockcard"><h3>App lock</h3>
    <p>${c ? 'On for this device.' + (c.cred ? ' Opens with your fingerprint, face or phone screen lock.' : '') + (c.pin ? ' A PIN is set.' : '')
      : 'Ask for your fingerprint, face, or phone screen lock (PIN, pattern or password) whenever the app opens. Set it up on each device you use.'}</p>
    <div class="btns">${bioOK ? `<button data-lock-bio>${ic('lock',18)}${c?.cred ? 'Set up again' : 'Use fingerprint or screen lock'}</button>` : ''}
      <button data-lock-pin>${c?.pin ? 'Change PIN' : 'Use a PIN'}</button>${c ? `<button class="danger" data-lock-off>Turn off</button>` : ''}</div>
    ${c ? `<label class="lockafter"><span>Lock again after the app has been away for</span><select data-lock-after aria-label="Lock after">${AFTER.map(([s,l])=>`<option value="${s}" ${(c.after??60)===s?'selected':''}>${l}</option>`).join('')}</select></label>` : ''}
    ${bioOK ? '' : '<p class="hint">Fingerprint or screen lock is not available in this browser, so use a PIN.</p>'}
    <p class="hint">This keeps someone who picks up your unlocked phone out of the app. It is not encryption, so keep your phone's own screen lock on too.</p></div>`;
}

/* ---------- reminders: nudges, several times, for anything you set and have not done ---------- */
// The plan below is rebuilt from your data every time, so finishing something cancels its remaining nudges.
const REM0 = {on:false, tasks:true, timetable:true, habits:true, money:true, quiet:['23:00','05:00']};
const remCfg = () => ({...REM0, ...(get('settings')?.rem || {})});
const saveRem = p => save({...(get('settings') || {id:'settings', kind:'settings'}), rem:{...remCfg(), ...p}});
const atMs = (d, hm) => new Date(d+'T'+hm+':00').getTime();
const inQuiet = (ms, [a,b]) => { const d = new Date(ms), m = d.getHours()*60+d.getMinutes(), x = mins(a), y = mins(b); return x<=y ? m>=x && m<y : m>=x || m<y };
const daysBetween = (a, b) => Math.round((new Date(b+'T12:00') - new Date(a+'T12:00'))/864e5);
const TASK_SLOTS = {Urgent:['09:00','12:00','15:00','18:00','21:00'], Normal:['10:00','15:00','19:00'], Low:['18:00']};
const OVERDUE_SLOTS = ['09:00','18:00'];
const DUE = {   // when to nudge about things with a due date: the day before, on the day (twice), then every day while overdue
  bill:    {cat:'money', open:x=>x.status!=='Paid',     pre:[['17:00']], on:['09:00','17:00'], over:'10:00', tab:'Money', say:'Bill'},
  payment: {cat:'money', open:x=>x.status!=='Received', pre:[],          on:['10:00'],         over:'10:00', tab:'Money', say:'Client payment'},
  revision:{cat:'tasks', open:x=>x.status!=='Sent',     pre:[['17:00']], on:['09:00','15:00'], over:'09:00', tab:'Today', say:'Revision'}
};
const list4 = l => l.slice(0,4).join(' · ') + (l.length>4 ? ` and ${l.length-4} more` : '');

function buildReminders({now=Date.now(), from=now-10*6e4, days=7}={}){
  const R = remCfg(), out = [], t0 = iso(new Date(now)), end = now + days*864e5, dates = daysIn(t0, addDays(t0, days));
  // explicit = a time you chose yourself, so quiet hours do not hide it
  const add = (key, at, title, body='', tab='Today', explicit=false) => {
    if(at < from || at > end || (!explicit && inQuiet(at, R.quiet))) return;
    out.push({key, at, title, body:String(body).slice(0,180), tab});
  };
  if(R.tasks){
    const open = of('task').filter(t => !t.done), timed = t => t.time && t.date >= t0;
    open.filter(timed).forEach(t => { const a = atMs(t.date, t.time);
      [[-30,'Coming up in 30 minutes'],[0,'Due now'],[30,'Still not done'],[120,'Still not done, 2 hours late']].forEach(([m,l],i) => add(`task-${t.id}-${i}`, a+m*6e4, `${l}: ${t.title}`, t.priority==='Urgent' ? 'Urgent' : '', 'Today', true)) });
    const plain = open.filter(t => !timed(t)), slots = [...new Set([...OVERDUE_SLOTS, ...Object.values(TASK_SLOTS).flat()])].sort();
    for(const d of dates) for(const s of slots){
      const l = plain.filter(t => t.date===d ? (TASK_SLOTS[t.priority] || TASK_SLOTS.Normal).includes(s) : t.date < d && OVERDUE_SLOTS.includes(s));
      if(!l.length) continue;
      const late = l.filter(t => t.date < d).length;
      add(`tasks-${d}-${s.slice(0,2)}`, atMs(d,s), l.length===1 ? `Not done yet: ${l[0].title}` : `${l.length} tasks not done yet`, list4(l.map(t=>t.title)) + (late ? ` (${late} overdue)` : ''));
    }
  }
  if(R.timetable) for(const d of [t0, addDays(t0,1)]) for(const b of blocksOf(d)){
    if(b.done || !b.start || !b.end) continue;
    const s = atMs(d, b.start); let e = atMs(d, b.end); if(e <= s) e += 864e5;
    add(`blk-${d}-${b.id}-s`, s, `Now: ${b.title}`, `${fmtTime(b.start)} to ${fmtTime(b.end)}`);
    add(`blk-${d}-${b.id}-e1`, e+15*6e4, `Did you finish ${b.title}?`, 'Tick it off in your timetable.');
    add(`blk-${d}-${b.id}-e2`, e+60*6e4, `Still not ticked: ${b.title}`, 'Tick it off or move on.');
  }
  if(R.habits) for(const d of [t0, addDays(t0,1)]){
    const left = of('habit').filter(h => !(h.days||[]).includes(d));
    left.filter(h => h.time).forEach(h => { const a = atMs(d, h.time);
      add(`hab-${h.id}-${d}-0`, a, `Time for ${h.title}`, '', 'Today', true); add(`hab-${h.id}-${d}-1`, a+30*6e4, `Still not done: ${h.title}`, '', 'Today', true) });
    const plain = left.filter(h => !h.time);
    if(plain.length) ['20:00','22:00'].forEach(s => add(`habits-${d}-${s.slice(0,2)}`, atMs(d,s), `${plain.length} habit${plain.length>1?'s':''} left today`, list4(plain.map(h=>h.title))));
  }
  for(const [kind, r] of Object.entries(DUE)) if(R[r.cat]) for(const x of of(kind)){
    if(!x.date || !r.open(x)) continue;
    const amt = x.amount ? ` (${x.currency} ${num(x.amount)})` : '', name = `${r.say}: ${x.title}${amt}`;
    for(const d of dates){
      if(r.pre.some(([s]) => d===addDays(x.date,-1))) r.pre.forEach(([s]) => add(`due-${x.id}-${d}-${s.slice(0,2)}`, atMs(d,s), name+' is due tomorrow', '', r.tab));
      if(d===x.date) r.on.forEach(s => add(`due-${x.id}-${d}-${s.slice(0,2)}`, atMs(d,s), name+' is due today', '', r.tab));
      if(d > x.date) add(`due-${x.id}-${d}-${r.over.slice(0,2)}`, atMs(d,r.over), name+' is overdue', 'Due '+fmtDate(x.date), r.tab);
    }
  }
  if(R.money) for(const t of of('task')){   // finished but not fully paid: ask again, daily for a week, then weekly
    if(!t.done || !t.pay || settled(t) || t.pay==='retainer') continue;
    const p = payInfo(t);
    for(const d of dates){ const n = daysBetween(t.doneOn || t0, d);
      if(n >= 1 && (n <= 7 || n % 7 === 0)) add(`pay-${t.id}-${d}`, atMs(d,'11:00'), `Waiting for payment: ${t.title}`, p.budget ? `${money(p.left ?? p.budget, p.b)} still due` : '', 'Money') }
  }
  return out.sort((x,y) => x.at - y.at);
}

/* ---- showing them on this device (while the app is open) ---- */
const FIRED = 'myday:fired';
const notifOK = () => 'Notification' in window && Notification.permission==='granted' && remCfg().on;
async function show(r){
  const o = {body:r.body, tag:r.key, icon:'icon-192.png', badge:'icon-192.png', data:{tab:r.tab}};
  try { const reg = await navigator.serviceWorker?.ready; if(reg) return await reg.showNotification(r.title, o) } catch {}
  try { new Notification(r.title, o) } catch {}
}
function tickReminders(now=Date.now()){
  if(!notifOK()) return;
  const fired = readJSON(FIRED, {});
  const due = buildReminders({now}).filter(r => r.at <= now && !fired[r.key]).slice(0, 6);
  if(!due.length) return;
  due.forEach(r => { fired[r.key] = r.at; show(r) });
  Object.keys(fired).forEach(k => { if(now - fired[k] > 3*864e5) delete fired[k] });
  try { localStorage.setItem(FIRED, JSON.stringify(fired)) } catch {}
}

/* ---- reaching a closed phone: background push through your Supabase project (optional) ---- */
let pushState = 'off', remoteState = 'unknown', lastSig = null;
async function pushSub(){
  if(!(sb && session && CFG.vapidKey && 'PushManager' in window && notifOK())) return 'off';
  try {
    const reg = await navigator.serviceWorker.ready, key = unb64(CFG.vapidKey);
    let s = await reg.pushManager.getSubscription();
    if(s){ const k = new Uint8Array(s.options.applicationServerKey || []); if(k.length!==key.length || k.some((v,i) => v!==key[i])){ await s.unsubscribe(); s = null } }
    s = s || await reg.pushManager.subscribe({userVisibleOnly:true, applicationServerKey:key});
    const j = s.toJSON(), {error} = await sb.from('push_subs').upsert({user_id:session.user.id, endpoint:j.endpoint, sub:j}, {onConflict:'user_id,endpoint'});
    if(error) throw error;
    return 'ok';
  } catch(e) { return 'err:' + errMsg(e) }
}
// Send the coming week's plan to the server; it delivers each one at its time, so it also works with the app closed.
async function scheduleRemote(){
  if(!sb || !session) return;
  const now = Date.now(), list = remCfg().on ? buildReminders({now, from:now-10*6e4}).slice(0,250) : [];
  const sig = list.filter(r => r.at > now).map(r => [r.key, r.at, r.title, r.body].join('|')).join('\n');
  if(sig === lastSig) return;
  const {error} = await sb.rpc('replace_reminders', {rows:list});
  if(error){ remoteState = /replace_reminders|schema cache|PGRST202|does not exist/i.test(errMsg(error)+(error.code||'')) ? 'missing' : 'error'; return }
  lastSig = sig; remoteState = 'ok';
}
async function enableNotifs(){
  if(!('Notification' in window)) return toast('This browser cannot show notifications.', true);
  const p = await Notification.requestPermission();
  if(p!=='granted') return toast(p==='denied' ? 'Notifications are blocked. Allow them for this site in your browser settings.' : 'Notifications were not allowed.', true);
  saveRem({on:true}); pushState = await pushSub(); softRender(); tickReminders(); toast('Notifications are on.');
}
async function disableNotifs(){
  saveRem({on:false});
  try { const s = await (await navigator.serviceWorker?.ready)?.pushManager?.getSubscription();
    if(s){ const ep = s.endpoint; await s.unsubscribe(); if(sb && session) await sb.from('push_subs').delete().eq('endpoint', ep) } } catch {}
  pushState = 'off'; render();
}
async function testNotif(){
  await show({title:'My Day test', body:'Notifications work on this device.', key:'test-here', tab:'Routine'});
  if(sb && session && pushState==='ok' && remoteState!=='missing'){
    const {error} = await sb.from('reminders').upsert({key:'test-'+Date.now(), at:Date.now(), title:'My Day test, from the server', body:'Background alerts work, even with the app closed.', tab:'Routine'}, {onConflict:'user_id,key'});
    return toast(error ? 'Server test failed: '+errMsg(error) : 'Sent. A second one arrives from the server within a minute.', !!error);
  }
  toast('Test sent.');
}
function notifCard(){
  const R = remCfg(), supported = 'Notification' in window, perm = supported ? Notification.permission : 'unsupported';
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !navigator.standalone;
  let body;
  if(!supported || ios) body = `<p>${ios ? 'On iPhone, first add this app to your Home Screen (Share, then Add to Home Screen) and open it from there. Then come back here.' : 'This browser cannot show notifications.'}</p>`;
  else if(perm==='denied') body = '<p>Notifications are blocked for this site. Allow them in your browser or phone settings, then reload.</p>';
  else if(!R.on || perm!=='granted') body = `<p>Get reminders, several times, for anything you set and have not done. ${R.on ? 'They are on for your account, but this device has not allowed them yet.' : ''}</p>
    <div class="btns"><button class="main" data-notif-on>${ic('bell',18)}Turn on notifications</button></div>`;
  else {
    const bg = session && remoteState==='missing' ? 'Server part not set up yet: run the latest schema.sql in Supabase, then reload. Until then alerts only arrive while the app is open.'
      : !(CFG.vapidKey && session) ? 'While the app is open, in the background or installed. For alerts when it is fully closed, set up background alerts (see the README).'
      : pushState==='ok' ? 'Background alerts are on: they also arrive when the app is closed.'
      : pushState.startsWith('err') ? 'Background alerts could not start here: '+esc(pushState.slice(4)) : 'Background alerts are starting…';
    const chk = (k, l) => `<label class="chk2"><input type="checkbox" data-rem="${k}" ${R[k]?'checked':''}>${l}</label>`;
    body = `<p>On for this device. ${bg}</p>
      <div class="chks">${chk('tasks','Tasks and revisions')}${chk('timetable','Timetable')}${chk('habits','Habits')}${chk('money','Bills and payments')}</div>
      <div class="quiet"><span>Quiet hours</span><input type="time" data-quiet="0" value="${R.quiet[0]}" aria-label="Quiet from"><span>to</span><input type="time" data-quiet="1" value="${R.quiet[1]}" aria-label="Quiet until"></div>
      <div class="btns"><button data-notif-test>Send a test</button><button class="danger" data-notif-off>Turn off</button></div>
      <details class="fold"><summary>What you will get</summary><ul class="hint rules"><li>Tasks: several nudges through the day until done (Urgent more often). Tasks with a time: 30 minutes before, at the time, then 30 minutes and 2 hours after. Overdue: every morning and evening.</li>
      <li>Timetable: when a block starts, and twice after it ends if you have not ticked it.</li><li>Habits: at the time you set on the habit, again 30 minutes later, plus an evening check at 8 and 10 pm.</li>
      <li>Bills, client payments, revisions: the day before, on the day, then every day while overdue. Finished jobs that are not paid: daily for a week, then weekly.</li>
      <li>Quiet hours silence the automatic nudges. Times you choose yourself are never silenced.</li></ul></details>`;
  }
  return `<div class="card account" id="notif"><h3>Notifications</h3>${body}</div>`;
}

/* ---------- start ---------- */
loadState();
try {   // first run only: start with the default habits. Deleting them later never brings them back.
  if(!localStorage.getItem('myday:seeded')){ localStorage.setItem('myday:seeded','1'); if(!items.length){ items = DEFAULTS.map(asSeed); write() } }
} catch {}
{ const q = new URLSearchParams(location.search).get('tab'); if(q && Object.hasOwn(VIEWS, q)) tab = q }
navigator.serviceWorker?.addEventListener('message', e => { const q = e.data?.tab; if(q && Object.hasOwn(VIEWS, q) && !locked){ tab = q; render() } });
render(); ensureRetainers();
tickReminders(); setInterval(tickReminders, 20000);
if(locked && lockCfg.cred) setTimeout(unlockBio, 400);
if(window.PublicKeyCredential?.isUserVerifyingPlatformAuthenticatorAvailable) PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable().then(v => { bioOK = v; softRender() }).catch(()=>{});
initSync();
ensureRate().then(r => { if(r && !dlg.open) softRender() });   // keeps the PKR/USD rate fresh when online, and redraws the totals once it is known
navigator.storage?.persist?.();   // ask the browser not to clear this data when space runs low

addEventListener('storage', e => { if((e.key===KEY || e.key===META) && !dlg.open){ loadState(); render() } });   // another tab changed it
// The day changes at 12:00 am on this device's clock. If the app was left open past midnight, move "today" along.
let lastToday = today();
function rollover(){
  const t = today(); if(t===lastToday) return;
  if(day===lastToday) day = t;
  if(month===lastToday.slice(0,7)) month = t.slice(0,7);
  lastToday = t; ensureRetainers(); render();
}
setInterval(()=>{ rollover(); if(tab==='Today' && !dlg.open && !document.activeElement?.matches('input,select')) render() }, 60000);
setInterval(sync, 5*60000);
document.addEventListener('visibilitychange', () => {
  if(document.hidden){ hiddenAt = Date.now(); return }
  if(lockCfg && !locked && hiddenAt && Date.now()-hiddenAt >= (lockCfg.after ?? 60)*1000) lock();
  rollover(); sync(); tickReminders();
});
addEventListener('online', sync);
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEv = e; if(tab==='Routine') render() });
if('serviceWorker' in navigator && (location.protocol==='https:' || location.hostname==='localhost'))
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(()=>{}));
