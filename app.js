{
const P = Plan, $ = (s, r = document) => r.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => '&#' + c.charCodeAt(0) + ';');
const today = () => P.iso(new Date());
const num = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : null; };
const round = (n, d = 1) => +n.toFixed(d);
const fmtD = (s, o = { weekday: 'short', day: 'numeric', month: 'short' }) => P.toDate(s).toLocaleDateString(undefined, o);
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const KINDS = ['Basketball', 'Gym', 'Jump session', 'Run', 'Bike', 'Swim', 'Mobility', 'Other'];
const RIM = 304.8;
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } } };

/* ---------- data ---------- */
let docs = {}, ready = false, col = null, S = {};
function derive() {
  const all = Object.entries(docs).map(([id, d]) => ({ ...d, id }));
  const by = (k) => all.filter((d) => d.kind === k);
  const moves = {}; by('move').forEach((m) => (moves[m.sid] = m));
  const logs = by('log').sort((a, b) => (a.date === b.date ? b.at - a.at : a.date < b.date ? 1 : -1));
  const tests = by('test').sort((a, b) => (a.date === b.date ? a.at - b.at : a.date < b.date ? -1 : 1));
  const set = docs.settings, done = {};
  logs.forEach((l) => { if (l.sid) done[l.sid] = l; });
  const plan = set ? P.schedule(set, moves) : [], t = today();
  plan.forEach((s) => { s.log = done[s.sid]; s.state = s.log ? 'done' : s.skip ? 'skipped' : s.date < t ? 'missed' : 'planned'; if (s.log) s.date = s.log.date; });
  S = { set, moves, logs, tests, plan, week: set ? P.weekAt(set, t) : 0 };
}
const timeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no({ code: 'timeout' }), ms))]);
async function put(id, data) { // data null = delete
  if (!ready) throw { code: 'loading' };
  if (col) await timeout(data ? col.doc(id).set(data) : col.doc(id).delete(), 12000);
  const next = { ...docs }; if (data) next[id] = data; else delete next[id];
  if (!col && !store.set('dunk-data', next)) throw { code: 'storage' };
  docs = next; derive(); render();
}
const why = (e) => ({ timeout: 'No confirmation yet. Check your signal, then try again.', loading: 'Your training is still loading. Try again in a moment.', quota_exceeded: 'Storage is full, so this was not saved.' }[e && e.code] || 'Not saved. Check your connection and try again.');
async function tryPut(id, data, msg, undo) { try { await put(id, data); if (msg) toast(msg, undo); return true; } catch (e) { toast(why(e)); return false; } }
const notice = (t) => { $('#notice').hidden = !t; $('#notice').textContent = t || ''; };
function goLocal(msg) { docs = store.get('dunk-data') || {}; ready = true; notice(msg); derive(); render(); }
async function connect() {
  if (!window.claude || !claude.use) return goLocal('');
  const slow = setTimeout(() => notice('Still connecting to your saved training. Check your signal.'), 10000);
  let db, uid;
  try { const [d, u] = await Promise.all([claude.use('db'), claude.use('user')]); db = d; uid = u && await u.id(); } catch {}
  if (!db || !uid) { clearTimeout(slow); return goLocal('Account storage is not available here, so entries stay in this browser only.'); }
  col = db.collection('data/users/' + uid);
  col.onSnapshot((snap) => {
    const next = {}; snap.docs.forEach((d) => (next[d.id] = d.data()));
    if (snap.metadata.fromCache && !snap.docs.length && !ready) return;
    docs = next;
    if (!snap.metadata.fromCache) { ready = true; clearTimeout(slow); notice(''); }
    derive(); render();
  }, () => { clearTimeout(slow); notice('Lost the connection to your saved training. Reopen the page to reconnect.'); });
}

