(function () {
  const root = document.documentElement;
  if (!root.classList.contains('opening')) return;
  const short = false;
  const $ = s => document.querySelector(s);
  const markEl = $('.home-header .lab-mark'), wordEls = [...document.querySelectorAll('.home-header .wordmark')];
  const header = $('.home-header'), capsule = $('.capsule'), field = $('.query-field'), shortcuts = $('.shortcuts'),
    stage = $('.stage'), screen = $('.screen'), glyph = $('.search-glyph'), frameEl = $('.frame');
  const icons = [$('.to-desk svg'), $('.to-macro svg')];
  const phone = frameEl.hasAttribute('data-card');
  const K = phone ? 0.72 : 1;
  const KR = K * .65, KG = K * .625;
  const FULL = {
    mark: [-1, -1], headIn: [0, .15], lap: .85, glide: .5,
    recede: [1.16, 1.48], reveal: [1.56, 1.86],
    face: [1.22, 1.45], words: [1.44, 1.64], headOut: [1.36, 1.46], header: [1.74, 1.88], end: 1.88,
    conv: [[.03, .27], [0, .24]]
  };
  const T = {};
  for (const [k, v] of Object.entries(FULL)) T[k] = Array.isArray(v) ? v.map(x => Array.isArray(x) ? x.map(y => y * K) : x * K) : v * K;
  const SHIFT_FROM = T.lap - .06 * K;
  T.word = T.header;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lin = (t, r) => r[1] > r[0] ? clamp((t - r[0]) / (r[1] - r[0]), 0, 1) : (t >= r[1] ? 1 : 0);
  const sm = x => x * x * (3 - 2 * x);
  const inOut = x => x < .5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
  const mix = (a, b, m) => a + (b - a) * m;
  const TAU = Math.PI * 2;
  const W = innerWidth, H = innerHeight;
  const capR = capsule.getBoundingClientRect(), markR = markEl.getBoundingClientRect();
  const gR = glyph.getBoundingClientRect();
  const Gx = gR.left + gR.width / 2, Gy = gR.top + gR.height / 2;
  const keep = screen.style.transform; screen.style.transform = 'none';
  const sR = screen.getBoundingClientRect(); screen.style.transform = keep;
  const edge = { cx: sR.left + sR.width / 2, y: sR.top + .5, half: sR.width / 2 - (phone ? 10 : 6) };
  const iconR = icons.map(el => el.getBoundingClientRect());
  const series = [0, 1, 2].map(lane => Array.from({length: 72}, (_, tick) => {
    const t = tick / 71;
    const y = Math.sin(t * 13 + lane * 1.7) + 0.47 * Math.cos(t * 37 - lane);
    return [tick, Math.round(4 * y) / 4];
  }));
  const tEnd = Math.max(...series.map(p => p[p.length - 1][0])) || 1;
  const priceAt = (p, t) => { let v = p[0][1]; for (const [tt, pp] of p) { if (tt <= t) v = pp; else break; } return v; };
  const G0 = phone
    ? { cx: W * .5, cy: H * .56, rx: W * .3, ry: W * .3 * .46, roll: -.06 }
    : { cx: W / 2, cy: H * .62, rx: Math.min(W * .38, 600), ry: Math.min(W * .38, 600) * .27, roll: -.05 };
  const G1 = { cx: edge.cx, cy: edge.y, rx: edge.half, ry: 0, roll: 0 };
  function E(G, a, k, out) {
    const x = G.rx * k * Math.cos(a), y = G.ry * k * Math.sin(a), c = Math.cos(G.roll), s = Math.sin(G.roll);
    out[0] = G.cx + x * c - y * s; out[1] = G.cy + x * s + y * c; return out;
  }
  const Gt = { ...G0 };
  let recY = 0;
  function ringAt(t, n) {
    const u = lin(t, shift(T.recede, n)), m = inOut(u); recY = inOut(Math.min(1, u / .7));
    for (const k in G0) Gt[k] = mix(G0[k], G1[k], k === 'ry' || k === 'roll' ? recY : m);
    return m;
  }
  const LANES = [1.04, 1.0, .96];
  const COLS = phone ? 44 : 72;
  const STEP = phone ? 3 : 3.6;
  const HMIN = 3, HMAX = phone ? 9 : 12;
  const front = a => clamp((Math.sin(a) + .35) / 1.1, 0, 1);
  const shown = (n, a) => n * mix(.14, 1, front(a) ** 1.3);
  const OMEGA = phone ? .24 : .28;
  const REL = TAU / Math.max(T.lap, 1e-6), OM = REL + OMEGA;
  const PSI_EXIT = -.3;
  const PSI_START = PSI_EXIT - OM * T.lap, PHI0 = PSI_START;
  const PHI_EXIT1 = PHI0 + REL * T.lap;
  const CARRY = 2, DRAIN = .04 * K, FADE = .03 * K;
  const VEIL = .8;
  const AHEAD = (phone ? 1 : 1.2), RISEN = .34 * KR;
  const LEAVE = .1 * K;
  const pts = [];
  series.forEach((path, lane) => {
    const vals = []; for (let c = 0; c < COLS; c++) vals.push(priceAt(path, tEnd * c / (COLS - 1)));
    const lo = Math.min(...vals), hi = Math.max(...vals);
    for (let c = 0; c < COLS; c++) {
      const h = hi > lo ? (vals[c] - lo) / (hi - lo) : .5;
      const n = Math.round(HMIN + (HMAX - HMIN) * h);
      const psi = PHI_EXIT1 + .4 + TAU * c / COLS + lane * TAU / COLS / 3;
      const rel = ((psi - PHI_EXIT1) % TAU + TAU) % TAU;
      const sweep = rel < AHEAD;
      const take = !sweep && (c * 3 + lane) % CARRY === 0;
      for (let j = 0; j < n; j++) {
        const fromTop = n - 1 - j;
        pts.push({ lane, c, j, n, fromTop, psi, rel, k: LANES[lane], take, sweep, i: pts.length });
      }
    }
  });
  for (const p of pts) {
    const ahead = ((p.psi - PHI0) % TAU + TAU) % TAU;
    p.tPass = ahead / REL;
    if (p.take && p.tPass < RISEN) p.take = false;
    p.late = !short && p.take && p.tPass + DRAIN + FADE > T.lap;
  }
  const lateCol = new Set(pts.filter(p => p.late).map(p => p.lane * 1000 + p.c));
  for (const p of pts) {
    if (!short && lateCol.has(p.lane * 1000 + p.c)) { p.take = false; p.late = p.sweep = true; }
    p.tc = p.take ? p.tPass + DRAIN * p.fromTop / Math.max(1, p.n - 1) : Infinity;
    const sr = p.late ? p.rel - TAU : p.rel;
    p.tFade = p.sweep ? T.lap - .4 * KR + sr / AHEAD * .1 * KR + p.fromTop * .005 * KR : Infinity;
  }
  const taken = pts.filter(p => p.take);
  const MLANE = [0, 0, 0];
  for (const p of taken) { p.w = clamp(shown(p.n, -(p.psi + OMEGA * p.tPass)) - p.fromTop, 0, 1); MLANE[p.lane] += p.w; }
  const outOf = (p, t) => sm(clamp((t - p.tc) / FADE, 0, 1));
  const FL = [0, 0, 0];
  function bundleAt(t) {
    if (short) { FL[0] = FL[1] = FL[2] = 1; return 1; }
    const m = [0, 0, 0];
    for (const p of taken) if (p.tc < t) m[p.lane] += p.w * outOf(p, t);
    let s = 0, S = 0;
    for (let l = 0; l < 3; l++) { FL[l] = MLANE[l] ? m[l] / MLANE[l] : 0; s += m[l]; S += MLANE[l]; }
    return S ? s / S : 0;
  }
  const laneD = [phone ? 4 : 6, 0, phone ? -4 : -6];
  const SA = new Float64Array(9);
  const SBASE = phone ? [.95, .95, .95, .7, .7, .95, .7, .95, .95] : [.95, .95, .95, .7, .95, .7, .95, .95, .95];
  const DT = 1 / 480;
  let path = null;
  const tmp = [0, 0], tmp2 = [0, 0, 0], q4 = [0, 0, 0, 0];
  function buildPath(n) {
    const lc = capR.right - capR.height / 2 - Gx;
    const Q = [phone ? Math.min(capR.right - capR.height / 2, W - 116) : capR.right - capR.height / 2, Gy];
    let P0, P1, v, tEnter, tExit;
    if (short) {
      P0 = phone ? [W * 1.25, H * .48] : [W * 1.12, H * .62];
      P1 = phone ? [W * .95, H * .2] : [W * .98, H * .3];
      v = 0; tEnter = -.5 * K; tExit = 0;
    } else {
      const a = -PSI_EXIT;
      P0 = E(G0, a, 1, [0, 0]); const Pb = E(G0, a - .001, 1, [0, 0]);
      let tx = Pb[0] - P0[0], ty = Pb[1] - P0[1]; const l = Math.hypot(tx, ty); tx /= l; ty /= l;
      v = l / .001 * OM;
      const reach = Math.min(260, v * T.glide / 5);
      const rP = W * .2;
      P1 = phone ? [P0[0] + tx * rP, P0[1] + ty * rP]
        : [Math.min(W - 24, P0[0] + tx * reach), P0[1] + ty * reach];
      tEnter = 0; tExit = T.lap + (n - 1) * TAU / OM;
    }
    const P2 = phone && !short ? [W + 4, Gy] : [Math.min(W - (phone ? 56 : 24), Q[0] + (phone ? 90 : 220)), Gy];
    const gx = [], gy = [], gl = [0];
    for (let i = 0; i <= 400; i++) {
      const u = i / 400, w = 1 - u;
      gx.push(w * w * w * P0[0] + 3 * w * w * u * P1[0] + 3 * w * u * u * P2[0] + u * u * u * Q[0]);
      gy.push(w * w * w * P0[1] + 3 * w * w * u * P1[1] + 3 * w * u * u * P2[1] + u * u * u * Q[1]);
      if (i) gl.push(gl[i - 1] + Math.hypot(gx[i] - gx[i - 1], gy[i] - gy[i - 1]));
    }
    for (let i = 1; i <= 60; i++) { gx.push(mix(Q[0], Gx, i / 60)); gy.push(Gy); gl.push(gl[gl.length - 1] + (Q[0] - Gx) / 60); }
    const Lg = gl[gl.length - 1];
    const kEase = short ? 2 : clamp(v * T.glide / Lg, 1.2, 3);
    const glideAt = (frac, out) => {
      const d = (1 - (1 - frac) ** kEase) * Lg; let lo = 0, hi = gl.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (gl[m] < d) lo = m; else hi = m; }
      const f = gl[hi] > gl[lo] ? (d - gl[lo]) / (gl[hi] - gl[lo]) : 0;
      out[0] = mix(gx[lo], gx[hi], f); out[1] = mix(gy[lo], gy[hi], f); return out;
    };
    const tArr = tExit + T.glide;
    const N = Math.ceil((tArr - tEnter) / DT) + 1;
    const S = new Float32Array(N), X = new Float32Array(N), Y = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const tau = tEnter + i * DT;
      if (!short && tau <= tExit) E(G0, -(PSI_START + OM * tau), 1, tmp);
      else glideAt(clamp((tau - tExit) / (tArr - tExit), 0, 1), tmp);
      X[i] = tmp[0]; Y[i] = tmp[1];
      S[i] = i ? S[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]) : 0;
    }
    path = { X, Y, S, N, tEnter, tExit, tArr, lc };
  }
  function sAt(t) { const f = clamp((t - path.tEnter) / DT, 0, path.N - 1), i = f | 0, j = Math.min(i + 1, path.N - 1); return mix(path.S[i], path.S[j], f - i); }
  function atS(s, out) {
    const S = path.S; let lo = 0, hi = path.N - 1;
    s = clamp(s, 0, S[hi]);
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m] < s) lo = m; else hi = m; }
    const f = S[hi] > S[lo] ? (s - S[lo]) / (S[hi] - S[lo]) : 0;
    out[0] = mix(path.X[lo], path.X[hi], f); out[1] = mix(path.Y[lo], path.Y[hi], f);
    let tx = path.X[hi] - path.X[lo], ty = path.Y[hi] - path.Y[lo], l = Math.hypot(tx, ty);
    if (l < 1e-6) { tx = -1; ty = 0; l = 1; }
    out[2] = -ty / l; out[3] = tx / l; return out;
  }
  function ringPoint(p, t, rec, out) {
    const a = -(p.psi + OMEGA * t);
    E(Gt, a, 1 + (p.k - 1) * (1 - recY), out);
    out[1] -= (p.j + .5) * STEP * (.82 + .18 * Math.sin(a)) * (1 - recY);
    return a;
  }
  const cv = document.createElement('canvas');
  cv.className = 'opening-layer'; cv.setAttribute('aria-hidden', 'true');
  const dpr = Math.min(devicePixelRatio || 1, 3);
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  if (!ctx) { cv.remove(); window.__openEnd(); return; }
  const NB = 64, lines = Array.from({ length: NB }, () => []), dots = Array.from({ length: NB }, () => []);
  const bucket = a => Math.min(NB - 1, Math.round(clamp(a, 0, 1) * (NB - 1)));
  function seg(a, x0, y0, x1, y1) { const b = bucket(a); if (b > 0) lines[b].push(x0, y0, x1, y1); }
  function dot(a, x, y, sz) { const b = bucket(a); if (b > 0) { dots[b].push(x, y, sz || DOT); } }
  const snap = v => Math.round(v * dpr) / dpr;
  const DOT = phone ? 1.2 : 1.5;
  function flush(width) {
    ctx.lineWidth = width;
    for (let b = 1; b < NB; b++) {
      const L = lines[b], D = dots[b], col = 'rgba(242,244,246,' + (b / (NB - 1)).toFixed(3) + ')';
      if (L.length) { ctx.strokeStyle = col; ctx.beginPath(); for (let i = 0; i < L.length; i += 4) { ctx.moveTo(L[i], L[i + 1]); ctx.lineTo(L[i + 2], L[i + 3]); } ctx.stroke(); L.length = 0; }
      if (D.length) { ctx.fillStyle = col; ctx.beginPath(); for (let i = 0; i < D.length; i += 3) { const z = Math.max(1 / dpr, snap(D[i + 2])); ctx.rect(snap(D[i] - z / 2), snap(D[i + 1] - z / 2), z, z); } ctx.fill(); D.length = 0; }
    }
  }
  function shift(r, n) { const d = (n - 1) * TAU / OM; return r.map ? r.map(v => v >= SHIFT_FROM ? v + d : v) : (r >= SHIFT_FROM ? r + d : r); }
  function stageOp(t, n) { return sm(Math.min(1, lin(t, shift(T.reveal, n)) * 1.6)); }
  const scR = shortcuts.getBoundingClientRect(), XI = iconR.map(r => r.left + r.width / 2);
  const PIN = phone ? 34 : 56, DOTR = phone ? 1.15 : 1.3, DOTA = .7, REST_A = .62;
  const GS = { P: [0, 0], R: [0, 0], dot: [0, 0], share: [0, 0], lam: [1, 1], wedge: [0, 0], pop: [0, 0] };
  const CAP = .5, shareOf = n => (1 - (1 - CAP) ** (1 / n)) / (REST_A * .95), SHARE9 = shareOf(9);
  const restA = t => sm(lin(t, [path.tArr - .2 * KG, path.tArr]));
  const inOutInv = e => e < .5 ? Math.cbrt(e / 4) : 1 - Math.cbrt(2 * (1 - e)) / 2;
  const POP0 = [0, 1].map(b => { const c = T.conv[b], e = clamp((scR.left - 4 - Gx) / (XI[b] - Gx), 0, 1); return c[0] + inOutInv(e) * (c[1] - c[0]); });
  function popAt(t, b) { return 1 - (1 - lin(t - path.tArr, [POP0[b], T.conv[b][1]])) ** 2; }
  const gatherP = (t, b) => mix(Gx, XI[b], inOut(lin(t - path.tArr, T.conv[b])));
  function gather(t, hx, R0) {
    const tau = t - path.tArr; if (tau <= 0) return null;
    for (let b = 0; b < 2; b++) {
      const m = Math.min(R0, scR.left - 8);
      const e = inOut(lin(tau, T.conv[b])), P = mix(hx, XI[b], e);
      const k = clamp((P - hx) / (m - hx), 0, 1);
      GS.P[b] = P; GS.R[b] = Math.max(P, mix(R0, m, sm(k)));
      GS.lam[b] = (GS.R[b] - P) / Math.max(1, R0 - hx);
      GS.wedge[b] = sm(clamp((1 - GS.lam[b]) / .35, 0, 1));
      GS.share[b] = mix(SHARE9, shareOf(b ? 6 : 3), sm(clamp(k / .15, 0, 1)));
      const pp = popAt(t, b); GS.pop[b] = pp;
      const op = Math.min(1, pp * 3);
      GS.dot[b] = Math.min(DOTA * sm(clamp(k / .3, 0, 1)), Math.max(0, (200 - 204 * op) / (242 - 204 * op)));
    }
    return GS;
  }
  const LAMBDA = phone ? 26 : 40, WA = .75, WC = 1.3, SUBD = phone ? 1.1 : 1.5;
  const Wl = l => l <= 0 ? 0 : (1 - Math.exp(-l / LAMBDA)) * (WA + WC * (1 - Math.exp(-l / path.lc)));
  const sepW = l => clamp(3 * Wl(l) / 2, 0, 1);
  const LINE = phone ? 70 : 150;
  const LTAIL = phone ? 260 : 560;
  function draw(t, n) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'butt';
    const tExit = path.tExit;
    const rec = short ? 0 : ringAt(t, n);
    const headA = sm(lin(t, T.headIn)) * (1 - sm(lin(t, shift(T.headOut, n))));
    const rayL = (phone ? 34 : 56) * headA * (1 - sm(clamp((t - path.tArr + .25 * KG) / (.2 * KG), 0, 1)));
    const sNow = sAt(t), sExit = short ? 0 : sAt(tExit);
    const glideP = clamp((t - tExit) / T.glide, 0, 1);
    const phiHead = PHI0 + REL * Math.min(t, tExit);
    const Lnow = mix(short ? (phone ? 200 : 420) : LTAIL, path.lc * .92, sm(short ? clamp(t / T.glide, 0, 1) : glideP));
    const headInA = sm(lin(t, T.headIn));
    const settle = phone ? sm(clamp((glideP - .6) / .35, 0, 1)) : 0;
    atS(sNow, q4); const hx = q4[0], hy = q4[1];
    const capEnd = capR.right - capR.height / 2;
    const Fall = bundleAt(t), L0 = phone ? 3 : 4, LEN_X = phone ? 22 : 44;
    const B0 = L0, B1 = L0 + Math.max(0, Lnow + LEN_X - L0) * Fall ** .8;
    for (let g = 0; g < 9; g++) SA[g] = SBASE[g] * headInA * Math.sqrt(FL[(g / 3) | 0]);
    let SAm = 0, nA = 0;
    for (let g = 0; g < 9; g++) if (SA[g] > .004) { SAm += SA[g]; nA++; }
    SAm = nA ? SAm / nA : 0;
    const lEndCap = capEnd - hx - 2;
    let l0 = B0, l1 = Math.min(B1, sNow - 1);
    if (!short && t > tExit) {
      const off = sm(clamp((t - tExit) / ((phone ? .2 : .3) * KG), 0, 1));
      l1 = Math.min(l1, sNow - sExit - off * (phone ? 80 : 170) + (1 - off) * LTAIL);
    }
    l1 = mix(l1, Math.min(l1, lEndCap), settle);
    const wellL = shortcuts.getBoundingClientRect().left + 3;
    l1 = mix(l1, Math.min(l1, wellL - 10 - hx), sm(clamp((wellL - 10 - hx) / 90, 0, 1)) * sm(lin(t, [shift(T.face, n)[0] - .08 * KG, shift(T.face, n)[0] + .06 * KG])));
    const tail = B1 > B0 && l1 - l0 >= 1;
    const cov = [];
    if (tail && !short) {
      const hw0 = (laneD[0] + SUBD), nC = Math.max(2, Math.ceil((l1 - l0) / 4));
      for (let s = 0; s <= nC; s++) { const l = l0 + (l1 - l0) * s / nC; atS(sNow - l, q4); cov.push(q4[0], q4[1], hw0 * Wl(l) + 2.5); }
    }
    const covAt = (x, y) => {
      let c = 0;
      for (let j = 0; j < cov.length && c < 1; j += 3) {
        const dx = x - cov[j], dy = y - cov[j + 1], r = cov[j + 2] + 6;
        if (dx > r || dx < -r || dy > r || dy < -r) continue;
        c = Math.max(c, 1 - sm(clamp((Math.hypot(dx, dy) - cov[j + 2]) / 6, 0, 1)));
      }
      return c;
    };
    if (!short) {
      const ringA = (1 - .3 * rec) * mix(1, .5, rec) * (1 - stageOp(t, n));
      let colCov = 0;
      for (const p of pts) {
        if (p.j === 0) { colCov = 0; if (cov.length) { ringPoint(p, t, rec, tmp); colCov = covAt(tmp[0], tmp[1]); } }
        const out = p.take ? outOf(p, t) : 0;
        if (out >= 1) continue;
        const a = ringPoint(p, t, rec, tmp);
        const fr = front(a);
        const depth = mix(.28 + .72 * fr, 1, rec);
        const up = (p.j + 1) / p.n, grade = up ** 1.6;
        const rise = short ? 1 : sm(clamp((t - (1 - fr) * .1 * KR) / (.24 * KR), 0, 1));
        const vis = clamp(shown(p.n, a) - p.fromTop, 0, 1) * clamp(rise * p.n - p.j, 0, 1);
        if (vis <= 0) continue;
        const since = phiHead - p.psi, near = since >= 0 ? Math.exp(-((since % TAU) / REL) / .18) * headA : 0;
        let A = ringA * depth * vis * mix(.12 + .83 * grade, 1, near * .5);
        A *= 1 - out;
        if (!p.take) A *= 1 - VEIL * colCov;
        if (p.sweep) A *= 1 - sm(clamp((t - shift(p.tFade, n)) / (.16 * KR), 0, 1));
        A *= 1 - sm(clamp((t - tExit) / LEAVE, 0, 1));
        A *= mix(1, 1.3 / p.n, recY);
        A *= 1 - sm(clamp((recY - .55) / .45, 0, 1));
        dot(A, tmp[0], tmp[1], mix(mix(1.2, 2.2, up ** 1.5) * (.75 + .25 * fr), 1.5, rec));
      }
flush(phone ? .6 : .7);
    }
    if (!short) {
      const ringA = (1 - .3 * rec) * mix(1, .5, rec) * (1 - stageOp(t, n));
      const NF = 320;
      let fx = 0, fy = 0, fc = 0;
      for (let i = 0; i <= NF; i++) {
        const a = -(TAU * i / NF);
        E(Gt, a, 1, tmp);
        let c = covAt(tmp[0], tmp[1]);
        if (i && rayL > 0) {
          const dx = Math.abs((tmp[0] + fx) / 2 - hx), ym = (tmp[1] + fy) / 2;
          if (dx < 11 && ym > hy - rayL - 3 && ym < hy + .6 * rayL + 3) {
            const vert = Math.abs(tmp[1] - fy) / Math.max(1e-6, Math.hypot(tmp[0] - fx, tmp[1] - fy));
            c = Math.max(c, (1 - sm(clamp((dx - 6) / 5, 0, 1))) * sm(clamp((vert - .4) / .3, 0, 1)));
          }
        }
        const depth = mix(.25 + .75 * (.5 + .5 * Math.sin(a)), 1, rec);
        if (i) {
          const A = mix(.16, .32, recY) * ringA * depth * sm(clamp(t / (.25 * KR), 0, 1)) * (1 - Math.max(c, fc));
          seg(A, fx, fy, tmp[0], tmp[1]);
        }
        fx = tmp[0]; fy = tmp[1]; fc = c;
      }
      flush(phone ? .6 : .7);
    }
    const G = gather(t, hx, hx + l1);
    const env = (g, u) => mix(SA[g], SAm, sm(clamp(u / .6, 0, 1))) * (1 - u) ** 1.3;
    for (let g = 0; g < 9; g++) {
      if (!tail || SA[g] <= .004) continue;
      const lane = (g / 3) | 0, off = laneD[lane] + ((g % 3) - 1) * SUBD;
      if (G) {
        const b = lane ? 1 : 0, P = G.P[b], R = G.R[b], Lr = l1, lam = G.lam[b], wq = G.wedge[b], WE = Wl(Lr);
        if (R - P < .5) continue;
        const u0 = clamp(l0 / Lr, 0, 1), nG = Math.max(2, Math.ceil((R - P) * (1 - u0) / 3));
        let px = 0, py = 0;
        for (let s = 0; s <= nG; s++) {
          const u = u0 + (1 - u0) * s / nG, x = P + (R - P) * u;
          const y = hy - off * lam * WE * mix(Wl(u * Lr) / WE, u, wq);
          if (s) seg(env(g, u - .5 / nG) * REST_A * mix(G.share[b], 1, sm(clamp(off ? Math.abs(y - hy) / Math.abs(off) * 1.5 : 0, 0, 1))), px, py, x, y);
          px = x; py = y;
        }
        continue;
      }
      const nS = Math.max(2, Math.ceil((l1 - l0) / 4));
      let px = 0, py = 0;
      for (let s = 0; s <= nS; s++) {
        const u = s / nS, l = l0 + (l1 - l0) * u, fan = Wl(l);
        atS(sNow - l, q4);
        let x = q4[0] + q4[2] * off * fan, y = q4[1] + q4[3] * off * fan;
        if (settle > 0) { x = mix(x, hx + l, settle); y = mix(y, hy - off * fan, settle); }
        if (s) {
          seg(env(g, u - .5 / nS) * mix(1, REST_A * mix(SHARE9, 1, sm(sepW(l))), restA(t)), px, py, x, y);
        }
        px = x; py = y;
      }
    }
    ctx.globalCompositeOperation = 'lighten';
    flush(phone ? .6 : .65);
    if (G) for (let b = 0; b < 2; b++) {
      const a = G.dot[b]; if (a <= .004) continue;
      ctx.fillStyle = 'rgba(242,244,246,' + a.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(G.P[b], hy, DOTR, 0, TAU); ctx.fill();
    }
    if (headA > 0) {
      const len = Math.min(LINE, sNow, B1) * (1 - sm(lin(t, shift(T.face, n))));
      for (let i = 0; i < 12; i++) {
        atS(sNow - len * i / 12, q4); const x0 = q4[0], y0 = q4[1];
        atS(sNow - len * (i + 1) / 12, q4);
        seg(headA * mix(1, .35, restA(t)) * .9 * (1 - i / 12) ** 1.6, x0, y0, q4[0], q4[1]);
      }
      flush(phone ? 1 : 1.15);
      atS(sNow, q4);
      const x = q4[0], y = q4[1], R = phone ? 16 : 24;
      const hd = headA * mix(1, .35, restA(t));
      const g = ctx.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, 'rgba(242,244,246,' + (.5 * hd) + ')');
      g.addColorStop(.12, 'rgba(242,244,246,' + (.2 * hd) + ')');
      g.addColorStop(.4, 'rgba(242,244,246,' + (.05 * hd) + ')');
      g.addColorStop(1, 'rgba(242,244,246,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill();
      const ray = rayL,
        rg = ctx.createLinearGradient(0, y - ray, 0, y + ray * .6);
      rg.addColorStop(0, 'rgba(242,244,246,0)'); rg.addColorStop(.62, 'rgba(242,244,246,' + (.32 * headA) + ')'); rg.addColorStop(1, 'rgba(242,244,246,0)');
      ctx.fillStyle = rg; ctx.fillRect(snap(x) - .375, y - ray, .75, ray * 1.6);
      ctx.fillStyle = 'rgba(255,255,255,' + hd + ')';
      ctx.beginPath(); ctx.arc(x, y, phone ? 1.6 : 2.0, 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'lighter';
  }
  function dom(t, n) {
    header.style.opacity = 1;
    const wo = sm(lin(t, T.word[0] >= SHIFT_FROM ? shift(T.word, n) : T.word));
    markEl.style.opacity = wo;
    for (const el of wordEls) el.style.opacity = wo;
    capsule.style.opacity = sm(lin(t, shift(T.face, n)));
    field.style.opacity = sm(lin(t, shift(T.words, n)));
    icons.forEach((el, b) => {
      const a = popAt(t, b);
      el.style.opacity = a >= 1 ? '' : Math.min(1, a * 3).toFixed(3);
      if (a >= 1 || a <= 0) { el.style.transform = ''; return; }
      el.style.transform = 'translate(' + (gatherP(t, b) - XI[b]).toFixed(2) + 'px,' + (Gy - (iconR[b].top + iconR[b].height / 2)).toFixed(2) + 'px) scale(' + mix(.12, 1, a).toFixed(3) + ')';
    });
    const rv = lin(t, shift(T.reveal, n));
    stage.style.opacity = stageOp(t, n);
    const sh = stage.getBoundingClientRect().height || H, fall = phone ? 140 : 240, y = sm(rv) * (sh + fall);
    stage.style.webkitMaskImage = stage.style.maskImage = 'linear-gradient(to bottom, #000 ' + (y - fall) + 'px, transparent ' + y + 'px)';
  }
  function clearDom() {
    for (const el of [header, markEl, ...wordEls, capsule, field, shortcuts, ...icons, stage]) { el.style.opacity = ''; el.style.maskImage = ''; el.style.webkitMaskImage = ''; }
    for (const el of icons) el.style.transform = '';
  }
  let done = false, raf = 0;
  const input = document.getElementById('home-query');
  let relay = false;
  function relayout() {
    relay = false;
    const had = document.activeElement;
    capsule.style.display = 'none'; void capsule.offsetWidth; capsule.style.display = '';
    if (had && had !== document.activeElement && capsule.contains(had)) had.focus({ preventScroll: true });
  }
  function finish(e) {
    if (done) return; done = true; cancelAnimationFrame(raf);
    cv.remove(); clearDom(); root.classList.remove('opening');
    const composing = e && (e.type === 'compositionstart' || e.isComposing || e.keyCode === 229);
    if (composing) { relay = true; addEventListener('compositionend', () => { if (relay) relayout(); }, { once: true, capture: true }); }
    else relayout();
    if (window.__openOff) window.__openOff();
    removeEventListener('visibilitychange', onHide);
    const a = document.activeElement;
    if (window.__openTypes && window.__openTypes(e) && (!a || a === document.body || a === root)) input.focus();
  }
  window.__openEnd = finish;
  const onHide = () => { if (document.visibilityState === 'hidden') finish(); };
  addEventListener('visibilitychange', onHide);
  let start = window.__openT0 != null ? window.__openT0 : performance.now();
  buildPath(1);
  function frame() {
    if (done) return;
    const t = (performance.now() - start) / 1000;
    if (t >= T.end || document.visibilityState === 'hidden') { finish(); return; }
    draw(t, 1); dom(t, 1);
    raf = requestAnimationFrame(frame);
  }
  if ((performance.now() - start) / 1000 > .3) finish();
  else { const t = (performance.now() - start) / 1000; dom(t, 1); draw(t, 1); raf = requestAnimationFrame(frame); }
})();
