/* OS Quest: seeded problem generators. Each returns a question object:
   {g, seed, unit, tag, type:'num'|'mcq', prompt, answer, tol, options?, unitLabel?, hint, steps, visual} */
(function (root) {
  'use strict';

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const ri = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  const pick = (r, a) => a[Math.floor(r() * a.length)];
  function shuffle(r, a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const code = s => '<pre class="code">' + esc(s) + '</pre>';
  const r2 = x => Math.round(x * 100) / 100;
  const nf = x => { const v = r2(x); return Number.isInteger(v) ? String(v) : String(v); };
  function human(b) {
    const u = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB']; let i = 0;
    while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; }
    const v = Math.round(b * 100) / 100;
    return (Number.isInteger(v) ? v : v.toFixed(2)) + ' ' + u[i];
  }
  const sup = n => '2<sup>' + n + '</sup>';
  function mcq(r, correct, distract) {
    const seen = new Set([correct]); const opts = [correct];
    for (const d of distract) { if (!seen.has(d) && opts.length < 4) { seen.add(d); opts.push(d); } }
    const sh = shuffle(r, opts);
    return { options: sh, answer: sh.indexOf(correct) };
  }
  function table(head, rows, cls) {
    return '<div class="scroll"><table class="tbl ' + (cls || '') + '"><thead><tr>' + head.map(h => '<th>' + h + '</th>').join('') +
      '</tr></thead><tbody>' + rows.map(r => '<tr>' + r.map(c => '<td>' + c + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
  }

  /* ---------------- Processes ---------------- */
  function buildExpr(r, n) { if (n === 1) return { t: 'f' }; const k = ri(r, 1, n - 1); return { t: r() < 0.5 ? '&&' : '||', a: buildExpr(r, k), b: buildExpr(r, n - k) }; }
  function labelExpr(node, c) { c = c || { i: 0 }; if (node.t === 'f') node.id = ++c.i; else { labelExpr(node.a, c); labelExpr(node.b, c); } return node; }
  function showExpr(node) { const s = x => x.t === 'f' ? 'fork()' : '(' + showExpr(x) + ')'; return node.t === 'f' ? 'fork()' : s(node.a) + ' ' + node.t + ' ' + s(node.b); }
  function runExpr(node, path) {
    path = path || [];
    if (node.t === 'f') return [{ v: true, path: path.concat('F' + node.id + ' parent') }, { v: false, path: path.concat('F' + node.id + ' child') }];
    const out = [];
    for (const o of runExpr(node.a, path)) {
      const skip = node.t === '&&' ? !o.v : o.v;
      if (skip) out.push(o); else out.push.apply(out, runExpr(node.b, o.path));
    }
    return out;
  }
  function gFork(seed) {
    const r = rng(seed), kind = ri(r, 0, 3);
    let prompt, answer, steps, hint;
    if (kind === 0) {
      const n = ri(r, 2, 5);
      prompt = 'How many times is <b>x</b> printed? (fork never fails)' + code('for (i = 0; i < ' + n + '; i++)\n    fork();\nprintf("x\\n");');
      answer = 2 ** n; hint = 'n forks run by every process give 2^n processes.';
      steps = 'Every process executes all ' + n + ' forks, so the count doubles each time: ' + sup(n) + ' = ' + answer + ' processes, and each prints once.';
    } else if (kind === 1) {
      const n = ri(r, 2, 4); const terms = []; for (let i = 1; i <= n; i++) terms.push(2 ** i);
      prompt = 'How many times is <b>x</b> printed? (fork never fails)' + code('for (i = 0; i < ' + n + '; i++) {\n    fork();\n    printf("x\\n");\n}');
      answer = 2 ** (n + 1) - 2; hint = 'Count the processes alive right after each iteration\'s fork.';
      steps = 'After the fork in iteration i there are ' + sup('i+1') + ' processes, each printing once: ' + terms.join(' + ') + ' = ' + answer + ' (= ' + sup(n + 1) + ' − 2).';
    } else if (kind === 2) {
      const n = ri(r, 1, 3);
      prompt = 'How many <b>child</b> processes are created (not counting the original)?' + code('for (i = 0; i < ' + n + '; i++) {\n    fork();\n    fork();\n}');
      answer = 2 ** (2 * n) - 1; hint = 'Total forks executed in sequence = 2n.';
      steps = (2 * n) + ' forks run in sequence, giving ' + sup(2 * n) + ' = ' + (2 ** (2 * n)) + ' processes in total. Minus the original: ' + answer + ' children.';
    } else {
      const tree = labelExpr(buildExpr(r, ri(r, 2, 3)));
      const out = runExpr(tree);
      prompt = 'How many times is <b>x</b> printed? (fork never fails)' + code(showExpr(tree) + ';\nprintf("x\\n");');
      answer = out.length; hint = 'fork() is true in the parent, false (0) in the child. && skips its right side on false, || on true.';
      steps = 'Forks are numbered F1, F2… left to right. Every surviving path is one process that reaches printf:<ul>' +
        out.map(o => '<li>' + o.path.join(' → ') + ' <span class="dim">(' + (o.v ? 'true' : 'false') + ')</span></li>').join('') + '</ul>' + answer + ' processes print.';
    }
    return { g: 'fork', seed, unit: 'p', tag: 'fork', type: 'num', prompt, answer, tol: 0, hint, steps, visual: '' };
  }

  /* ---------------- Scheduling ---------------- */
  const ALGO_NAME = { FCFS: 'FCFS', SJF: 'SJF (non-preemptive)', SRTF: 'SRTF (preemptive SJF)', RR2: 'Round Robin, q = 2', RR3: 'Round Robin, q = 3', PRI: 'Priority (non-preemptive)', PPRI: 'Priority (preemptive)' };
  function schedule(ps, algo) {
    const P = ps.map(p => Object.assign({}, p, { rem: p.bt, ct: 0 }));
    const segs = [];
    const push = (id, a, b) => { const L = segs[segs.length - 1]; if (L && L.id === id && L.b === a) L.b = b; else segs.push({ id, a, b }); };
    const byArr = (x, y) => x.at - y.at || x.id - y.id;
    const nextArrival = () => Math.min.apply(null, P.filter(p => p.rem > 0).map(p => p.at));
    let t = 0, done = 0;
    if (algo.startsWith('RR')) {
      const q = +algo.slice(2), order = P.slice().sort(byArr), Q = []; let nx = 0;
      const admit = T => { while (nx < order.length && order[nx].at <= T) Q.push(order[nx++]); };
      admit(0);
      while (done < P.length) {
        if (!Q.length) { const nt = order[nx].at; push(0, t, nt); t = nt; admit(t); continue; }
        const p = Q.shift(), run = Math.min(q, p.rem);
        push(p.id, t, t + run); t += run; p.rem -= run; admit(t);
        if (p.rem > 0) Q.push(p); else { p.ct = t; done++; }
      }
    } else if (algo === 'SRTF' || algo === 'PPRI') {
      const key = algo === 'SRTF' ? p => p.rem : p => p.pr; let cur = null;
      while (done < P.length) {
        const ready = P.filter(p => p.at <= t && p.rem > 0);
        if (!ready.length) { const nt = nextArrival(); push(0, t, nt); t = nt; cur = null; continue; }
        let best = ready.slice().sort((x, y) => key(x) - key(y) || byArr(x, y))[0];
        if (cur && cur.rem > 0 && key(cur) === key(best)) best = cur;
        cur = best; push(cur.id, t, t + 1); cur.rem--; t++;
        if (cur.rem === 0) { cur.ct = t; done++; cur = null; }
      }
    } else {
      const key = algo === 'FCFS' ? () => 0 : algo === 'SJF' ? p => p.bt : p => p.pr;
      while (done < P.length) {
        const ready = P.filter(p => p.at <= t && p.rem > 0);
        if (!ready.length) { const nt = nextArrival(); push(0, t, nt); t = nt; continue; }
        const p = ready.sort((x, y) => key(x) - key(y) || byArr(x, y))[0];
        push(p.id, t, t + p.rem); t += p.rem; p.rem = 0; p.ct = t; done++;
      }
    }
    P.forEach(p => { p.tat = p.ct - p.at; p.wt = p.tat - p.bt; });
    return { P, segs };
  }
  function gantt(segs) {
    return '<div class="gantt">' + segs.map(s => '<div class="seg ' + (s.id ? 'p' + ((s.id - 1) % 5 + 1) : 'idle') + '" style="flex-grow:' + (s.b - s.a) + '"><b>' + (s.id ? 'P' + s.id : 'idle') + '</b><small>' + s.a + '–' + s.b + '</small></div>').join('') + '</div>';
  }
  function gSched(seed) {
    const r = rng(seed);
    const algo = pick(r, ['FCFS', 'SJF', 'SRTF', 'RR2', 'RR3', 'PRI', 'PPRI']);
    const n = ri(r, 4, 5), ps = [];
    for (let i = 0; i < n; i++) ps.push({ id: i + 1, at: i === 0 ? 0 : ri(r, 0, 8), bt: ri(r, 1, 8), pr: ri(r, 1, 5) });
    const { P, segs } = schedule(ps, algo);
    const usesPr = algo === 'PRI' || algo === 'PPRI';
    const metric = pick(r, ['wt', 'tat', 'ct']);
    const target = pick(r, P);
    const avg = k => P.reduce((s, p) => s + p[k], 0) / P.length;
    let question, answer;
    if (metric === 'wt') { question = 'What is the <b>average waiting time</b>? (2 decimals)'; answer = avg('wt'); }
    else if (metric === 'tat') { question = 'What is the <b>average turnaround time</b>? (2 decimals)'; answer = avg('tat'); }
    else { question = 'What is the <b>completion time of P' + target.id + '</b>?'; answer = target.ct; }
    const head = ['Process', 'Arrival', 'Burst'].concat(usesPr ? ['Priority'] : []);
    const prompt = '<p>Scheduling: <b>' + ALGO_NAME[algo] + '</b>' + (usesPr ? ' (lower number = higher priority)' : '') + '.</p>' +
      table(head, ps.map(p => ['P' + p.id, p.at, p.bt].concat(usesPr ? [p.pr] : [])), 'num') +
      '<p class="dim">Ties: earlier arrival, then lower process number. A running process is not preempted on a tie. In RR, a process arriving as a quantum ends joins the queue first. No switch overhead.</p><p>' + question + '</p>';
    const rows = P.map(p => ['P' + p.id, p.at, p.bt, p.ct, p.tat, p.wt]);
    rows.push(['<b>Average</b>', '', '', '', '<b>' + nf(avg('tat')) + '</b>', '<b>' + nf(avg('wt')) + '</b>']);
    const steps = 'Draw the Gantt chart, then TAT = CT − AT and WT = TAT − BT for each process.' +
      table(['Process', 'AT', 'BT', 'CT', 'TAT', 'WT'], rows, 'num');
    const hint = metric === 'ct' ? 'Simulate the Gantt chart and read off when P' + target.id + ' finishes.' : 'TAT = CT − AT, WT = TAT − BT. Average over all processes.';
    return { g: 'sched', seed, unit: 's', tag: 'sched', type: 'num', prompt, answer, tol: metric === 'ct' ? 0 : 0.011, hint, steps, visual: gantt(segs) };
  }
  function gExp(seed) {
    const r = rng(seed), a = pick(r, [0.25, 0.5, 0.75]), tau0 = pick(r, [6, 8, 10, 12]);
    const ts = [ri(r, 2, 12), ri(r, 2, 12), ri(r, 2, 12)];
    let tau = tau0; const lines = [];
    ts.forEach((t, i) => { const nt = a * t + (1 - a) * tau; lines.push('τ<sub>' + (i + 1) + '</sub> = ' + a + '·' + t + ' + ' + (1 - a) + '·' + nf(tau) + ' = ' + nf(nt)); tau = nt; });
    const prompt = '<p>Predict CPU bursts with exponential averaging <b>τ<sub>n+1</sub> = α·t<sub>n</sub> + (1 − α)·τ<sub>n</sub></b>, with α = ' + a + ' and initial guess τ<sub>0</sub> = ' + tau0 + '.</p><p>The actual bursts were t<sub>0</sub> = ' + ts[0] + ', t<sub>1</sub> = ' + ts[1] + ', t<sub>2</sub> = ' + ts[2] + '. What is <b>τ<sub>3</sub></b>? (2 decimals)</p>';
    return { g: 'exp', seed, unit: 's', tag: 'sched', type: 'num', prompt, answer: tau, tol: 0.011, hint: 'Apply the formula three times, feeding each prediction into the next.', steps: lines.join('<br>'), visual: '' };
  }
  function gRRq(seed) {
    const r = rng(seed), n = pick(r, [4, 5, 6, 10]), s = pick(r, [1, 2, 5]), q = ri(r, 4, 25) * 2, t = (n - 1) * q + n * s;
    const prompt = '<p>' + n + ' processes share the CPU under Round Robin and each always uses its full quantum. Every context switch costs ' + s + ' ms.</p><p>What is the <b>largest quantum q (ms)</b> that guarantees each process gets the CPU again within ' + t + ' ms after its turn ends?</p>';
    const steps = 'While one process waits, the other ' + (n - 1) + ' run q each and there are ' + n + ' switches: (n − 1)q + n·s ≤ t → q ≤ (' + t + ' − ' + n + '·' + s + ') / ' + (n - 1) + ' = ' + q + ' ms.';
    return { g: 'rrq', seed, unit: 's', tag: 'sched', type: 'num', prompt, answer: q, tol: 0, unitLabel: 'ms', hint: '(n − 1)·q + n·s ≤ t', steps, visual: '' };
  }

  /* ---------------- Synchronization ---------------- */
  function gSem(seed) {
    const r = rng(seed), k = ri(r, 0, 4), len = ri(r, 6, 10), ops = [];
    for (let i = 0; i < len; i++) ops.push(r() < 0.58 ? 'P' : 'V');
    const nP = ops.filter(o => o === 'P').length, nV = len - nP, fin = k - nP + nV;
    const askBlocked = r() < 0.5;
    const prompt = '<p>A counting semaphore S uses the blocking implementation (wait decrements and blocks if S &lt; 0; signal increments and wakes one waiter if S ≤ 0). S starts at <b>' + k + '</b>.</p><p>Different processes then execute, in order: <b class="mono">' + ops.join(' ') + '</b> (P = wait, V = signal).</p><p>' +
      (askBlocked ? 'How many processes are <b>blocked</b> on S at the end?' : 'What is the <b>final value</b> of S?') + '</p>';
    const steps = 'Final S = initial − #P + #V = ' + k + ' − ' + nP + ' + ' + nV + ' = <b>' + fin + '</b>. ' + (fin < 0 ? 'A value of ' + fin + ' means ' + (-fin) + ' process(es) are waiting.' : 'S ≥ 0, so nobody is waiting.');
    return { g: 'sem', seed, unit: 'c', tag: 'sem', type: 'num', prompt, answer: askBlocked ? Math.max(0, -fin) : fin, tol: 0, hint: 'S = initial − #P + #V; a negative value −k means k processes are blocked.', steps, visual: '' };
  }

  /* ---------------- Memory ---------------- */
  function gPT(seed) {
    const r = rng(seed), LA = pick(r, [32, 34, 36, 40]), p = ri(r, 10, 14), PA = ri(r, 28, 36), extra = pick(r, [0, 2, 4, 6]);
    const fb = PA - p, pteBits = fb + extra, pteB = Math.ceil(pteBits / 8), entries = 2 ** (LA - p), mb = entries * pteB / 2 ** 20;
    const prompt = '<p>Logical address: <b>' + LA + ' bits</b>. Physical address: <b>' + PA + ' bits</b>. Page size: <b>' + human(2 ** p) + '</b>. Each page-table entry holds the frame number plus ' + extra + ' control bits, rounded up to whole bytes.</p><p>Size of a <b>single-level page table</b>, in MB?</p>';
    const steps = 'Offset = ' + p + ' bits → pages = ' + sup(LA + '−' + p) + ' = ' + sup(LA - p) + '. Frame bits = ' + PA + ' − ' + p + ' = ' + fb + '; PTE = ' + fb + ' + ' + extra + ' = ' + pteBits + ' bits → ' + pteB + ' B. Size = ' + sup(LA - p) + ' × ' + pteB + ' B = <b>' + nf(mb) + ' MB</b>.';
    return { g: 'pt', seed, unit: 'm', tag: 'paging', type: 'num', prompt, answer: mb, tol: 0.011, unitLabel: 'MB', hint: 'Table size = #pages × PTE size; PTE ≥ frame bits + control bits.', steps, visual: '' };
  }
  function gTrans(seed) {
    const r = rng(seed), p = pick(r, [6, 7, 8, 9, 10]), size = 2 ** p, np = pick(r, [4, 6, 8]);
    const frames = shuffle(r, Array.from({ length: 16 }, (_, i) => i)).slice(0, np);
    const vpn = ri(r, 0, np - 1), off = ri(r, 0, size - 1), va = vpn * size + off, pa = frames[vpn] * size + off;
    const prompt = '<p>Page size <b>' + size + ' B</b>. Page table (page → frame), pages 0–' + (np - 1) + ': <b class="mono">[' + frames.join(', ') + ']</b>.</p><p>Translate virtual address <b>' + va + '</b> (decimal) to a <b>physical address</b> (decimal).</p>';
    const steps = 'Page = ⌊' + va + ' / ' + size + '⌋ = ' + vpn + ', offset = ' + va + ' mod ' + size + ' = ' + off + '. Frame = table[' + vpn + '] = ' + frames[vpn] + '. PA = ' + frames[vpn] + ' × ' + size + ' + ' + off + ' = <b>' + pa + '</b>.';
    return { g: 'trans', seed, unit: 'm', tag: 'paging', type: 'num', prompt, answer: pa, tol: 0, hint: 'page = VA div size, offset = VA mod size, PA = frame × size + offset.', steps, visual: '' };
  }
  function gMulti(seed) {
    const r = rng(seed), VA = pick(r, [32, 36, 39, 40, 44, 48]), p = pick(r, [10, 11, 12, 13, 14]), e = pick(r, [2, 3]);
    const k = p - e, vpn = VA - p, L = Math.ceil(vpn / k), outer = vpn - (L - 1) * k, askAcc = r() < 0.35;
    const split = [outer].concat(Array(L - 1).fill(k)).concat([p]).join(' | ');
    const prompt = '<p>Virtual address: <b>' + VA + ' bits</b>. Page size: <b>' + human(2 ** p) + '</b>. PTE size: <b>' + (2 ** e) + ' B</b>. Every page table, at every level, must fit in one page.</p><p>' +
      (askAcc ? 'How many <b>memory accesses</b> does one reference need with no TLB (include the data access)?' : 'How many <b>levels of paging</b> are needed?') + '</p>';
    const steps = 'Offset = ' + p + ' bits. Entries per page = ' + human(2 ** p).replace(' ', '&nbsp;') + ' / ' + (2 ** e) + ' B = ' + sup(k) + ' → ' + k + ' bits per level. VPN = ' + VA + ' − ' + p + ' = ' + vpn + ' bits → levels = ⌈' + vpn + ' / ' + k + '⌉ = ' + L + '. Split: <b class="mono">' + split + '</b>.' + (askAcc ? ' Accesses = ' + L + ' page-table levels + 1 data = <b>' + (L + 1) + '</b>.' : '');
    return { g: 'multi', seed, unit: 'm', tag: 'paging', type: 'num', prompt, answer: askAcc ? L + 1 : L, tol: 0, hint: 'k = log2(page size / PTE size) bits per level; levels = ⌈VPN bits / k⌉.', steps, visual: '' };
  }
  function gEMAT(seed) {
    const r = rng(seed), h = pick(r, [0.8, 0.85, 0.9, 0.95, 0.98, 0.99]), t = pick(r, [10, 20, 30]), m = pick(r, [50, 80, 100, 120, 150]), k = pick(r, [1, 1, 2, 3]);
    const E = h * (t + m) + (1 - h) * (t + (k + 1) * m), hp = Math.round(h * 100);
    const prompt = '<p>TLB lookup <b>' + t + ' ns</b>, memory access <b>' + m + ' ns</b>, TLB hit ratio <b>' + hp + '%</b>. The page table has <b>' + k + ' level' + (k > 1 ? 's' : '') + '</b> in memory; the TLB is checked first (its time is spent on a miss too). No page faults.</p><p><b>Effective memory access time</b>, in ns? (2 decimals)</p>';
    const steps = 'EMAT = h(t + m) + (1 − h)(t + (k + 1)m) = ' + h + '(' + t + ' + ' + m + ') + ' + r2(1 - h) + '(' + t + ' + ' + (k + 1) + '·' + m + ') = <b>' + nf(E) + ' ns</b>.';
    return { g: 'emat', seed, unit: 'm', tag: 'tlb', type: 'num', prompt, answer: E, tol: 0.011, unitLabel: 'ns', hint: 'EMAT = h(t + m) + (1 − h)(t + (k + 1)m)', steps, visual: '' };
  }
  function gEAT(seed) {
    const r = rng(seed), m = pick(r, [100, 150, 200]), S = pick(r, [5, 8, 10, 20]), den = pick(r, [100000, 200000, 500000, 1000000]);
    const p = 1 / den, E = (1 - p) * m + p * S * 1e6;
    const prompt = '<p>Memory access <b>' + m + ' ns</b>. Average page-fault service time <b>' + S + ' ms</b>. Page-fault rate: <b>1 in ' + den.toLocaleString('en-US') + '</b> accesses.</p><p><b>Effective access time</b>, in ns? (2 decimals)</p>';
    const steps = 'EAT = (1 − p)·m + p·S, with S = ' + S + ' ms = ' + (S * 1e6).toLocaleString('en-US') + ' ns: (1 − 1/' + den + ')·' + m + ' + ' + (S * 1e6).toLocaleString('en-US') + '/' + den.toLocaleString('en-US') + ' ≈ <b>' + nf(E) + ' ns</b>.';
    return { g: 'eat', seed, unit: 'm', tag: 'vm', type: 'num', prompt, answer: E, tol: 0.011, unitLabel: 'ns', hint: 'EAT = (1 − p)·m + p·(fault service); convert ms to ns.', steps, visual: '' };
  }
  function replace(ref, F, algo) {
    const slots = [], fifo = [], last = {}, cols = []; let faults = 0;
    ref.forEach((x, i) => {
      let hit = slots.includes(x), victim = null;
      if (!hit) {
        faults++;
        if (slots.length < F) slots.push(x);
        else {
          if (algo === 'FIFO') victim = fifo.shift();
          else if (algo === 'LRU') victim = slots.slice().sort((a, b) => last[a] - last[b])[0];
          else {
            const nextUse = v => { const j = ref.indexOf(v, i + 1); return j < 0 ? Infinity : j; };
            victim = slots.slice().sort((a, b) => nextUse(b) - nextUse(a) || slots.indexOf(a) - slots.indexOf(b))[0];
            if (algo === 'OPT') { const fi = fifo.indexOf(victim); if (fi >= 0) fifo.splice(fi, 1); }
          }
          if (algo === 'LRU') { const fi = fifo.indexOf(victim); if (fi >= 0) fifo.splice(fi, 1); }
          slots[slots.indexOf(victim)] = x;
        }
        fifo.push(x);
      }
      last[x] = i;
      cols.push({ x, mem: slots.slice(), hit, victim });
    });
    return { faults, cols };
  }
  function frameGrid(cols, F) {
    let h = '<div class="scroll"><table class="tbl grid"><thead><tr><th>Ref</th>' + cols.map(c => '<th>' + c.x + '</th>').join('') + '</tr></thead><tbody>';
    for (let s = 0; s < F; s++) h += '<tr><th>F' + (s + 1) + '</th>' + cols.map(c => '<td' + (!c.hit && c.mem[s] === c.x ? ' class="new"' : '') + '>' + (c.mem[s] === undefined ? '' : c.mem[s]) + '</td>').join('') + '</tr>';
    h += '<tr class="flt"><th>Fault</th>' + cols.map(c => '<td>' + (c.hit ? '·' : 'F') + '</td>').join('') + '</tr></tbody></table></div>';
    return h;
  }
  function gPR(seed) {
    const r = rng(seed), F = pick(r, [3, 4]), algo = pick(r, ['FIFO', 'LRU', 'OPT']), len = ri(r, 10, 14), maxp = F + ri(r, 2, 3), ref = [];
    for (let i = 0; i < len; i++) { let x; do { x = ri(r, 0, maxp - 1); } while (ref.length && x === ref[ref.length - 1]); ref.push(x); }
    const res = replace(ref, F, algo);
    const name = { FIFO: 'FIFO', LRU: 'LRU', OPT: 'Optimal (OPT)' }[algo];
    const prompt = '<p>Reference string: <b class="mono">' + ref.join(' ') + '</b></p><p><b>' + F + ' frames</b>, initially empty, using <b>' + name + '</b> replacement. How many <b>page faults</b>?</p>';
    const rule = { FIFO: 'evict the page loaded earliest', LRU: 'evict the page used least recently', OPT: 'evict the page whose next use is farthest away (or never)' }[algo];
    return { g: 'pr', seed, unit: 'm', tag: 'pr', type: 'num', prompt, answer: res.faults, tol: 0, hint: algo + ': ' + rule + '. The first use of each page is always a fault.', steps: name + ' rule: ' + rule + '. Highlighted cells are pages just loaded; <b>' + res.faults + ' faults</b> in total.', visual: frameGrid(res.cols, F) };
  }
  function gIPT(seed) {
    const r = rng(seed), PA = ri(r, 30, 36), p = ri(r, 12, 14), e = pick(r, [4, 8, 16]), frames = 2 ** (PA - p), mb = frames * e / 2 ** 20;
    const prompt = '<p>Physical memory: <b>' + human(2 ** PA) + '</b>. Page size: <b>' + human(2 ** p) + '</b>. Each inverted-page-table entry is <b>' + e + ' B</b>.</p><p>Size of the <b>inverted page table</b>, in MB?</p>';
    const steps = 'One entry per frame: frames = ' + sup(PA) + ' / ' + sup(p) + ' = ' + sup(PA - p) + '. Size = ' + sup(PA - p) + ' × ' + e + ' B = <b>' + nf(mb) + ' MB</b> (it does not depend on the virtual address size).';
    return { g: 'ipt', seed, unit: 'm', tag: 'paging', type: 'num', prompt, answer: mb, tol: 0.011, unitLabel: 'MB', hint: 'One entry per physical frame.', steps, visual: '' };
  }

  /* ---------------- Deadlock ---------------- */
  function gDL(seed) {
    const r = rng(seed), v = ri(r, 0, 2), k = ri(r, 2, 5);
    let prompt, answer, steps;
    if (v === 0) {
      const n = ri(r, 3, 8); answer = n * (k - 1) + 1;
      prompt = '<p><b>' + n + ' processes</b> share identical units of one resource; each may need up to <b>' + k + ' units</b>.</p><p>What is the <b>minimum number of units</b> that makes deadlock impossible?</p>';
      steps = 'Worst case: every process holds k − 1 = ' + (k - 1) + ' and waits. One extra unit breaks it: n(k − 1) + 1 = ' + n + '·' + (k - 1) + ' + 1 = <b>' + answer + '</b>.';
    } else if (v === 1) {
      const R = ri(r, k + 1, 30); answer = Math.floor((R - 1) / (k - 1));
      prompt = '<p>A system has <b>' + R + ' identical units</b> of a resource; each process may need up to <b>' + k + ' units</b>.</p><p>What is the <b>maximum number of processes</b> for which deadlock is guaranteed impossible?</p>';
      steps = 'Need n(k − 1) + 1 ≤ R → n ≤ (R − 1)/(k − 1) = ' + (R - 1) + '/' + (k - 1) + ' → <b>' + answer + '</b>.';
    } else {
      const n = ri(r, 3, 8); answer = n * (k - 1);
      prompt = '<p><b>' + n + ' processes</b> each may need up to <b>' + k + ' units</b> of one resource.</p><p>What is the <b>largest number of units</b> for which deadlock is still possible?</p>';
      steps = 'With n(k − 1) = ' + n + '·' + (k - 1) + ' = <b>' + answer + '</b> units, every process can hold k − 1 and wait forever; one more unit removes the deadlock.';
    }
    return { g: 'dl', seed, unit: 'd', tag: 'dl', type: 'num', prompt, answer, tol: 0, hint: 'Deadlock-free ⇔ R ≥ n(k − 1) + 1.', steps, visual: '' };
  }
  function safety(alloc, need, avail) {
    const n = alloc.length, m = avail.length, work = avail.slice(), fin = Array(n).fill(false), seq = [], trace = [];
    let progress = true;
    while (progress) {
      progress = false;
      for (let i = 0; i < n; i++) {
        if (!fin[i] && need[i].every((x, j) => x <= work[j])) {
          for (let j = 0; j < m; j++) work[j] += alloc[i][j];
          fin[i] = true; seq.push(i); trace.push('P' + i + ' runs (Need ' + need[i].join(' ') + ' ≤ Work) → Work = (' + work.join(', ') + ')'); progress = true;
        }
      }
    }
    return { safe: fin.every(Boolean), seq, trace, work };
  }
  function gBank(seed) {
    const r = rng(seed), want = r() < 0.55, n = 5, m = 3;
    let alloc, need, avail, res;
    for (let tries = 0; tries < 400; tries++) {
      alloc = Array.from({ length: n }, () => Array.from({ length: m }, () => ri(r, 0, 3)));
      need = Array.from({ length: n }, () => Array.from({ length: m }, () => ri(r, 0, 4)));
      avail = Array.from({ length: m }, () => ri(r, 0, 3));
      res = safety(alloc, need, avail);
      if (res.safe === want) break;
    }
    const max = alloc.map((a, i) => a.map((x, j) => x + need[i][j]));
    const prompt = '<p>Banker\'s algorithm, resources A B C. Available = <b class="mono">(' + avail.join(', ') + ')</b>.</p>' +
      table(['Process', 'Allocation', 'Max'], alloc.map((a, i) => ['P' + i, a.join(' '), max[i].join(' ')]), 'mono') + '<p>Is the system in a <b>safe state</b>?</p>';
    const q = mcq(r, 'Safe', ['Unsafe']);
    q.options = ['Safe', 'Unsafe']; q.answer = res.safe ? 0 : 1;
    const steps = 'Need = Max − Allocation: ' + need.map((x, i) => 'P' + i + ' (' + x.join(' ') + ')').join(', ') + '. Start with Work = (' + avail.join(', ') + ').<ul>' + res.trace.map(t => '<li>' + t + '</li>').join('') + '</ul>' +
      (res.safe ? '<b>Safe</b>: sequence ⟨' + res.seq.map(i => 'P' + i).join(', ') + '⟩.' : '<b>Unsafe</b>: no unfinished process has Need ≤ Work (' + res.work.join(', ') + ').');
    return { g: 'bank', seed, unit: 'd', tag: 'bank', type: 'mcq', prompt, options: q.options, answer: q.answer, hint: 'Need = Max − Allocation; repeatedly run any process with Need ≤ Work and add back its Allocation.', steps, visual: '' };
  }

  /* ---------------- File systems ---------------- */
  function gInode(seed) {
    const r = rng(seed), d = pick(r, [10, 12]), L = pick(r, [1, 2, 3]), B = pick(r, [512, 1024, 2048, 4096, 8192]), ptr = pick(r, [4, 4, 8]);
    const size = (lv, pz) => { const P = B / pz; let s = d; for (let i = 1; i <= lv; i++) s += P ** i; return s * B; };
    const correct = human(size(L, ptr));
    const q = mcq(r, correct, [human(size(L - 1, ptr)), human(size(L + 1, ptr)), human(size(L, ptr === 4 ? 8 : 4)), human(size(L, ptr) * 2), human(size(L, ptr) / 2)]);
    const names = ['single', 'double', 'triple'].slice(0, L).map(x => 'one ' + x + '-indirect').join(', ');
    const P = B / ptr; const terms = [d].concat([1, 2, 3].slice(0, L).map(i => P + (i > 1 ? '<sup>' + i + '</sup>' : '')));
    const prompt = '<p>An inode has <b>' + d + ' direct</b> pointers and ' + names + ' pointer. Block size <b>' + B + ' B</b>, disk block address <b>' + ptr + ' B</b>.</p><p>What is the <b>maximum file size</b>?</p>';
    const steps = 'Pointers per block P = ' + B + ' / ' + ptr + ' = ' + P + '. Max size = (' + terms.join(' + ') + ') × ' + B + ' B = <b>' + correct + '</b>.';
    return { g: 'inode', seed, unit: 'f', tag: 'inode', type: 'mcq', prompt, options: q.options, answer: q.answer, hint: 'P = B / pointer size; max = (d + P + P² + P³) × B, dropping missing levels.', steps, visual: '' };
  }
  function gFAT(seed) {
    const r = rng(seed);
    if (r() < 0.6) {
      const a = ri(r, 29, 36), b = ri(r, 9, 13), e = pick(r, [2, 4]), mb = 2 ** (a - b) * e / 2 ** 20;
      const prompt = '<p>Disk size <b>' + human(2 ** a) + '</b>, block size <b>' + human(2 ** b) + '</b>, FAT entry <b>' + e + ' B</b>.</p><p>Size of the <b>FAT</b>, in MB?</p>';
      const steps = 'One entry per block: ' + sup(a) + ' / ' + sup(b) + ' = ' + sup(a - b) + ' entries × ' + e + ' B = <b>' + nf(mb) + ' MB</b>.';
      return { g: 'fat', seed, unit: 'f', tag: 'fat', type: 'num', prompt, answer: mb, tol: 0.011, unitLabel: 'MB', hint: 'FAT size = (#disk blocks) × entry size.', steps, visual: '' };
    }
    const N = pick(r, [12, 16, 28, 32]), b = ri(r, 9, 13), correct = human(2 ** (N + b));
    const q = mcq(r, correct, [human(2 ** (N + b - 3)), human(2 ** (N + b + 1)), human(2 ** (N + b - 1)), human(2 ** (N + 3))]);
    const prompt = '<p>FAT entries are <b>' + N + ' bits</b> wide and the block size is <b>' + human(2 ** b) + '</b>.</p><p>What is the <b>largest partition</b> this FAT can address?</p>';
    const steps = 'An ' + N + '-bit entry can name ' + sup(N) + ' blocks: ' + sup(N) + ' × ' + sup(b) + ' B = <b>' + correct + '</b>.';
    return { g: 'fat', seed, unit: 'f', tag: 'fat', type: 'mcq', prompt, options: q.options, answer: q.answer, hint: 'Max partition = 2^N × block size.', steps, visual: '' };
  }
  function gBitvec(seed) {
    const r = rng(seed), a = ri(r, 30, 40), b = ri(r, 9, 13), kb = 2 ** (a - b - 13);
    const prompt = '<p>Disk size <b>' + human(2 ** a) + '</b>, block size <b>' + human(2 ** b) + '</b>. Free space is tracked with a <b>bit vector</b>.</p><p>Size of the bit vector, in KB?</p>';
    const steps = 'One bit per block: ' + sup(a - b) + ' bits = ' + sup(a - b) + ' / 8 B = ' + sup(a - b - 3) + ' B = <b>' + kb + ' KB</b>.';
    return { g: 'bitvec', seed, unit: 'f', tag: 'free', type: 'num', prompt, answer: kb, tol: 0, unitLabel: 'KB', hint: 'bits = #blocks; divide by 8 and by 1024.', steps, visual: '' };
  }
  function gLinked(seed) {
    const r = rng(seed), B = pick(r, [100, 128, 256, 512]), p = 4, F = ri(r, 1500, 60000), blocks = Math.ceil(F / (B - p));
    const prompt = '<p>Linked allocation: block size <b>' + B + ' B</b>, each block stores a <b>' + p + ' B</b> next pointer.</p><p>How many <b>blocks</b> does a <b>' + F.toLocaleString('en-US') + ' B</b> file occupy?</p>';
    const steps = 'Payload per block = ' + B + ' − ' + p + ' = ' + (B - p) + ' B. Blocks = ⌈' + F + ' / ' + (B - p) + '⌉ = <b>' + blocks + '</b> (vs ' + Math.ceil(F / B) + ' without pointers).';
    return { g: 'linked', seed, unit: 'f', tag: 'alloc', type: 'num', prompt, answer: blocks, tol: 0, hint: 'Each block loses the pointer size: ⌈F / (B − p)⌉.', steps, visual: '' };
  }
  function diskIO(method, op, N, k) {
    if (method === 'indexed') return op === 'insert' ? 1 : 0;
    if (method === 'contiguous') return op === 'insert' ? 2 * (N - k) + 1 : (k === 1 ? 0 : 2 * (N - k));
    if (op === 'insert') return k === 0 ? 1 : k + 2;
    return k === 1 ? 1 : (k === N ? N : k + 1);
  }
  function gDiskIO(seed) {
    const r = rng(seed), N = pick(r, [50, 80, 100, 120, 200]), method = pick(r, ['contiguous', 'contiguous', 'linked', 'linked', 'indexed']), op = r() < 0.5 ? 'insert' : 'remove';
    const k = op === 'insert' ? pick(r, [0, ri(r, 1, N - 1), ri(r, 1, N - 1), N]) : pick(r, [1, ri(r, 2, N - 1), ri(r, 2, N - 1), N]);
    const ans = diskIO(method, op, N, k);
    const what = op === 'insert' ? (k === 0 ? 'insert a new block at the <b>beginning</b>' : k === N ? 'append a new block at the <b>end</b>' : 'insert a new block <b>after block ' + k + '</b>')
      : (k === 1 ? 'remove the <b>first</b> block' : k === N ? 'remove the <b>last</b> block' : 'remove <b>block ' + k + '</b>');
    const prompt = '<p>A file has <b>' + N + ' blocks</b> and uses <b>' + method + '</b> allocation. You ' + what + '.</p><p class="dim">The FCB (and index block) is already in memory. Contiguous files have free space only after their end. The linked FCB stores only the first-block pointer. Count every block read and write.</p><p>How many <b>disk I/O operations</b>?</p>';
    let why;
    if (method === 'indexed') why = op === 'insert' ? 'Write the new block; the index block in memory is updated: 1.' : 'Just clear the entry in the in-memory index block: 0.';
    else if (method === 'contiguous') why = op === 'insert' ? 'Shift the ' + (N - k) + ' blocks after the insertion point (one read + one write each) and write the new block: 2·' + (N - k) + ' + 1.' : (k === 1 ? 'Advance the start pointer in the FCB: 0.' : 'Shift the ' + (N - k) + ' later blocks back (read + write each): 2·' + (N - k) + '.');
    else why = op === 'insert' ? (k === 0 ? 'Write the new block pointing at the old first block; the FCB is in memory: 1.' : 'Read blocks 1–' + k + ' to reach block ' + k + ', write the new block, rewrite block ' + k + ': ' + k + ' + 2.')
      : (k === 1 ? 'Read the first block to learn the second block\'s address: 1.' : k === N ? 'Read blocks 1–' + (N - 1) + ' to reach the new last block and rewrite it: ' + (N - 1) + ' + 1.' : 'Read blocks 1–' + (k - 1) + ' to reach the predecessor, read block ' + k + ' for its next pointer, rewrite the predecessor: ' + (k - 1) + ' + 2.');
    return { g: 'diskio', seed, unit: 'f', tag: 'alloc', type: 'num', prompt, answer: ans, tol: 0, hint: 'Contiguous shifts blocks; linked walks pointers; indexed touches only the data block.', steps: why + ' Answer: <b>' + ans + '</b>.', visual: '' };
  }

  const GEN = { fork: gFork, sched: gSched, exp: gExp, rrq: gRRq, sem: gSem, pt: gPT, trans: gTrans, multi: gMulti, emat: gEMAT, eat: gEAT, pr: gPR, ipt: gIPT, dl: gDL, bank: gBank, inode: gInode, fat: gFAT, bitvec: gBitvec, linked: gLinked, diskio: gDiskIO };
  const BY_UNIT = {
    p: ['fork'],
    s: ['sched', 'sched', 'sched', 'exp', 'rrq'],
    c: ['sem'],
    m: ['pt', 'trans', 'multi', 'emat', 'eat', 'pr', 'pr', 'ipt'],
    d: ['dl', 'bank', 'bank'],
    f: ['inode', 'fat', 'bitvec', 'linked', 'diskio', 'diskio']
  };
  const api = { GEN, BY_UNIT, make: (g, seed) => GEN[g](seed >>> 0), esc, internals: { rng, schedule, replace, runExpr, labelExpr, safety, diskIO, human } };
  root.OSQGen = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
