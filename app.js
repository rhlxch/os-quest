/* OS Quest: game logic, rendering and persistence (static build for GitHub Pages) */
{
  'use strict';
  const G = window.OSQGen, BANK = window.OSQBank, esc = G.esc;
  const UNITS = [
    { k: 'p', name: 'Processes', full: 'Processes, system calls & threads', types: 'fork() counting (loops and && / || chains)' },
    { k: 's', name: 'Scheduling', full: 'CPU scheduling', types: 'Gantt charts for FCFS, SJF, SRTF, RR, priority; burst prediction; RR quantum bound' },
    { k: 'c', name: 'Sync', full: 'IPC & synchronization', types: 'semaphore value and blocked-process counts' },
    { k: 'm', name: 'Memory', full: 'Memory management', types: 'page-table size, address translation, multi-level levels, EMAT, EAT, page replacement, inverted tables' },
    { k: 'd', name: 'Deadlock', full: 'Deadlock', types: 'Banker\'s safety check, minimum resources' },
    { k: 'f', name: 'Files', full: 'File systems', types: 'inode max file size, FAT size, bit vectors, linked blocks, disk I/O counts' }
  ];
  const UK = UNITS.map(u => u.k);
  const RANKS = [[0, 'User mode'], [150, 'System call'], [400, 'Process'], [800, 'Thread'], [1400, 'Scheduler'], [2200, 'Pager'], [3200, 'Kernel'], [4500, 'Root']];
  const BADGES = [
    { id: 'boot', name: 'Booted', d: 'Answer a question' },
    { id: 'hot', name: 'Hot path', d: '10 right in a row' },
    { id: 'fork', name: 'Fork tree', d: '5 fork problems' },
    { id: 'gantt', name: 'Gantt master', d: '5 scheduling problems' },
    { id: 'pager', name: 'Fault hunter', d: '5 page-replacement problems' },
    { id: 'bank', name: 'Banker', d: '3 Banker\'s problems' },
    { id: 'boss', name: 'Boss down', d: 'Clear a boss round' },
    { id: 'debug', name: 'Debugger', d: 'Fix 10 mistakes' },
    { id: 'kernel', name: 'Kernel mode', d: 'All stations at 80%' }
  ];
  const GOAL = 20, LS = 'osquest.v1', MAXMIST = 40;
  const $ = id => document.getElementById(id);
  const rnd = n => Math.floor(Math.random() * n);
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const fresh = () => ({ v: 1, xp: 0, streak: 0, best: 0, day: today(), today: 0, units: Object.fromEntries(UK.map(k => [k, { h: [], ok: 0, n: 0 }])), tags: {}, badges: {}, fixed: 0, boss: 0, mist: [], t: 0 });

  function norm(x) {
    const f = fresh();
    if (!x || typeof x !== 'object') return f;
    const num = v => (Number.isFinite(+v) ? +v : 0);
    f.xp = Math.max(0, num(x.xp)); f.streak = Math.max(0, num(x.streak)); f.best = Math.max(0, num(x.best));
    f.day = typeof x.day === 'string' && /^\d{4}-\d\d-\d\d$/.test(x.day) ? x.day : today();
    f.today = Math.max(0, num(x.today)); f.fixed = Math.max(0, num(x.fixed)); f.boss = Math.max(0, num(x.boss)); f.t = num(x.t);
    for (const k of UK) {
      const u = x.units && x.units[k];
      if (u && typeof u === 'object') f.units[k] = { h: Array.isArray(u.h) ? u.h.slice(-10).map(v => (v ? 1 : 0)) : [], ok: Math.max(0, num(u.ok)), n: Math.max(0, num(u.n)) };
    }
    if (x.tags && typeof x.tags === 'object') for (const k of Object.keys(x.tags)) if (/^[a-z]{1,12}$/.test(k)) f.tags[k] = Math.max(0, num(x.tags[k]));
    if (x.badges && typeof x.badges === 'object') for (const b of BADGES) if (x.badges[b.id]) f.badges[b.id] = 1;
    if (Array.isArray(x.mist)) {
      f.mist = x.mist.filter(m => m && ((m.k === 'g' && Object.prototype.hasOwnProperty.call(G.GEN, m.g) && Number.isFinite(+m.s)) || (m.k === 'b' && BANK.some(b => b.id === m.id))))
        .slice(-MAXMIST).map(m => (m.k === 'g' ? { k: 'g', g: m.g, s: +m.s >>> 0 } : { k: 'b', id: m.id }));
    }
    return f;
  }

  let S = fresh();
  let sel = 'p', mode = 'mix', cur = null, answered = false, boss = null, review = false, answeredAt = 0;
  const recent = [];

  /* ---------- persistence (browser localStorage) ---------- */
  function loadLocal() { try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { return null; } }
  function saveLocal() {
    try { localStorage.setItem(LS, JSON.stringify(S)); }
    catch (e) { $('sync').textContent = 'This browser is blocking storage, so progress will not be kept.'; }
  }
  function save() { S.t = Date.now(); saveLocal(); }

  /* ---------- derived ---------- */
  const mastery = k => S.units[k].h.reduce((a, b) => a + b, 0) * 10;
  const answeredTotal = () => UK.reduce((a, k) => a + S.units[k].n, 0);
  const todayCount = () => (S.day === today() ? S.today : 0);
  function rankOf(xp) { let i = 0; while (i + 1 < RANKS.length && xp >= RANKS[i + 1][0]) i++; return i; }
  const fmtAns = q => (q.type === 'mcq' ? esc(q.options[q.answer]) : (Number.isInteger(q.answer) ? String(q.answer) : String(Math.round(q.answer * 100) / 100)) + (q.unitLabel ? ' ' + q.unitLabel : ''));

  /* ---------- questions ---------- */
  function bankQ(b) {
    const order = b.o.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) { const j = rnd(i + 1); [order[i], order[j]] = [order[j], order[i]]; }
    return { k: 'b', id: b.id, unit: b.u, type: 'mcq', prompt: '<p>' + esc(b.q) + '</p>', options: order.map(i => b.o[i]), answer: order.indexOf(b.a), steps: esc(b.e), hint: '', tag: '', xp: 10, visual: '' };
  }
  function genQ(g, seed) { const q = G.make(g, seed); q.k = 'g'; q.xp = 20; return q; }
  function makeQ(u, m) {
    const gens = G.BY_UNIT[u];
    const useGen = m === 'prob' || (m === 'mix' && Math.random() < (u === 'c' ? 0.3 : 0.55));
    if (useGen) return genQ(gens[rnd(gens.length)], (Math.random() * 4294967296) >>> 0);
    let pool = BANK.filter(b => b.u === u && !recent.includes(b.id));
    if (!pool.length) pool = BANK.filter(b => b.u === u);
    const b = pool[rnd(pool.length)];
    recent.push(b.id); if (recent.length > 8) recent.shift();
    return bankQ(b);
  }
  const fromRef = m => (m.k === 'g' ? genQ(m.g, m.s) : bankQ(BANK.find(b => b.id === m.id)));
  const refOf = q => (q.k === 'g' ? { k: 'g', g: q.g, s: q.seed } : { k: 'b', id: q.id });
  const sameRef = (a, b) => a.k === b.k && (a.k === 'g' ? a.g === b.g && a.s === b.s : a.id === b.id);

  function nextQ() {
    answered = false;
    if (boss) {
      if (boss.lives <= 0 || boss.i >= boss.n) { endBoss(); return; }
      cur = makeQ(UK[rnd(UK.length)], 'mix');
    } else if (review) {
      if (!S.mist.length) { review = false; renderModes(); cur = makeQ(sel, mode); }
      else cur = fromRef(S.mist[0]);
    } else cur = makeQ(sel, mode);
    renderQ();
  }

  const heart = full => '<svg width="20" height="18" viewBox="0 0 24 22" aria-hidden="true"><path d="M12 21 2.5 11.5a5.5 5.5 0 0 1 9.5-6.3 5.5 5.5 0 0 1 9.5 6.3z" fill="' + (full ? '#ff8fa3' : 'none') + '" stroke="#ff8fa3" stroke-width="2"/></svg>';
  function renderQ() {
    const u = UNITS.find(x => x.k === cur.unit);
    let extra = '';
    if (boss) extra = '<span class="hearts" aria-label="' + boss.lives + ' lives left">' + [0, 1, 2].map(i => heart(i < boss.lives)).join('') + '</span><span>Boss question ' + (boss.i + 1) + ' of ' + boss.n + '</span>';
    else if (review) extra = '<span>Review: ' + S.mist.length + ' left</span>';
    const answerArea = cur.type === 'mcq'
      ? '<div class="opts" role="group" aria-label="Answer options">' + cur.options.map((o, i) => '<button class="opt" type="button" data-i="' + i + '"><span class="key">' + (i + 1) + '</span><span>' + esc(o) + '</span></button>').join('') + '</div>'
      : '<form class="numf" id="numf" autocomplete="off"><label for="ans">Your answer</label><div class="row"><input id="ans" type="text" inputmode="decimal" placeholder="Type a number">' + (cur.unitLabel ? '<span class="ul">' + esc(cur.unitLabel) + '</span>' : '') + '<button class="btn pri" type="submit">Check</button></div></form>';
    $('card').innerHTML =
      '<div class="qhead"><span class="chip">' + u.name + '</span><span>' + (cur.k === 'g' ? 'Problem' : 'Concept') + ' · +' + cur.xp + ' XP</span>' + extra + '</div>' +
      '<div class="qbody">' + cur.prompt + '</div>' + answerArea +
      '<div class="tools">' + (cur.hint ? '<button class="btn ghost" type="button" id="hintBtn">Hint (half XP)</button>' : '') + (boss ? '' : '<button class="btn ghost" type="button" id="skipBtn">Skip</button>') + '</div>' +
      '<div class="hint" id="hintBox" hidden></div><div class="fb" id="fb" hidden></div>';
    const inp = $('ans');
    if (inp && window.matchMedia('(min-width: 700px)').matches) inp.focus({ preventScroll: true });
  }

  function submit(given) {
    if (answered || !cur) return;
    let ok;
    if (cur.type === 'mcq') ok = given === cur.answer;
    else {
      const v = parseFloat(String(given).trim().replace(/,/g, ''));
      if (!Number.isFinite(v)) { const i = $('ans'); if (i) { i.classList.add('bad'); i.focus(); } return; }
      ok = Math.abs(v - cur.answer) <= (cur.tol || 0) + 1e-9;
    }
    answered = true; answeredAt = Date.now();
    const gain = record(ok);
    showFeedback(ok, gain, given);
  }

  function record(ok) {
    if (S.day !== today()) { S.day = today(); S.today = 0; }
    S.today++;
    const u = S.units[cur.unit];
    u.n++; u.h.push(ok ? 1 : 0); if (u.h.length > 10) u.h.shift();
    let gain = 0;
    if (ok) {
      u.ok++; S.streak++; S.best = Math.max(S.best, S.streak);
      gain = cur.xp + Math.min(S.streak, 10);
      if (cur.usedHint) gain = Math.round(gain / 2);
      S.xp += gain;
      if (cur.tag) S.tags[cur.tag] = (S.tags[cur.tag] || 0) + 1;
    } else S.streak = 0;
    const ref = refOf(cur);
    if (review) {
      const i = S.mist.findIndex(m => sameRef(m, ref));
      if (i >= 0) { S.mist.splice(i, 1); if (ok) S.fixed++; else S.mist.push(ref); }
    } else if (!ok && !S.mist.some(m => sameRef(m, ref))) { S.mist.push(ref); if (S.mist.length > MAXMIST) S.mist.shift(); }
    if (boss) { boss.i++; if (ok) boss.ok++; else boss.lives--; }
    checkBadges(); save(); renderStats(); renderSide(); renderModes(); drawMap();
    return gain;
  }

  const ICON_OK = '<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="none" stroke="currentColor" stroke-width="2"/><path d="m7 12.5 3.2 3.2L17 9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const ICON_MISS = '<svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 8l8 8M16 8l-8 8" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
  function showFeedback(ok, gain, given) {
    document.querySelectorAll('.opt').forEach(b => {
      b.disabled = true; const i = +b.dataset.i;
      if (i === cur.answer) b.classList.add('right'); else if (i === given) b.classList.add('wrong');
    });
    const inp = $('ans'); if (inp) inp.disabled = true;
    document.querySelectorAll('#numf button, #hintBtn, #skipBtn').forEach(b => { b.disabled = true; });
    const fb = $('fb');
    const last = boss && (boss.lives <= 0 || boss.i >= boss.n);
    fb.innerHTML = '<p class="res ' + (ok ? 'ok' : 'miss') + '">' + (ok ? ICON_OK + 'Correct' + (gain ? '<span class="gain">+' + gain + ' XP</span>' : '') : ICON_MISS + 'Not quite') + '</p>' +
      (ok && cur.type === 'mcq' ? '' : '<p>Answer: <b>' + fmtAns(cur) + '</b></p>') +
      '<div class="steps">' + cur.steps + '</div>' + (cur.visual || '') +
      '<div class="next"><button class="btn pri" type="button" id="nextBtn">' + (last ? 'See result' : 'Next question') + '</button><span class="dim">or press Enter</span></div>';
    fb.hidden = false;
    setTimeout(() => { const nb = $('nextBtn'); if (nb) nb.focus({ preventScroll: true }); }, 60);
  }

  function startBoss() { boss = { i: 0, n: 10, lives: 3, ok: 0 }; review = false; renderModes(); nextQ(); }
  function endBoss() {
    const won = boss.lives > 0, b = boss;
    if (won) { S.xp += 60; S.boss++; checkBadges(); save(); renderStats(); }
    boss = null; renderModes();
    $('card').innerHTML = '<div class="end"><h2>' + (won ? 'Boss defeated' : 'Out of lives') + '</h2><p class="dim">' + b.ok + ' of ' + b.i + ' correct' + (won ? ', +60 XP bonus' : '. Missed questions are waiting in Review.') + '</p>' +
      '<div class="row"><button class="btn pri" type="button" id="againBtn">Play again</button><button class="btn" type="button" id="leaveBtn">Back to ' + UNITS.find(u => u.k === sel).name + '</button></div></div>';
    $('againBtn').focus({ preventScroll: true });
  }

  function checkBadges() {
    const t = S.tags;
    const cond = { boot: answeredTotal() > 0, hot: S.best >= 10, fork: (t.fork || 0) >= 5, gantt: (t.sched || 0) >= 5, pager: (t.pr || 0) >= 5, bank: (t.bank || 0) >= 3, boss: S.boss >= 1, debug: S.fixed >= 10, kernel: UK.every(k => mastery(k) >= 80) };
    for (const b of BADGES) if (cond[b.id] && !S.badges[b.id]) { S.badges[b.id] = 1; toast('Badge unlocked: ' + b.name); }
  }
  let toastTimer = 0;
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2600); }

  /* ---------- rendering ---------- */
  function renderStats() {
    const ri = rankOf(S.xp), lo = RANKS[ri][0], hi = RANKS[ri + 1] ? RANKS[ri + 1][0] : null;
    $('rankName').textContent = RANKS[ri][1];
    $('xpTxt').textContent = S.xp.toLocaleString('en-US');
    $('nextTxt').textContent = hi ? (hi - S.xp) + ' XP to ' + RANKS[ri + 1][1] : 'top rank reached';
    const pct = hi ? Math.round((S.xp - lo) / (hi - lo) * 100) : 100;
    $('xpFill').style.width = pct + '%'; $('xpBarWrap').setAttribute('aria-valuenow', pct);
    $('streakV').textContent = S.streak; $('bestV').textContent = S.best;
    const tc = todayCount(); $('todayV').textContent = tc + '/' + GOAL;
    $('goalArc').setAttribute('stroke-dasharray', (Math.min(tc, GOAL) / GOAL * 88) + ' 88');
  }
  function renderModes() {
    document.querySelectorAll('.seg button').forEach(b => b.setAttribute('aria-pressed', String(!boss && !review && b.dataset.m === mode)));
    $('bossBtn').classList.toggle('on', !!boss); $('revBtn').classList.toggle('on', review);
    $('revN').textContent = S.mist.length;
  }
  function renderSide() {
    const u = UNITS.find(x => x.k === sel), st = S.units[sel], m = mastery(sel);
    $('station').innerHTML = '<h2>' + u.name + '</h2><p class="dim" style="margin:0">' + u.full + '</p>' +
      '<div class="meter"><i style="width:' + m + '%"></i></div>' +
      '<div class="kv"><span>Mastery (last 10)</span><b>' + m + '%</b></div>' +
      '<div class="kv"><span>Answered</span><b>' + st.n + '</b></div>' +
      '<div class="kv"><span>Accuracy</span><b>' + (st.n ? Math.round(st.ok / st.n * 100) + '%' : 'none yet') + '</b></div>' +
      '<p class="types">Problem types: ' + u.types + '.</p>';
    $('badges').innerHTML = BADGES.map(b => {
      const got = !!S.badges[b.id];
      return '<li class="' + (got ? 'got' : '') + '" title="' + esc(b.d) + '"><svg width="40" height="44" viewBox="0 0 40 44" aria-hidden="true"><path d="M20 2 37 12v20L20 42 3 32V12z" fill="' + (got ? '#ff8fa3' : 'none') + '" stroke="' + (got ? '#ff8fa3' : '#4b3454') + '" stroke-width="2"/>' +
        (got ? '<path d="m13 22 5 5 9-10" fill="none" stroke="#2a1020" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>' : '<circle cx="20" cy="22" r="3" fill="#4b3454"/>') + '</svg>' + b.name + '<span class="sr"> (' + (got ? 'earned' : 'locked') + ': ' + esc(b.d) + ')</span></li>';
    }).join('');
  }

  const mapBox = $('map'), mapSvg = $('mapSvg');
  function drawMap() {
    const W = mapBox.clientWidth, H = mapBox.clientHeight;
    if (!W || !H) return;
    const two = W < 640;
    const pts = UNITS.map((u, i) => {
      if (!two) { const m = 58; return { x: m + i * (W - 2 * m) / 5, y: H * 0.40 + (i % 2 ? 24 : -24) }; }
      const row = i < 3 ? 0 : 1, col = row === 0 ? i : 5 - i, m = 46;
      return { x: m + col * (W - 2 * m) / 2, y: row === 0 ? H * 0.2 : H * 0.66 };
    });
    const segPath = (a, b, i) => {
      if (two && i === 3) { const xr = Math.min(W - 10, a.x + 36); return 'M' + a.x + ',' + a.y + ' L' + xr + ',' + a.y + ' L' + xr + ',' + b.y + ' L' + b.x + ',' + b.y; }
      const s = Math.sign(b.x - a.x) || 1, dy = Math.abs(b.y - a.y), mx = (a.x + b.x) / 2;
      return 'M' + a.x + ',' + a.y + ' L' + (mx - s * dy / 2) + ',' + a.y + ' L' + (mx + s * dy / 2) + ',' + b.y + ' L' + b.x + ',' + b.y;
    };
    let h = '<defs><pattern id="pcb" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="#3a2643"/></pattern></defs>';
    h += '<rect x="0" y="0" width="' + W + '" height="' + H + '" rx="18" fill="url(#pcb)"/>';
    for (let i = 1; i < pts.length; i++) {
      const d = segPath(pts[i - 1], pts[i], i), done = mastery(UNITS[i - 1].k) >= 80;
      h += '<path d="' + d + '" fill="none" stroke="#1a0f1f" stroke-width="12" stroke-linejoin="round"/>';
      h += '<path d="' + d + '" fill="none" stroke="' + (done ? '#ff8fa3' : '#8f7aa8') + '" stroke-opacity="' + (done ? 1 : 0.55) + '" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>';
    }
    const R = 30, C = 2 * Math.PI * R;
    UNITS.forEach((u, i) => {
      const p = pts[i], m = mastery(u.k), on = u.k === sel;
      h += '<g class="st' + (on ? ' on' : '') + '" data-u="' + u.k + '" tabindex="0" role="button" aria-pressed="' + on + '" aria-label="' + u.name + ' station, ' + m + '% mastery" transform="translate(' + p.x + ',' + p.y + ')">' +
        '<rect x="-38" y="-38" width="76" height="76" rx="14" fill="transparent"/>' +
        '<circle class="pad" r="' + (R + 6) + '"/>' +
        '<circle class="ring" r="' + R + '" fill="none" stroke="#3a2643" stroke-width="6"/>' +
        (m > 0 ? '<circle r="' + R + '" fill="none" stroke="#ff8fa3" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + (C * m / 100) + ' ' + C + '" transform="rotate(-90)"/>' : '') +
        '<text class="pct" y="5">' + m + '%</text><text class="lbl" y="' + (R + 26) + '">' + u.name + '</text></g>';
    });
    const sp = pts[UK.indexOf(sel)];
    h += '<g class="tok" style="transform:translate(' + sp.x + 'px,' + (sp.y - 52) + 'px)" aria-hidden="true">' +
      '<path d="M-6 9v5M0 9v5M6 9v5M-6 -9v-5M0 -9v-5M6 -9v-5" stroke="#ff8fa3" stroke-width="2"/>' +
      '<rect x="-13" y="-9" width="26" height="18" rx="4" fill="#ff8fa3"/><circle cx="-7" cy="-3" r="1.8" fill="#2a1020"/></g>';
    mapSvg.innerHTML = h;
  }
  const mapObserver = new ResizeObserver(drawMap);
  mapObserver.observe(mapBox);

  function selectStation(k) {
    if (!UK.includes(k)) return;
    sel = k; review = false; boss = null;
    renderModes(); renderSide(); drawMap(); nextQ();
  }
  function renderAll() { renderStats(); renderModes(); renderSide(); drawMap(); }

  /* ---------- events ---------- */
  mapSvg.addEventListener('click', e => { const g = e.target.closest('[data-u]'); if (g) selectStation(g.dataset.u); });
  mapSvg.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { const g = e.target.closest('[data-u]'); if (g) { e.preventDefault(); selectStation(g.dataset.u); } } });
  document.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => { mode = b.dataset.m; review = false; boss = null; renderModes(); nextQ(); }));
  $('bossBtn').addEventListener('click', startBoss);
  $('revBtn').addEventListener('click', () => {
    if (!S.mist.length) { toast('No mistakes to review yet'); return; }
    review = true; boss = null; renderModes(); nextQ();
  });
  const card = $('card');
  card.addEventListener('click', e => {
    const opt = e.target.closest('.opt');
    if (opt && !opt.disabled) { submit(+opt.dataset.i); return; }
    const id = e.target.closest('button') && e.target.closest('button').id;
    if (id === 'skipBtn' && review && S.mist.length > 1) { S.mist.push(S.mist.shift()); save(); }
    if (id === 'nextBtn' && Date.now() - answeredAt < 300) return;
    if (id === 'nextBtn' || id === 'skipBtn' || id === 'leaveBtn') nextQ();
    else if (id === 'againBtn') startBoss();
    else if (id === 'hintBtn' && cur && !answered) { cur.usedHint = true; const hb = $('hintBox'); hb.textContent = cur.hint; hb.hidden = false; e.target.closest('button').disabled = true; }
  });
  card.addEventListener('submit', e => { e.preventDefault(); const i = $('ans'); if (i) submit(i.value); });
  card.addEventListener('input', e => { if (e.target.id === 'ans') e.target.classList.remove('bad'); });
  document.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Enter' && answered && $('nextBtn') && (!document.activeElement || document.activeElement.id !== 'nextBtn')) { e.preventDefault(); if (Date.now() - answeredAt >= 300) nextQ(); return; }
    if (!answered && cur && cur.type === 'mcq' && /^[1-4]$/.test(e.key) && document.activeElement.tagName !== 'INPUT') {
      const i = +e.key - 1; if (i < cur.options.length) submit(i);
    }
  });
  let resetTimer = 0;
  $('resetBtn').addEventListener('click', e => {
    const b = e.currentTarget;
    if (!b.classList.contains('arm')) { b.classList.add('arm'); b.textContent = 'Click again to erase all progress'; resetTimer = setTimeout(() => { b.classList.remove('arm'); b.textContent = 'Reset progress'; }, 4000); return; }
    clearTimeout(resetTimer); b.classList.remove('arm'); b.textContent = 'Reset progress';
    S = fresh(); boss = null; review = false; save(); renderAll(); nextQ(); toast('Progress reset');
  });

  /* ---------- boot ---------- */
  function start(data) {
    if (data && data.S) S = norm(data.S);
    else { const l = loadLocal(); if (l) S = norm(l); }
    if (data && UK.includes(data.sel)) sel = data.sel;
    if (data && ['mix', 'concept', 'prob'].includes(data.mode)) mode = data.mode;
    renderAll(); nextQ();
  }
  start({});
}