/* ---------- units ---------- */
const imp = () => (S.set ? S.set.len === 'in' : /-US$/.test(navigator.language || ''));
const lb = () => (S.set ? S.set.wt === 'lb' : /-US$/.test(navigator.language || ''));
function hgt(cm) { if (!imp()) return Math.round(cm) + ' cm'; let i = Math.round(cm / 2.54 * 2) / 2; return Math.floor(i / 12) + '′' + round(i % 12) + '″'; }
const gap = (cm) => (imp() ? round(cm / 2.54) + ' in' : Math.round(cm) + ' cm');
const wt = (kg) => (lb() ? round(kg * 2.20462, 0) + ' lb' : round(kg) + ' kg');
const inLen = (cm, i = imp()) => (cm == null ? '' : i ? Math.floor(round(cm / 2.54) / 12) + "'" + round(round(cm / 2.54) % 12) : String(round(cm)));
const inWt = (kg, l = lb()) => (kg == null ? '' : String(l ? round(kg * 2.20462) : round(kg)));
function outLen(v, i = imp()) {
  v = String(v ?? '').trim(); if (!v) return null;
  if (!i) return num(v);
  const m = v.match(/^(\d{1,2})\s*(?:['′’]|ft|-|\s)\s*(\d+(?:[.,]\d+)?)?\s*(?:["″”]|in)?$/i);
  const n = m ? +m[1] * 12 + (num(m[2]) || 0) : num(v); return n == null ? null : n * 2.54;
}
const outWt = (v, l = lb()) => { const n = num(v); return n == null ? null : l ? n / 2.20462 : n; };
const lenHint = (i = imp()) => (i ? "feet and inches, like 7'10" : 'cm');
const goal = () => RIM + (S.set ? S.set.clear : 15);
const best = () => S.tests.reduce((b, t) => (t.touch && (!b || t.touch > b.touch) ? t : b), null);

/* ---------- views ---------- */
let ui = { tab: 'today', day: null, month: null, q: '', cat: 'All', range: 0, metric: 'touch', lift: null, more: 20 }, sheet = null;
const ICON = {
  today: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18M6 5.500c3.500 4 3.500 9 0 13M18 5.500c-3.500 4-3.500 9 0 13"/>',
  plan: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 2v5M16 2v5"/>', log: '<path d="M12 5v14M5 12h14"/>',
  progress: '<path d="M3 3v18h18M7 15l4-4 3 3 6-7"/>', moves: '<path d="M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12"/>' };
const svgI = (p) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const CHECK = svgI('<path d="M5 13l4 4L19 7"/>');
const STATE = { done: 'Done', planned: 'Planned', missed: 'Not done', skipped: 'Skipped', extra: 'Extra' };
const mk = (s) => `<i class="mk ${s}" role="img" aria-label="${STATE[s] || ''}"></i>`;
const sess = (s) => P.session(s.slot, s.wk);
const li = (s, end) => `<li><button class="item" data-act="session" data-id="${s.sid}">${mk(s.state)}<span>${esc(sess(s).title)}${sess(s).test ? ' + jump test' : ''}<small>${s.log ? s.log.mins + ' min' : 'About ' + sess(s).min + ' min'}, week ${s.wk}</small></span><span class="end">${end}</span></button></li>`;
const logLi = (l, end) => `<li><button class="item" data-act="editlog" data-id="${esc(l.id)}">${mk(l.sid ? 'done' : 'extra')}<span>${esc(l.title)}<small>${esc(l.mins)} min${l.rpe ? ', effort ' + esc(l.rpe) + '/10' : ''}</small></span><span class="end">${end}</span></button></li>`;
const pres = (i) => `${i.sets} × ${i.reps}${P.EX[i.ex].unit === 's' ? ' s' : ''}${i.side ? ' each side' : ''}`;

function hero() {
  const b = best(), g = goal(), h = b ? b.touch : null, W = Math.min(innerWidth, 720) - 32, H = 290;
  const lo = Math.min(h || 278, 282) - 28, hi = Math.max(g, h || 0) + 14, y = (c) => H - (c - lo) / (hi - lo) * H, k = H / (hi - lo);
  const t = h || 278, hx = W * 0.25, f = Math.min(1, 1.05 * k / 3), ry = y(RIM), bx = W + 8, rx = bx - 60 * k;
  const title = !S.set ? 'Your year to a first dunk' : !b ? 'First, find your touch height' : h >= g ? 'You are at dunking height' : `${gap(g - h)} to dunking height`;
  const sub = !S.set ? '52 weeks of strength, jumping and tendon work, fitted to your week.' : !b ? 'Jump, tap a wall with chalky fingers and measure the mark.' : h >= g ? 'Now it is timing and ball control. Go and dunk one.' : `Best touch ${hgt(h)}, on ${fmtD(b.date, { day: 'numeric', month: 'long' })}.`;
  const fingers = [[-21, 17], [-8, 3], [6, 0], [19, 8]].map(([x, d]) => `M${hx + x * f} ${y(t) + (58 + d * .3) * f}V${y(t) + (6 + d) * f}`).join('');
  const net = [0, 1, 2, 3, 4].map((i) => { const a = rx + i * 45 * k / 4, c = rx + (9 + i * 6.75) * k; return `M${a} ${ry}L${c} ${ry + 42 * k}`; }).join('') + [.33, .66, 1].map((q) => `M${rx + 9 * k * q} ${ry + 42 * k * q}H${rx + (45 - 9 * q) * k}`).join('');
  return `<div class="hero"><div><h1>${esc(title)}</h1><p>${esc(sub)}</p>
  <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Hoop with rim at ${hgt(RIM)}, dunk target at ${hgt(g)}${h ? ', best touch at ' + hgt(h) : ''}">
  <path d="M${bx - 14 * k} ${y(RIM - 15)}V-10H${bx + 10}V${y(RIM - 15)}Z" fill="#fff"/><path d="M${bx - 9 * k} ${y(RIM - 15)}V-10H${bx + 10}V${y(RIM - 15)}Z" fill="#f3cdbb"/>
  <path d="${net}" stroke="#fff" stroke-width="1.500" fill="none" opacity=".85"/><path d="M${rx} ${ry}H${bx - 14 * k}" stroke="#2a1410" stroke-width="7" stroke-linecap="round"/>
  <path d="M0 ${y(g)}H${W}" stroke="#fff" stroke-width="1.500" stroke-dasharray="6 4"/><text x="0" y="${y(g) - 7}">Dunk target ${hgt(g)}</text>
  <g stroke="#2a1410" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${fingers}" stroke-width="${11 * f}"/><path d="M${hx - 38 * f} ${y(t) + 66 * f}L${hx - 18 * f} ${y(t) + 92 * f}" stroke-width="${12 * f}"/><path d="M${hx - 12 * f} ${y(t) + 74 * f}H${hx + 11 * f}V${y(t) + 92 * f}H${hx - 10 * f}Z" fill="#2a1410" stroke-width="${26 * f}"/><path d="M${hx} ${y(t) + 100 * f}L${hx - 6 * f} ${H + 40}" stroke-width="${34 * f}"/></g>
  <text x="${rx}" y="${ry - 11}">Rim ${hgt(RIM)}</text>
  ${h ? `<text x="0" y="${Math.min(H - 30, y(t) + 128 * f)}">Best<tspan x="0" dy="18">${hgt(h)}</tspan></text>` : ''}</svg></div></div>`;
}

const V = {
  today() {
    if (!ready && !S.set) return `<p class="pad">Loading your training…</p>`;
    if (!S.set) return hero() + `<div class="wrap"><section class="stack"><h2>Set up your plan</h2><p>Choose a start date and training days, then add your standing reach. It takes about a minute.</p><button class="btn wide" data-act="settings">Set up my plan</button></section>
      <section><h2>How the year works</h2><ul class="list" style="margin-top:12px">${P.PHASES.map((p) => `<li class="phase"><h3>${p.n}</h3><span class="mute">Weeks ${p.from} to ${p.to}</span><small>${p.focus}</small></li>`).join('')}</ul></section></div>`;
    const t = today(), now = S.plan.filter((s) => s.date === t && s.state !== 'skipped'), next = S.plan.filter((s) => s.state === 'planned' && s.date > t).slice(0, 4);
    const extra = S.logs.filter((l) => l.date === t && !l.sid), missed = S.plan.filter((s) => s.state === 'missed' && P.daysBetween(s.date, t) < 7);
    const dr = !sheet && store.get('dunk-draft'), wk = S.week, ph = wk && P.PHASES[P.phaseOf(wk)];
    const lastTest = S.tests.at(-1), due = now.some((s) => sess(s).test);
    return hero() + `<div class="wrap">
      ${dr ? `<section class="empty row sp"><span>Unsaved workout: <b>${esc(dr.draft.title)}</b></span><span class="row"><button class="txt" data-act="resume">Resume</button><button class="txt bad" data-act="discard">Discard</button></span></section>` : ''}
      <section><h2>${now.length ? 'Today' : extra.length ? 'Logged today' : 'Rest day'}</h2><p class="mute">${ph ? `${ph.n} phase, week ${wk} of 52` : `Your plan starts ${fmtD(S.set.start)}`}</p>
      ${now.map((s) => { const x = sess(s); return `<div class="stack" style="margin-top:16px"><div class="row sp"><h3>${mk(s.state)} ${esc(x.title)}</h3><span class="mute">${s.log ? 'Done' : 'About ' + x.min + ' min'}</span></div>
        ${s.log ? `<button class="btn alt wide" data-act="editlog" data-id="${esc(s.log.id)}">View or edit log</button>` : `<ul class="list">${x.items.map(exLi).join('')}</ul><button class="btn wide" data-act="start" data-id="${s.sid}">Start workout</button><button class="txt" data-act="session" data-id="${s.sid}">Move or skip this session</button>`}</div>`; }).join('')}
      ${!now.length && !extra.length ? '<p style="margin-top:10px">Nothing is scheduled. Played or trained anyway? Log it so it counts.</p>' : ''}
      ${extra.length ? `<ul class="list" style="margin-top:12px">${extra.map((l) => logLi(l, 'Extra')).join('')}</ul>` : ''}
      <div class="g2" style="margin-top:14px"><button class="btn alt" data-act="extra">Log extra workout</button><button class="btn alt" data-act="test">${due ? 'Jump test due' : 'Log jump test'}</button></div>
      ${!lastTest ? '<p class="mute" style="margin-top:10px">A first jump test gives your charts a starting point.</p>' : ''}</section>
      ${missed.length ? `<section><h2>Not done this past week</h2><ul class="list" style="margin-top:10px">${missed.map((s) => li(s, fmtD(s.date))).join('')}</ul></section>` : ''}
      ${next.length ? `<section><h2>Coming up</h2><ul class="list" style="margin-top:10px">${next.map((s) => li(s, fmtD(s.date))).join('')}</ul></section>` : ''}</div>`;
  },
  plan() {
    if (!S.set) return needSetup('Your calendar appears once you set a start date.');
    const t = today(); ui.day ||= t; ui.month ||= ui.day.slice(0, 7);
    const first = ui.month + '-01', from = P.addDays(first, -P.dow(first)), dim = new Date(+ui.month.slice(0, 4), +ui.month.slice(5), 0).getDate();
    const cells = Math.ceil((P.dow(first) + dim) / 7) * 7, byDay = {};
    S.plan.forEach((s) => (byDay[s.date] ||= []).push(s.state)); S.logs.filter((l) => !l.sid).forEach((l) => (byDay[l.date] ||= []).push('extra'));
    const ss = S.plan.filter((s) => s.date === ui.day), ls = S.logs.filter((l) => !l.sid && l.date === ui.day), wk = P.weekAt(S.set, ui.day);
    return `<div class="wrap"><section><div class="row sp"><button class="btn alt" data-act="month" data-n="-1" aria-label="Previous month">‹</button><h1 style="font-size:30px">${esc(fmtD(first, { month: 'long', year: 'numeric' }))}</h1><button class="btn alt" data-act="month" data-n="1" aria-label="Next month">›</button></div>
      <div class="cal" style="margin-top:12px">${DAYS.map((d) => `<span>${d.slice(0, 3)}</span>`).join('')}${Array.from({ length: cells }, (_, i) => { const d = P.addDays(from, i), m = byDay[d] || []; return `<button data-act="day" data-id="${d}" aria-pressed="${d === ui.day}" aria-label="${esc(fmtD(d))}${m.length ? ', ' + m.map((x) => STATE[x]).join(', ') : ''}" class="${d.slice(0, 7) !== ui.month ? 'out' : ''} ${d === t ? 'today' : ''}">${+d.slice(8)}<em>${m.slice(0, 3).map((x) => `<i class="mk ${x}"></i>`).join('')}</em></button>`; }).join('')}</div>
      <div class="key">${Object.keys(STATE).map((s) => `<span><i class="mk ${s}"></i>${STATE[s]}</span>`).join('')}</div></section>
      <section><div class="row sp"><h2>${esc(fmtD(ui.day, { weekday: 'long', day: 'numeric', month: 'long' }))}</h2>${ui.day !== t ? '<button class="txt" data-act="gotoday">Today</button>' : ''}</div><p class="mute">${wk && ui.day < P.addDays(P.weekStart(S.set, 52), 7) ? `${P.PHASES[P.phaseOf(wk)].n} phase, week ${wk}` : 'Outside your plan'}</p>
      ${ss.length + ls.length ? `<ul class="list" style="margin-top:10px">${ss.map((s) => li(s, STATE[s.state])).join('')}${ls.map((l) => logLi(l, 'Extra')).join('')}</ul>` : '<p style="margin-top:10px">Nothing on this day.</p>'}
      ${ui.day <= t ? '<button class="btn alt wide" style="margin-top:12px" data-act="extra" data-day="1">Log an extra workout on this day</button>' : ''}</section>
      <section class="stack"><h2>Change the schedule</h2><p>Tap a session to move or skip it. For bigger changes:</p><div class="g2"><button class="btn alt" data-act="settings">Training days</button><button class="btn alt" data-act="push">Pause for a week</button></div><p class="mute">Pausing moves every session from today onward back seven days. Use it for illness, travel or a niggle.${S.set.shifts.length ? ` Paused ${S.set.shifts.length} time${S.set.shifts.length > 1 ? 's' : ''} so far.` : ''}</p>${S.set.shifts.length ? '<button class="txt" data-act="unpush">Undo the last pause</button>' : ''}</section>
      <section><h2>The 52 weeks</h2><div class="phases" role="img" aria-label="Week ${S.week} of 52">${P.PHASES.map((p) => { const n = p.to - p.from + 1; return `<i style="flex:${n}"><b style="width:${Math.max(0, Math.min(1, (S.week - p.from + 1) / n)) * 100}%"></b></i>`; }).join('')}</div>
      <ul class="list">${P.PHASES.map((p) => `<li class="phase ${S.week >= p.from && S.week <= p.to ? 'now' : ''}"><h3>${p.n}</h3><span class="mute">${esc(fmtD(P.weekStart(S.set, p.from), { day: 'numeric', month: 'short', year: 'numeric' }))}, ${p.to - p.from + 1} weeks</span><small>${p.focus}</small></li>`).join('')}</ul></section></div>`;
  },
  progress() {
    if (!S.set) return needSetup('Charts appear once your plan is set up and you log training.');
    const t = today(), from = ui.range ? P.addDays(t, -ui.range) : '0', b = best(), first = S.tests.find((x) => x.touch);
    const due = S.plan.filter((s) => s.date >= from && (s.date < t || s.log)), dn = due.filter((s) => s.log).length;
    const lifts = liftSeries(from), names = Object.keys(lifts).sort((a, c) => P.LIST.indexOf(P.EX[a]) - P.LIST.indexOf(P.EX[c]));
    if (!lifts[ui.lift]) ui.lift = names[0] || null;
    const logs = S.logs.filter((l) => l.date >= from), title = !b ? 'Log a jump test to see your progress' : b.touch > first.touch ? `Up ${gap(b.touch - first.touch)} since your first test` : `Starting point: ${hgt(b.touch)}`;
    return `<div class="wrap"><section><h1>${esc(title)}</h1><div class="seg" style="margin-top:16px" role="group" aria-label="Time range">${[[90, '3 months'], [182, '6 months'], [0, 'All']].map(([n, l]) => `<button data-act="range" data-n="${n}" aria-pressed="${ui.range === n}">${l}</button>`).join('')}</div>
      <div class="tiles"><div><b class="big">${b && S.set.reach ? gap(b.touch - S.set.reach) : '–'}</b><small>best running jump</small></div><div><b class="big">${due.length ? Math.round(dn / due.length * 100) + '%' : '–'}</b><small>${due.length ? `${dn} of ${due.length} sessions done` : 'sessions done'}</small></div><div><b class="big">${round(logs.reduce((a, l) => a + (l.mins || 0), 0) / 60, 0)} h</b><small>trained in ${logs.length} workout${logs.length === 1 ? '' : 's'}</small></div></div></section>
      <section><div class="row sp"><h2>Jump and body</h2><button class="txt" data-act="test">Log jump test</button></div><select id="metric" data-ui="metric" aria-label="Measurement">${Object.entries(METRIC).map(([k, m]) => `<option value="${k}" ${ui.metric === k ? 'selected' : ''}>${m.n}</option>`).join('')}</select><div class="chart" id="c1"></div></section>
      <section><h2>Training time each week</h2><div class="key"><span><i class="mk done" style="border-radius:3px"></i>Scheduled</span><span><i class="mk extra"></i>Extra</span></div><div class="chart" id="c2"></div></section>
      <section><h2>Estimated strength</h2>${names.length ? `<select id="lift" data-ui="lift" aria-label="Lift">${names.map((n) => `<option value="${esc(n)}" ${n === ui.lift ? 'selected' : ''}>${esc(P.EX[n].name)}</option>`).join('')}</select>` : ''}<div class="chart" id="c3"></div><p class="mute" style="font-size:14px">Best set of the day, converted to an estimated one-rep maximum.</p></section>
      <section><h2>Plan completed by phase</h2><div style="margin-top:8px">${P.PHASES.map((p, i) => { const a = S.plan.filter((s) => P.phaseOf(s.wk) === i), d = a.filter((s) => s.log).length; return `<div class="meter"><span>${p.n}</span><i><b style="width:${a.length ? d / a.length * 100 : 0}%"></b></i><span>${d} / ${a.length}</span></div>`; }).join('')}</div></section>
      ${S.tests.length ? `<section><h2>Jump tests</h2><ul class="list" style="margin-top:10px">${[...S.tests].reverse().slice(0, ui.more).map((x) => `<li><button class="item" data-act="edittest" data-id="${esc(x.id)}">${mk('done')}<span>${x.touch ? hgt(x.touch) + ' running' : 'Test'}<small>${[x.stand && hgt(x.stand) + ' standing', x.weight && wt(x.weight)].filter(Boolean).join(', ')}</small></span><span class="end">${esc(fmtD(x.date))}</span></button></li>`).join('')}</ul></section>` : ''}
      <section><h2>Workout history</h2>${S.logs.length ? `<ul class="list" style="margin-top:10px">${S.logs.slice(0, ui.more).map((l) => logLi(l, esc(fmtD(l.date)))).join('')}</ul>${S.logs.length > ui.more ? '<button class="txt" data-act="more">Show more</button>' : ''}` : '<p class="empty">Workouts you log appear here, and you can edit them any time.</p>'}</section></div>`;
  },
  moves() {
    return `<div class="wrap"><h1>Exercises</h1><input id="q" type="search" placeholder="Search exercises" aria-label="Search exercises" value="${esc(ui.q)}" style="margin-top:14px"><div class="chips" role="group" aria-label="Category">${['All', ...new Set(P.LIST.map((e) => e.cat))].map((c) => `<button data-act="cat" data-id="${c}" aria-pressed="${c === ui.cat}">${c}</button>`).join('')}</div><div id="exlist" style="margin-top:12px">${exList()}</div></div>`;
  },
};
const needSetup = (t) => `<div class="wrap stack"><h1>Set up your plan first</h1><p>${t}</p><button class="btn" data-act="settings">Set up my plan</button></div>`;
const exLi = (i) => `<li><button class="item" data-act="ex" data-id="${i.ex}"><span hidden></span><span>${P.EX[i.ex].name}</span><span class="end">${pres(i)}</span></button></li>`;
function exList() {
  const q = ui.q.trim().toLowerCase(), l = P.LIST.filter((e) => (ui.cat === 'All' || e.cat === ui.cat) && (e.name + e.cat + e.equip + e.why).toLowerCase().includes(q));
  return l.length ? `<ul class="list">${l.map((e) => `<li><button class="item" data-act="ex" data-id="${e.id}"><span hidden></span><span>${e.name}<small>${e.equip}</small></span><span class="end">${e.cat}</span></button></li>`).join('')}</ul>` : '<p class="empty">No exercise matches. Try another word or category.</p>';
}
function render() {
  const y = scrollY, a = document.activeElement, keep = a && a.id === 'q' ? a.selectionStart : null;
  $('#view').innerHTML = V[ui.tab]();
  $('#tabs').innerHTML = [['today', 'Today'], ['plan', 'Plan'], ['log', 'Log'], ['progress', 'Progress'], ['moves', 'Exercises']].map(([k, n]) => `<button data-act="tab" data-id="${k}" ${k === ui.tab ? 'aria-current="page"' : ''}>${svgI(ICON[k])}${n}</button>`).join('');
  if (keep != null) { $('#q').focus(); $('#q').setSelectionRange(keep, keep); }
  if (ui.tab === 'progress' && S.set) charts();
  scrollTo(0, y);
}

/* ---------- charts ---------- */
const METRIC = {
  touch: { n: 'Running touch height', f: hgt, ref: () => [goal(), 'Dunk target'] }, stand: { n: 'Standing jump touch height', f: hgt },
  weight: { n: 'Body weight', f: wt }, pain: { n: 'Knee or Achilles soreness (0 to 10)', f: (v) => round(v) + '/10' } };
function liftSeries(from) {
  const o = {};
  S.logs.filter((l) => l.date >= from).forEach((l) => (l.items || []).forEach((i) => {
    const e = P.EX[i.ex]; if (!e || !e.load || e.unit !== 'r' || i.ex === 'pullup') return; // added weight alone is not a pull-up max
    const v = Math.max(0, ...i.sets.filter((s) => s.done && s.w > 0 && s.r > 0 && s.r <= 12).map((s) => (s.r === 1 ? s.w : s.w * (1 + s.r / 30))));
    if (v) { const a = (o[i.ex] ||= []), same = a.find((p) => p.d === l.date); same ? (same.v = Math.max(same.v, v)) : a.push({ d: l.date, v }); }
  }));
  Object.values(o).forEach((a) => a.sort((x, y) => (x.d < y.d ? -1 : 1))); return o;
}
function ticks(lo, hi, unit) { // unit: size of one display unit in stored units
  const span = (hi - lo) / unit || 1, raw = span / 4, m = 10 ** Math.floor(Math.log10(raw)), st = [1, 2, 5, 10].find((x) => x * m >= raw) * m, out = [];
  for (let v = Math.ceil(lo / unit / st) * st; v <= hi / unit + 1e-9; v += st) out.push(v * unit); return out;
}
const table = (heads, rows) => `<details><summary>Show as table</summary><table><thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></details>`;
function hover(el, n, xOf, W, html, mark) {
  const svg = $('svg', el), tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; el.append(tip); let at = n - 1;
  const show = (i) => { at = Math.max(0, Math.min(n - 1, i)); tip.hidden = false; tip.innerHTML = html(at); mark(at); tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, xOf(at) - tip.offsetWidth / 2)) + 'px'; };
  const hide = () => { tip.hidden = true; mark(-1); };
  const pick = (e) => { const x = e.clientX - svg.getBoundingClientRect().left; let b = 0; for (let i = 1; i < n; i++) if (Math.abs(xOf(i) - x) < Math.abs(xOf(b) - x)) b = i; show(b); };
  svg.onpointermove = svg.onpointerdown = pick; svg.onpointerleave = (e) => { if (e.pointerType === 'mouse') hide(); }; svg.onfocus = () => { if (svg.matches(':focus-visible')) show(at); }; svg.onblur = hide;
  svg.onkeydown = (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); show(at + d); } };
}
function line(el, pts, m, name, unit, none) {
  if (!pts.length) { el.innerHTML = `<p class="empty">${none}</p>`; return; }
  const W = el.clientWidth, H = 230, L = 52, R = 16, T = 24, B = 26, ref = m.ref && m.ref();
  let vs = pts.map((p) => p.v).concat(ref ? [ref[0]] : []), lo = Math.min(...vs), hi = Math.max(...vs), pad = Math.max((hi - lo) * .15, unit * 2); lo = Math.max(0, lo - pad); hi += pad; if (m === METRIC.pain) { lo = 0; hi = 10; }
  const d0 = pts[0].d, span = P.daysBetween(d0, pts.at(-1).d), x = (p) => (span ? L + P.daysBetween(d0, p.d) / span * (W - L - R) : (L + W - R) / 2), y = (v) => T + (hi - v) / (hi - lo) * (H - T - B);
  const path = pts.map((p, i) => (i ? 'L' : 'M') + x(p) + ' ' + y(p.v)).join(''), e = pts.at(-1), dots = pts.length <= 20;
  const below = ref && Math.abs(y(e.v) - y(ref[0])) < 34 && y(e.v) >= y(ref[0]);
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" tabindex="0" role="img" aria-label="${esc(name)}, latest ${esc(m.f(e.v))}">${ticks(lo, hi, unit).map((v) => `<path d="M${L} ${y(v)}H${W - R}" stroke="var(--line)"/><text x="${L - 7}" y="${y(v) + 4}" text-anchor="end">${esc(m.f(v))}</text>`).join('')}
    ${ref ? `<path d="M${L} ${y(ref[0])}H${W - R}" stroke="var(--mute)" stroke-width="1.500" stroke-dasharray="6 4"/><text class="v" x="${L + 4}" y="${y(ref[0]) - 6}">${ref[1]} ${esc(m.f(ref[0]))}</text>` : ''}
    <path class="cr" stroke="var(--mute)"/><path d="${path}" fill="none" stroke="var(--s1)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
    ${pts.map((p, i) => (dots || i === pts.length - 1 ? `<circle cx="${x(p)}" cy="${y(p.v)}" r="4.500" fill="var(--s1)" stroke="var(--bg)" stroke-width="2"/>` : '')).join('')}<circle class="hv" r="6" fill="var(--s1)" stroke="var(--bg)" stroke-width="2" visibility="hidden"/>
    <text class="v" x="${x(e)}" y="${y(e.v) + (below ? 20 : -10)}" text-anchor="${span ? 'end' : 'middle'}">${esc(m.f(e.v))}</text>
    ${span ? `<text x="${L}" y="${H - 5}">${esc(fmtD(d0, { day: 'numeric', month: 'short', year: 'numeric' }))}</text>` : ''}<text x="${span ? W - R : x(e)}" y="${H - 5}" text-anchor="${span ? 'end' : 'middle'}">${esc(fmtD(e.d, { day: 'numeric', month: 'short', year: 'numeric' }))}</text></svg>${table(['Date', esc(name)], [...(ref ? [[ref[1], m.f(ref[0])]] : []), ...[...pts].reverse().map((p) => [fmtD(p.d, { day: 'numeric', month: 'short', year: 'numeric' }), m.f(p.v)])])}`;
  const hv = $('.hv', el), cr = $('.cr', el);
  hover(el, pts.length, (i) => x(pts[i]), W, (i) => `<b>${esc(m.f(pts[i].v))}</b>${esc(fmtD(pts[i].d))}`, (i) => { hv.setAttribute('visibility', i < 0 ? 'hidden' : 'visible'); cr.setAttribute('d', i < 0 ? '' : `M${x(pts[i])} ${T}V${H - B}`); if (i >= 0) { hv.setAttribute('cx', x(pts[i])); hv.setAttribute('cy', y(pts[i].v)); } });
}
function bars(el, from) {
  const logs = S.logs.filter((l) => l.date >= from); if (!logs.length) { el.innerHTML = '<p class="empty">Log a workout and your weekly minutes build up here.</p>'; return; }
  const mon = (d) => P.addDays(d, -P.dow(d)), end = mon([today(), logs[0].date].sort().pop()); let s = mon(logs.at(-1).date); const min = P.addDays(end, -49); if (s > min) s = min;
  const wk = []; for (let d = s; d <= end; d = P.addDays(d, 7)) wk.push({ d, a: 0, b: 0 });
  logs.forEach((l) => { const w = wk[Math.round(P.daysBetween(s, mon(l.date)) / 7)]; w[l.sid ? 'a' : 'b'] += l.mins || 0; });
  const W = el.clientWidth, H = 230, L = 40, R = 4, T = 14, B = 26, hi = Math.max(60, ...wk.map((w) => w.a + w.b)) * 1.05, y = (v) => T + (hi - v) / hi * (H - T - B), step = (W - L - R) / wk.length, bw = Math.max(2, Math.min(24, step - 2)), x = (i) => L + step * (i + .5);
  const seg = (i, v0, v1, top, c) => { const h = y(v0) - y(v1); if (h <= 0) return ''; const r = top ? Math.min(4, h, bw / 2) : 0, l = x(i) - bw / 2, t = y(v1); return `<path d="M${l} ${y(v0)}V${t + r}Q${l} ${t} ${l + r} ${t}H${l + bw - r}Q${l + bw} ${t} ${l + bw} ${t + r}V${y(v0)}Z" fill="${c}"/>`; };
  const g2 = 2 * hi / (H - T - B), sh = (d) => fmtD(d, { day: 'numeric', month: 'short' });
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" tabindex="0" role="img" aria-label="Training minutes per week, scheduled and extra">${ticks(0, hi, 1).map((v) => `<path d="M${L} ${y(v)}H${W - R}" stroke="var(--line)"/><text x="${L - 7}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')}${wk.map((w, i) => `<g>${seg(i, 0, w.a, !w.b, 'var(--s1)')}${w.b ? seg(i, w.a ? w.a + g2 : 0, Math.max(w.a + w.b, w.a + g2 * 1.5), true, 'var(--s2)') : ''}</g>`).join('')}
    <text x="${L}" y="${H - 5}">${esc(sh(wk[0].d))}</text><text x="${W - R}" y="${H - 5}" text-anchor="end">${esc(sh(wk.at(-1).d))}</text></svg><small>Minutes, weeks starting Monday</small>${table(['Week of', 'Scheduled', 'Extra'], [...wk].reverse().map((w) => [sh(w.d), w.a, w.b]))}`;
  const gs = el.querySelectorAll('svg g');
  hover(el, wk.length, x, W, (i) => `<b>${wk[i].a + wk[i].b} min</b><i style="background:var(--s1)"></i>${wk[i].a} scheduled<br><i style="background:var(--s2)"></i>${wk[i].b} extra<br>Week of ${esc(sh(wk[i].d))}`, (i) => gs.forEach((g, j) => (g.style.opacity = i < 0 || i === j ? 1 : .45)));
}
function charts() {
  const from = ui.range ? P.addDays(today(), -ui.range) : '0', m = METRIC[ui.metric], k = ui.metric, byD = {};
  (k === 'pain' ? [...S.logs].reverse() : S.tests).filter((t) => t.date >= from && t[k] != null).forEach((t) => (byD[t.date] = Math.max(byD[t.date] ?? 0, t[k])));
  line($('#c1'), Object.entries(byD).map(([d, v]) => ({ d, v })), m, m.n, k === 'pain' ? 1 : k === 'weight' ? (lb() ? 1 / 2.20462 : 1) : imp() ? 2.54 : 1, k === 'pain' ? 'Rate soreness when you log a workout to see the trend.' : 'Nothing recorded in this period. Add it with a jump test.');
  bars($('#c2'), from);
  line($('#c3'), ui.lift ? liftSeries(from)[ui.lift] : [], { f: wt }, 'Estimated one-rep maximum', lb() ? 1 / 2.20462 : 1, 'Tick off sets with a weight and your strength curve starts here.');
}

/* ---------- sheets ---------- */
const lastSets = (ex) => { for (const l of S.logs) { const i = (l.items || []).find((x) => x.ex === ex); const d = i && i.sets.filter((s) => s.done); if (d && d.length) return d; } return null; };
function mkItem(i) {
  const last = lastSets(i.ex);
  return { ex: i.ex, target: pres(i), last: last ? last.map((s) => (s.w ? wt(s.w) + ' × ' : '') + s.r).join(', ') : '', sets: Array.from({ length: i.sets }, (_, k) => ({ w: last ? inWt((last[k] || last.at(-1)).w) : '', r: String(i.reps), done: false })) };
}
const uid = (p) => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const F = (k, label, attrs = '', hint = '') => `<label>${label}${hint ? `<small>${hint}</small>` : ''}<input id="f-${k}" data-f="${k}" value="${esc(sheet.draft[k])}" ${attrs}></label>`;
const Sel = (k, label, opts, hint = '') => `<label>${label}${hint ? `<small>${hint}</small>` : ''}<select id="f-${k}" data-f="${k}">${opts.map(([v, n]) => `<option value="${esc(v)}" ${String(v) === String(sheet.draft[k]) ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
const frame = (title, body, foot = '') => `<div class="bar"><h2 id="sheet-title">${esc(title)}</h2><button class="txt" data-act="close">Close</button></div><div class="body">${body}<p class="err" id="err" role="alert"></p></div>${foot ? `<div class="foot">${foot}</div>` : ''}`;
const SH = {
  pick: () => frame('Log a workout', `<ul class="list">${KINDS.map((k) => `<li><button class="item" data-act="newextra" data-id="${k}">${mk('extra')}<span>${k}</span></button></li>`).join('')}</ul><button class="btn alt wide" data-act="test">Log a jump test</button>`),
  session() {
    const s = S.plan.find((x) => x.sid === sheet.id); if (!s) return frame('Session', '<p>This session is no longer in your plan.</p>');
    const x = sess(s);
    return frame(x.title, `<p>${esc(fmtD(s.date, { weekday: 'long', day: 'numeric', month: 'long' }))}. ${P.PHASES[x.phase].n} phase, week ${s.wk}, about ${x.min} min.</p><p>${x.note}</p>
      <p class="mute">Warm up first: 8 to 10 minutes of easy cardio, leg swings, ankle rocks and light hops.</p>${x.test ? '<p><b>Jump test:</b> after warming up, take 5 full-effort running jumps, then log your best touch.</p>' : ''}
      <ul class="list">${x.items.map(exLi).join('')}</ul>
      ${s.log ? '' : `<section class="stack"><h3>Move to another day</h3><div class="g2">${F('date', 'New date', 'type="date"')}<button class="btn alt" data-act="move">Move</button></div>${s.moved ? '<button class="txt" data-act="unmove">Return to the original day</button><br>' : ''}<button class="txt" data-act="skip">${s.skip ? 'Put this session back' : 'Skip this session'}</button></section>`}`,
      s.log ? `<button class="btn wide" data-act="editlog" data-id="${esc(s.log.id)}">View or edit log</button>` : `<button class="btn wide" data-act="start" data-id="${s.sid}">${s.date <= today() ? 'Start workout' : 'Do it now'}</button>`);
  },
  log() {
    const d = sheet.draft;
    return frame(d.id ? 'Edit workout' : d.sid ? 'Workout' : 'Extra workout', `${F('title', 'Name', 'maxlength="60"')}<div class="g2">${F('date', 'Date', `type="date" max="${today()}"`)}${F('mins', 'Minutes', 'inputmode="numeric"')}</div>
      ${d.note ? `<p>${esc(d.note)}</p>` : ''}
      ${d.items.map((it, i) => { const e = P.EX[it.ex]; if (!e) return ''; return `<div class="ex"><div class="row sp"><h3>${e.name}</h3><button class="txt" data-act="ex" data-id="${e.id}">How to</button></div><small>${[it.target && 'Target ' + esc(it.target), it.last && 'Last time ' + esc(it.last)].filter(Boolean).join('. ')}</small>
        <div class="set ${e.load ? '' : 'nw'}" aria-hidden="true"><span></span>${e.load ? `<small style="text-align:center">${lb() ? 'lb' : 'kg'}</small>` : ''}<small style="text-align:center">${e.unit === 's' ? 'Seconds' : 'Reps'}</small><span></span></div>
        ${it.sets.map((s, j) => `<div class="set ${e.load ? '' : 'nw'}"><span>${j + 1}</span>${e.load ? `<input id="w-${i}-${j}" data-s="${i},${j},w" inputmode="decimal" aria-label="Set ${j + 1} weight" value="${esc(s.w)}">` : ''}<input id="r-${i}-${j}" data-s="${i},${j},r" inputmode="numeric" aria-label="Set ${j + 1} ${e.unit === 's' ? 'seconds' : 'reps'}" value="${esc(s.r)}"><button class="tick" data-act="tick" data-n="${i},${j}" aria-pressed="${!!s.done}" aria-label="Set ${j + 1} done">${CHECK}</button></div>`).join('')}
        <div class="row" style="gap:18px"><button class="txt" data-act="addset" data-n="${i}">Add set</button>${it.sets.length > 1 ? `<button class="txt" data-act="delset" data-n="${i}">Remove set</button>` : ''}<button class="txt" data-act="allset" data-n="${i}">Tick all</button><button class="txt bad" data-act="delex" data-n="${i}">Remove</button></div></div>`; }).join('')}
      <label>Add an exercise<select id="addex" data-ui="addex"><option value="">Choose one</option>${P.LIST.map((e) => `<option value="${e.id}">${e.name}</option>`).join('')}</select></label>
      <div class="g2">${Sel('rpe', 'Overall effort', [['', 'Not rated'], ...Array.from({ length: 10 }, (_, i) => [i + 1, (i + 1) + ({ 1: ' very easy', 5: ' steady', 8: ' hard', 10: ' maximum' }[i + 1] || '')])])}${Sel('pain', 'Knee or Achilles soreness', [['', 'Not rated'], ...Array.from({ length: 11 }, (_, i) => [i, i + ({ 0: ' none', 3: ' mild', 7: ' strong', 10: ' worst' }[i] || '')])])}</div>
      ${num(d.pain) >= 4 ? '<p><b>Ease off jumping.</b> At 4 or more, swap jumps for the tendon holds until it settles. See a physio if it lasts more than a week or two.</p>' : ''}
      <label>Notes<textarea id="f-notes" data-f="notes">${esc(d.notes)}</textarea></label>${d.id ? '<button class="txt bad" data-act="dellog">Delete workout</button>' : ''}`, '<button class="btn wide" data-act="savelog">Save workout</button>');
  },
  test: () => frame(sheet.draft.id ? 'Edit jump test' : 'Jump test', `<p>Put chalk or a damp mark on your fingertips, jump beside a wall or backboard, and measure from the floor to the mark. Use your best of five.</p>${F('date', 'Date', `type="date" max="${today()}"`)}${F('touch', 'Running jump, one-hand touch', imp() ? '' : 'inputmode="decimal"', lenHint())}${F('stand', 'Standing jump touch (optional)', imp() ? '' : 'inputmode="decimal"', lenHint())}${F('weight', 'Body weight (optional)', 'inputmode="decimal"', lb() ? 'lb' : 'kg')}${sheet.draft.id ? '<button class="txt bad" data-act="deltest">Delete test</button>' : ''}`, '<button class="btn wide" data-act="savetest">Save jump test</button>'),
  settings() {
    const d = sheet.draft, i = d.len === 'in', opts = [[-1, 'Off'], ...DAYS.map((n, k) => [k, n])];
    return frame(S.set ? 'Settings' : 'Set up your plan', `<div class="g2">${Sel('len', 'Height units', [['cm', 'Centimetres'], ['in', 'Feet and inches']])}${Sel('wt', 'Weight units', [['kg', 'Kilograms'], ['lb', 'Pounds']])}</div>
      ${F('start', 'Plan start date', 'type="date"', S.set ? 'Changing this moves every session you have not logged.' : 'Any day works. Your training weeks run from here.')}
      ${F('reach', 'Standing reach', i ? '' : 'inputmode="decimal"', 'Flat feet, one arm up, floor to fingertips, in ' + lenHint(i))}
      ${S.set ? '' : F('touch', 'Best running touch today (optional)', i ? '' : 'inputmode="decimal"', 'Skip this and test in your first jump session. In ' + lenHint(i))}
      ${F('clear', 'Hand height above the rim for a dunk', 'inputmode="decimal"', `In ${i ? 'inches' : 'cm'}. About ${i ? '6' : '15'} suits most one-hand dunks.`)}
      <section class="stack"><h3>Training days</h3><p class="mute">Leave a day between the two leg sessions and the jump session where you can.${S.set && S.week > 0 ? ' Changes apply from next week. Move this week’s sessions one by one.' : ''}</p><div class="g2">${Object.entries(P.SLOTS).map(([k, s]) => Sel('d' + k, s.n, opts)).join('')}</div></section>
      <p class="mute">If you have a current injury or a heart condition, check with a doctor or physio before starting.</p>`, `<button class="btn wide" data-act="saveset">${S.set ? 'Save settings' : 'Create my plan'}</button>`);
  },
};
function openSheet(s) { home(); sheet = s; const d = $('#sheet'); d.innerHTML = SH[s.type](); if (!d.open) d.showModal(); $('.body', d).scrollTop = 0; }
function redraw() { home(); const d = $('#sheet'), y = $('.body', d).scrollTop; d.innerHTML = SH[sheet.type](); $('.body', d).scrollTop = y; saveDraft(); }
function closeSheet() { home(); sheet = null; $('#sheet').close(); render(); }
const saveDraft = () => { if (sheet && sheet.type === 'log') store.set('dunk-draft', sheet); };
const err = (t) => { const e = $('#err'); e.textContent = t; e.scrollIntoView({ block: 'center' }); };
let toastT;
function toast(msg, undo) {
  const t = $('#toast'), open = [...document.querySelectorAll('dialog[open]')].pop(); (open || document.body).append(t);
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button>Undo</button>' : ''}`; t.hidden = false; if (undo) $('button', t).onclick = () => { t.hidden = true; undo(); };
  clearTimeout(toastT); toastT = setTimeout(() => (t.hidden = true), undo ? 8000 : 5000);
}
// The toast lives inside an open dialog, so rescue it before that dialog's content is replaced or closed.
function home() { document.body.append($('#toast')); }
function newLog(x) { openSheet({ type: 'log', draft: { id: '', sid: '', title: '', date: today(), edited: false, mins: '', type: '', note: '', rpe: '', pain: '', notes: '', items: [], newId: uid('log'), ...x } }); saveDraft(); }
const okDate = (d) => /^\d{4}-\d\d-\d\d$/.test(d || '');
const clean = ({ id, ...d }) => d;

const A = {
  tab(id) { if (id === 'log') return openSheet({ type: 'pick' }); ui.tab = id; if (id !== 'plan') ui.day = ui.month = null; render(); scrollTo(0, 0); },
  settings() {
    if (!ready) return toast(why({ code: 'loading' }));
    const s = S.set, pat = s ? [...s.patterns].sort((a, b) => a.from - b.from).pop().days : { A: 0, U: 1, P: 3, B: 5 }, t = today(), u = imp();
    openSheet({ type: 'settings', draft: { len: u ? 'in' : 'cm', wt: lb() ? 'lb' : 'kg', start: s ? s.start : P.addDays(t, (7 - P.dow(t)) % 7), reach: s ? inLen(s.reach) : '', touch: '', clear: String(u ? round((s ? s.clear : 15.24) / 2.54) : round(s ? s.clear : 15)), dA: pat.A, dU: pat.U, dP: pat.P, dB: pat.B, tid: uid('test') } });
  },
  async saveset(_, b) {
    const d = sheet.draft, i = d.len === 'in', reach = outLen(d.reach, i), touch = outLen(d.touch, i), c = num(d.clear), clear = c == null ? null : i ? c * 2.54 : c;
    if (!okDate(d.start)) return err('Choose a start date.');
    if (!(reach >= 150 && reach <= 300)) return err('Enter your standing reach, between ' + (i ? "5' and 9'10" : '150 and 300 cm') + '.');
    if (d.touch && !(touch >= reach && touch <= 420)) return err('Your running touch should be higher than your standing reach. Check the units.');
    if (!(clear >= 0 && clear <= 40)) return err('Hand height above the rim should be between 0 and ' + (i ? '15 in.' : '40 cm.'));
    const days = { A: +d.dA, U: +d.dU, P: +d.dP, B: +d.dB }; if (Object.values(days).every((x) => x < 0)) return err('Pick at least one training day.');
    const old = S.set; let patterns = old ? [...old.patterns].sort((a, b2) => a.from - b2.from) : [];
    if (!old || S.week < 1 || old.start !== d.start && !S.logs.length) patterns = [{ from: 1, days }];
    else if (JSON.stringify(Object.values(days)) !== JSON.stringify('AUPB'.split('').map((k) => patterns.at(-1).days[k]))) { const from = Math.min(52, S.week + 1); patterns = patterns.filter((p) => p.from < from).concat({ from, days }); }
    b.disabled = true;
    try {
      const first = !old;
      await put('settings', { kind: 'settings', start: d.start, reach, clear, len: d.len, wt: d.wt, patterns, shifts: old ? old.shifts : [] });
      if (touch) await put(d.tid, { kind: 'test', date: today(), touch, stand: null, weight: null, at: Date.now() });
      closeSheet(); toast(first ? 'Your plan is ready.' : 'Settings saved.');
    } catch (e) { b.disabled = false; err(why(e)); }
  },
  session(id) { const s = S.plan.find((x) => x.sid === id); if (s) openSheet({ type: 'session', id, draft: { date: s.date } }); },
  start(id) { const dr = store.get('dunk-draft'); if (dr && dr.draft.sid === id && !dr.draft.id) return openSheet(dr); const s = S.plan.find((x) => x.sid === id); if (!s) return; const x = sess(s); newLog({ sid: id, title: x.title, mins: String(x.min), note: x.note, type: 'Plan', items: x.items.map(mkItem) }); },
  extra(_, b) { const day = b.dataset.day ? ui.day : null; openSheet({ type: 'pick', day }); },
  newextra(id) { const day = sheet.day; newLog({ title: id, type: id, ...(day ? { date: day, edited: true } : {}) }); },
  resume() { const d = store.get('dunk-draft'); if (d) openSheet(d); },
  discard() { const d = store.get('dunk-draft'); store.set('dunk-draft', null); render(); toast('Draft discarded.', () => { store.set('dunk-draft', d); render(); }); },
  editlog(id) { const l = S.logs.find((x) => x.id === id); if (!l) return; openSheet({ type: 'log', draft: { ...l, mins: String(l.mins), rpe: l.rpe ?? '', pain: l.pain ?? '', edited: true, note: '', items: (l.items || []).map((i) => ({ ex: i.ex, target: i.target || '', last: '', sets: i.sets.map((s) => ({ w: inWt(s.w), r: String(s.r ?? ''), done: s.done })) })) } }); },
  async savelog(_, b) {
    const d = sheet.draft, mins = num(d.mins), date = d.edited ? d.date : today();
    if (!okDate(date) || date > today()) return err('Choose a date that is not in the future.');
    if (!(mins > 0 && mins <= 1440)) return err('Enter how many minutes you trained.');
    const old = d.id && docs[d.id]; b.disabled = true;
    try {
      await put(d.id || d.newId, { kind: 'log', sid: d.sid || '', type: d.type || '', title: d.title.trim() || 'Workout', date, mins: Math.round(mins), rpe: num(d.rpe), pain: num(d.pain), notes: d.notes || '', at: old ? old.at : Date.now(),
        items: d.items.map((i) => ({ ex: i.ex, target: i.target || '', sets: i.sets.map((s) => ({ w: outWt(s.w), r: num(s.r), done: !!s.done })) })) });
      store.set('dunk-draft', null); closeSheet(); toast('Workout saved.');
    } catch (e) { b.disabled = false; err(why(e)); }
  },
  async dellog() { const id = sheet.draft.id, old = docs[id]; if (await tryPut(id, null)) { store.set('dunk-draft', null); closeSheet(); toast('Workout deleted.', () => tryPut(id, old)); } },
  tick(_, b) { const [i, j] = b.dataset.n.split(',').map(Number), s = sheet.draft.items[i].sets[j]; s.done = !s.done; b.setAttribute('aria-pressed', s.done); saveDraft(); },
  addset(_, b) { const s = sheet.draft.items[b.dataset.n].sets; s.push({ ...(s.at(-1) || { w: '', r: '' }), done: false }); redraw(); },
  delset(_, b) { sheet.draft.items[b.dataset.n].sets.pop(); redraw(); },
  allset(_, b) { sheet.draft.items[b.dataset.n].sets.forEach((s) => (s.done = true)); redraw(); },
  delex(_, b) { const n = +b.dataset.n, [it] = sheet.draft.items.splice(n, 1), dr = sheet.draft; redraw(); toast('Exercise removed.', () => { if (sheet && sheet.draft === dr) { dr.items.splice(n, 0, it); home(); redraw(); } }); },
  test() { if (!S.set) return A.settings(); openSheet({ type: 'test', draft: { id: '', newId: uid('test'), date: today(), edited: false, touch: '', stand: '', weight: '' } }); },
  edittest(id) { const t = S.tests.find((x) => x.id === id); if (t) openSheet({ type: 'test', draft: { id, date: t.date, edited: true, touch: inLen(t.touch), stand: inLen(t.stand), weight: inWt(t.weight) } }); },
  async savetest(_, b) {
    const d = sheet.draft, date = d.edited ? d.date : today(), touch = outLen(d.touch), stand = outLen(d.stand), weight = outWt(d.weight), ok = (v) => v == null || (v >= 180 && v <= 420);
    if (!okDate(date) || date > today()) return err('Choose a date that is not in the future.');
    if (touch == null && stand == null) return err('Enter at least one touch height.');
    if (!ok(touch) || !ok(stand)) return err('Touch height is measured from the floor, in ' + lenHint() + '. Check the number.');
    if (d.weight && !(weight >= 35 && weight <= 250)) return err('Check your body weight.');
    const wasBest = best(), old = d.id && docs[d.id]; b.disabled = true;
    try { await put(d.id || d.newId, { kind: 'test', date, touch, stand, weight, at: old ? old.at : Date.now() }); closeSheet(); toast(wasBest && !d.id && touch > wasBest.touch ? `New best, up ${gap(touch - wasBest.touch)}.` : 'Jump test saved.'); } catch (e) { b.disabled = false; err(why(e)); }
  },
  async deltest() { const id = sheet.draft.id, old = docs[id]; if (await tryPut(id, null)) { closeSheet(); toast('Jump test deleted.', () => tryPut(id, old)); } },
  async move() {
    const sid = sheet.id, date = sheet.draft.date, old = S.moves[sid]; if (!okDate(date)) return err('Choose a date.');
    if (date < today()) return err('Pick today or a later day. If you already did it, start the workout and set its date.');
    if (await tryPut('move-' + sid, { kind: 'move', sid, date, skip: false, at: Date.now() })) { closeSheet(); if (ui.tab === 'plan') { ui.day = date; ui.month = date.slice(0, 7); render(); } toast('Moved to ' + fmtD(date) + '.', () => tryPut('move-' + sid, old ? clean(old) : null)); }
  },
  async unmove() { const sid = sheet.id, old = S.moves[sid]; if (await tryPut('move-' + sid, null)) { closeSheet(); toast('Back on its original day.', () => tryPut('move-' + sid, clean(old))); } },
  async skip() { const sid = sheet.id, old = S.moves[sid], on = !(old && old.skip); if (await tryPut('move-' + sid, { kind: 'move', sid, date: (old && old.date) || '', skip: on, at: old ? old.at : Date.now() })) { closeSheet(); toast(on ? 'Session skipped.' : 'Session is back in your plan.', () => tryPut('move-' + sid, old ? clean(old) : null)); } },
  push() { const old = S.set; tryPut('settings', { ...old, shifts: [...old.shifts, { from: today(), days: 7, at: Date.now() }] }, 'Plan moved back one week.', () => tryPut('settings', old)); },
  unpush() { const old = S.set; tryPut('settings', { ...old, shifts: old.shifts.slice(0, -1) }, 'Last pause removed.', () => tryPut('settings', old)); },
  month(_, b) { const [y, m] = ui.month.split('-').map(Number); ui.month = P.iso(new Date(y, m - 1 + +b.dataset.n, 1)).slice(0, 7); render(); },
  day(id) { ui.day = id; ui.month = id.slice(0, 7); render(); }, gotoday() { ui.day = today(); ui.month = null; render(); },
  range(_, b) { ui.range = +b.dataset.n; render(); }, more() { ui.more += 30; render(); },
  cat(id) { ui.cat = id; render(); },
  ex(id) { const e = P.EX[id], d = $('#info'); home(); d.innerHTML = `<div class="bar"><h2 id="info-title">${e.name}</h2><button class="txt" data-act="closeinfo">Close</button></div><div class="body"><p class="mute">${e.cat}. Needs: ${e.equip.toLowerCase()}.</p><p>${e.why}</p><ol class="how">${e.how.map((h) => `<li>${h}</li>`).join('')}</ol><p><a href="https://www.youtube.com/results?search_query=${encodeURIComponent(e.name + ' exercise technique')}" target="_blank" rel="noopener">Find a video demo</a></p></div>`; if (!d.open) d.showModal(); },
  closeinfo() { home(); $('#info').close(); }, close() { closeSheet(); },
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b) { if (b.dataset.act !== 'tick') home(); A[b.dataset.act](b.dataset.id, b); } });
document.addEventListener('input', (e) => {
  const t = e.target, f = t.dataset.f, s = t.dataset.s;
  if (t.id === 'q') { ui.q = t.value; $('#exlist').innerHTML = exList(); return; }
  if (!sheet) return;
  if (s) { const [i, j, k] = s.split(','); sheet.draft.items[i].sets[j][k] = t.value; saveDraft(); return; }
  if (!f) return;
  const d = sheet.draft, was = d[f]; d[f] = t.value; if (f === 'date') d.edited = true;
  if (sheet.type === 'settings' && f === 'len' && was !== t.value) { const o = was === 'in', n = !o; ['reach', 'touch'].forEach((k) => (d[k] = inLen(outLen(d[k], o), n))); const c = num(d.clear); if (c != null) d.clear = String(o ? Math.round(c * 2.54) : Math.round(c / 2.54 * 2) / 2); redraw(); $('#f-len').focus(); }
  if (f === 'pain') redraw(); else saveDraft();
});
document.addEventListener('change', (e) => { const k = e.target.dataset.ui, v = e.target.value; if (!k) return; if (k === 'addex') { if (v) { const e2 = P.EX[v]; sheet.draft.items.push(mkItem({ ex: v, sets: 3, reps: e2.unit === 's' ? 30 : 8 })); sheet.draft.items.at(-1).target = ''; redraw(); } } else { ui[k] = v; render(); } });
$('#sheet').addEventListener('cancel', (e) => { if (e.target.id === 'sheet') { e.preventDefault(); home(); closeSheet(); } });
let lastW = innerWidth, rz, lastDay = today();
addEventListener('resize', () => { if (innerWidth !== lastW) { lastW = innerWidth; clearTimeout(rz); rz = setTimeout(render, 150); } });
document.addEventListener('visibilitychange', () => { if (!document.hidden && today() !== lastDay) { lastDay = today(); derive(); render(); } });

const hot = window.claude && claude.hot;
function start(d) {
  if (d && d.ui) ui = { ...ui, ...d.ui };
  derive(); render(); connect();
  if (d && d.sheet && d.sheet.type !== 'session') { const wait = setInterval(() => { if (ready) { clearInterval(wait); if (!sheet) openSheet(d.sheet); } }, 200); }
}
if (hot && hot.snapshot) hot.snapshot(() => ({ ui, sheet }));
if (hot && hot.ready) hot.ready(start); else start((hot && hot.data) || {});
}
