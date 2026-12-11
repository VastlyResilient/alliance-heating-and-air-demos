(function(){
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const io3 = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;          // power3.inOut
const ioCubic = io3;
const range = (p, a, b) => clamp((p - a) / (b - a));
const lerp = (a, b, t) => a + (b - a) * t;
const isMobile = () => innerWidth < 768;
const HTML = document.documentElement;

/*FILMS*/

/* ---------- Season: heating or cooling first. Default by month (set in <head>), ?season= overrides, the switch changes it.
   It swaps the hero film and words, the order of the services and reviews, and the tint of the page. ---------- */
const swBtns = $$('.sw button');
function syncSeason() { const s = HTML.dataset.season; swBtns.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.s === s))); }
function setSeason(s) {
  if (HTML.dataset.season === s) return;
  HTML.dataset.season = s; syncSeason();
  try { const u = new URL(location.href); u.searchParams.set('season', s); history.replaceState(null, '', u); } catch (e) {}
  relayout();
}
swBtns.forEach((b) => b.addEventListener('click', () => setSeason(b.dataset.s)));
syncSeason();

/* ---------- 1. Hero: the film sits in its window beside the words; scrolling opens it to the full screen, plays it,
   then the frame shrinks into the headline slot (the Zacamil loader, run by scroll and reversible; 2D transforms only) ---------- */
const hero = $('#top'), stage = $('#stage'), bgw = $('#bgw'), bgsc = $('#bgsc'), hwin = $('#hwin'), picw = $('#picw'), hcopy = $('#hcopy');
const textL = $('#textL'), textR = $('#textR'), desc = $('#desc'), btn = $('#discover');
let G = { p: -1 };
const heroFilm = () => $$('.film', bgsc).find((f) => getComputedStyle(f).display !== 'none');
function layout() {
  textL.style.transform = textR.style.transform = 'none';
  const sr = stage.getBoundingClientRect(), W = stage.clientWidth, H = stage.clientHeight;
  const rel = (el) => { const r = el.getBoundingClientRect(); return { x: r.left - sr.left, y: r.top - sr.top, w: r.width, h: r.height }; };
  const lr = textL.getBoundingClientRect(), rr = textR.getBoundingClientRect();
  G = { p: -1, W, H, win: rel(hwin), slot: rel(picw), full: { x: 0, y: 0, w: W, h: H },
    dL: Math.min(400, lr.left - sr.left - 6), dR: Math.min(400, W - (rr.right - sr.left) - 6) };
  btn.style.setProperty('--width', btn.offsetWidth + 'px');
  heroUpdate(true);
}
const lerpR = (A, B, t) => ({ x: lerp(A.x, B.x, t), y: lerp(A.y, B.y, t), w: lerp(A.w, B.w, t), h: lerp(A.h, B.h, t) });
function heroUpdate(force) {
  const span = hero.offsetHeight - stage.offsetHeight, p = clamp(-hero.getBoundingClientRect().top / span);
  if (!force && p === G.p) return; G.p = p;
  const a = ioCubic(range(p, .03, .2)), c = ioCubic(range(p, .74, .9)), f = heroFilm();
  const wf = ((f && (isMobile() ? f.dataset.wfm : f.dataset.wf)) || '.5,.5').split(',').map(Number);
  let R, fx, fy, rad;
  if (c > 0) { R = lerpR(G.full, G.slot, c); fx = .5; fy = .5; rad = 18 * c; }
  else { R = lerpR(G.win, G.full, a); fx = lerp(wf[0], .5, a); fy = lerp(wf[1], .5, a); rad = 18 * (1 - a); }
  const clip = `inset(${R.y.toFixed(1)}px ${(G.W - R.x - R.w).toFixed(1)}px ${(G.H - R.y - R.h).toFixed(1)}px ${R.x.toFixed(1)}px round ${rad.toFixed(1)}px)`;
  bgw.style.clipPath = bgw.style.webkitClipPath = clip;
  const s = Math.max(R.w / G.W, R.h / G.H), tx = R.x + (R.w - G.W * s) * fx, ty = R.y + (R.h - G.H * s) * fy;
  bgsc.style.transform = `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px) scale(${s.toFixed(4)})`;
  const ho = 1 - range(p, .02, .13);
  hcopy.style.opacity = ho.toFixed(3); hcopy.style.transform = `translate(0,${(-36 * (1 - ho)).toFixed(1)}px)`;
  hcopy.style.visibility = ho <= 0 ? 'hidden' : 'visible';
  if (f && f._film) f._film.set(range(p, .08, .76));
  const w = io3(range(p, .76, .93)), o = range(p, .78, .92);
  if (isMobile()) { textL.style.transform = `translate(0,${(-80 * (1 - w)).toFixed(1)}px)`; textR.style.transform = `translate(0,${(80 * (1 - w)).toFixed(1)}px)`; }
  else { textL.style.transform = `translate(${(-G.dL * (1 - w)).toFixed(1)}px,0)`; textR.style.transform = `translate(${(G.dR * (1 - w)).toFixed(1)}px,0)`; }
  textL.style.opacity = textR.style.opacity = o.toFixed(3);
  const o2 = range(p, .88, .97);
  desc.style.opacity = btn.style.opacity = o2.toFixed(3);
  btn.style.pointerEvents = o2 > .5 ? 'all' : 'none';
}

/* ---------- 2. Why Alliance, on the gauge: the film pushes in, then the needle moves one stop per reason (holds while you read) ---------- */
const why = $('#why'), wstage = $('#wstage'), wfilm = $('#wfilm'), wposter = wfilm.querySelector('.poster img');
const wsteps = $$('.ws', why).map((el) => ({ el, a: +el.dataset.a, b: +el.dataset.b })), wscale = $$('#wscale li'), wplate = $('#wplateImg');
let wLast = -1, wKeys = null;
function frameNum(v) { if (typeof v === 'number') return v; if (v && typeof v === 'object') return frameNum(v.frame ?? v.f ?? v.i); const n = parseFloat(v); return isNaN(n) ? null : n; }
function whyKeys() {
  const f = films.gauge; if (!f || !f.ok) return null;
  const N = f.N, st = f.info.stops || {};
  const nums = (Array.isArray(st) ? st : Object.values(st)).map(frameNum).filter((n) => n != null && n >= 0 && n < N).sort((x, y) => x - y);
  const S0 = nums.length ? nums[0] : Math.round(N * .45), S1 = nums.length > 1 ? nums[nums.length - 1] : Math.round(N * .93);
  const K = [[0, 0], [.17, S0]];
  wsteps.slice(1).forEach((s, i) => { const fk = S0 + (S1 - S0) * (i + 1) / 6; K.push([s.a + .012, fk], [Math.min(s.b, .97) - .012, fk]); });
  K.push([1, N - 1]); return K;
}
function whyFrame(p) {
  const K = wKeys; if (!K) return 0;
  for (let i = 0; i < K.length - 1; i++) if (p <= K[i + 1][0]) { const t = io3(range(p, K[i][0], K[i + 1][0])); return lerp(K[i][1], K[i + 1][1], t); }
  return K[K.length - 1][1];
}
function whyUpdate(force) {
  const r = why.getBoundingClientRect(), vh = innerHeight;
  if (!force && (r.bottom < -vh * .3 || r.top > vh * 1.3)) return;
  const p = clamp(-r.top / (why.offsetHeight - wstage.offsetHeight)); if (!force && p === wLast) return; wLast = p;
  const mob = isMobile(); let active = -1;
  wsteps.forEach((s, i) => {
    const tin = range(p, s.a, s.a + .014), tout = range(p, s.b - .014, s.b), o = Math.min(tin, 1 - tout);
    s.el.style.opacity = o.toFixed(3); s.el.style.pointerEvents = o > .6 ? 'auto' : 'none'; s.el.style.visibility = o <= 0 ? 'hidden' : 'visible';
    const y = (26 * (1 - tin) - 26 * tout).toFixed(1);
    s.el.style.transform = mob ? `translate(0,${y}px)` : `translate(0,calc(-50% + ${y}px))`;
    if (p >= s.a) active = i;
  });
  wscale.forEach((li, i) => li.classList.toggle('on', i + 1 <= active));
  const pt = ioCubic(range(p, .858, .9)); wplate.parentElement.style.clipPath = wplate.parentElement.style.webkitClipPath = pt >= 1 ? 'none' : `inset(${(42 * (1 - pt)).toFixed(2)}% ${(30 * (1 - pt)).toFixed(2)}% round 12px)`;
  wplate.style.transform = `scale(${(1.2 - .2 * pt).toFixed(4)})`;
  const F = films.gauge;
  if (F && F.ok) F.frame(whyFrame(p));
  // until the film lands: the still pushes in toward the gauge, then keeps creeping in, step by step
  if (wposter) wposter.style.transform = `scale(${(1 + .12 * io3(range(p, 0, .17)) + .06 * range(p, .17, 1)).toFixed(4)})`;
}

/*CURTAINS*/
/* ---------- route hero chars (reference Hero.vue: chars y 100% -> 0, random 10ms stagger) ---------- */
$$('[data-split]').forEach((el) => {
  const label = el.textContent.replace(/\s+/g, ' ').trim();
  [...el.childNodes].forEach((n) => {
    if (n.nodeType !== 3) return;
    const frag = document.createDocumentFragment();
    n.textContent.split(/(\s+)/).forEach((t) => {
      if (!t) return;
      if (/^\s+$/.test(t)) { frag.appendChild(document.createTextNode(' ')); return; }
      const w = document.createElement('span'); w.className = 'word'; w.setAttribute('aria-hidden', 'true');
      [...t].forEach((ch) => { const s = document.createElement('span'); s.className = 'char'; s.textContent = ch; s.style.setProperty('--cd', (Math.random() * .25).toFixed(3) + 's'); w.appendChild(s); });
      frag.appendChild(w);
    });
    n.replaceWith(frag);
  });
  el.setAttribute('aria-label', label);
});

/* ---------- reveals (play once), with a retry when Chrome drops a class-triggered transition ---------- */
function addIn(el, tries = 0) {
  el.classList.add('in');
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (tries < 2 && el.getAnimations && el.getAnimations({ subtree: true }).length === 0 && !el.dataset.done) {
      el.classList.remove('in'); void el.offsetWidth;
      requestAnimationFrame(() => requestAnimationFrame(() => addIn(el, tries + 1)));
    } else el.dataset.done = 1;
  }));
}
const rio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { rio.unobserve(e.target); addIn(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
$$('[data-rv], [data-split], [data-line]').forEach((el) => rio.observe(el));

/* ---------- The copper line: one line runs down the page from "Why Alliance", passing a fitting at each chapter,
   and ends by turning under the Alliance logo in the footer. Drawn by scroll only. ---------- */
const main = $('#main'), culine = $('#culine'), cufill = culine.querySelector('i');
const bead = document.createElement('b'); bead.className = 'bead'; culine.appendChild(bead);
const CH = ['why', 'needs', 'visit', 'work', 'reviews', 'area', 'cost', 'start'].map((id) => { const el = document.getElementById(id); if (!el) return null; const r = document.createElement('u'); culine.appendChild(r); return { el, r, y: 0 }; }).filter(Boolean);
let CU = { top: 0, h: 1, k: '' };
function cuLayout() {
  const mt = main.getBoundingClientRect().top + scrollY, top = why.getBoundingClientRect().top + scrollY - mt;
  CU = { top, h: Math.max(1, main.offsetHeight - top), mt, k: '' };
  culine.style.top = top + 'px'; culine.style.height = CU.h + 'px';
  CH.forEach((c) => { c.y = c.el.getBoundingClientRect().top + scrollY - mt - top + (c.el.id === 'why' ? 0 : 0); c.r.style.transform = `translate(0,${c.y.toFixed(0)}px)`; });
}
function cuUpdate() {
  const y = scrollY + innerHeight * .62 - CU.mt - CU.top, t = clamp(y / CU.h), k = t.toFixed(4); if (k === CU.k) return; CU.k = k;
  cufill.style.transform = `scale(1,${k})`; bead.style.transform = `translate(0,${(t * CU.h).toFixed(1)}px)`; bead.style.opacity = t > 0 && t < 1 ? 1 : 0;
  CH.forEach((c) => c.r.classList.toggle('on', y >= c.y - 2));
}

/* footer: the line turns under the white logo; a sheen crosses the letters once the line arrives */
const foot = $('#foot'), cuf = $('#cufoot'), cpaths = $$('path', cuf), cucap = $('#cucap'), flogo = $('#flogo');
let FT = { len: 1, k: '' };
function footLayout() {
  const fr = foot.getBoundingClientRect(), lr = flogo.querySelector('img').getBoundingClientRect();
  const x0 = parseFloat(getComputedStyle(culine).left) + 1, yb = lr.bottom - fr.top + 26, r = 34, x1 = lr.right - fr.left;
  cuf.setAttribute('viewBox', `0 0 ${foot.clientWidth} ${foot.clientHeight}`); cuf.setAttribute('width', foot.clientWidth); cuf.setAttribute('height', foot.clientHeight);
  const d = `M${x0},0 V${yb - r} Q${x0},${yb} ${x0 + r},${yb} H${x1}`;
  cpaths.forEach((p) => p.setAttribute('d', d));
  FT = { len: cpaths[0].getTotalLength(), x1, yb, k: '' };
  cpaths.forEach((p) => { p.style.strokeDasharray = FT.len + ' ' + FT.len; });
  cucap.style.left = x1 + 'px'; cucap.style.top = yb + 'px';
}
function footUpdate() {
  const r = foot.getBoundingClientRect(), vh = innerHeight; if (r.top > vh) { if (FT.k !== '0') { FT.k = '0'; footSet(0); } return; }
  const t = clamp((vh * .62 - r.top) / Math.max(80, vh * .62 - (vh - r.height))), k = t.toFixed(4); if (k === FT.k) return; FT.k = k; footSet(t);
}
function footSet(t) {
  cpaths.forEach((p) => { p.style.strokeDashoffset = (FT.len * (1 - t)).toFixed(1); });
  cucap.style.opacity = range(t, .95, 1).toFixed(3);
  const l = range(t, .2, .8); flogo.style.opacity = (.25 + .75 * l).toFixed(3); flogo.style.transform = `translate(0,${(24 * (1 - io3(l))).toFixed(1)}px)`;
  if (t >= .985) flogo.classList.add('shine'); else if (t < .5) flogo.classList.remove('shine');
}

/* ---------- quiet backdrops: fine airflow lines draw in as their section crosses the screen (scroll only, 0 fps at rest) ---------- */
const flows = $$('.flow').map((el) => ({ el, k: '' }));
function flowUpdate() {
  const vh = innerHeight;
  flows.forEach((f) => { const r = f.el.parentElement.getBoundingClientRect(); if (r.bottom < -40 || r.top > vh + 40) return;
    const t = clamp((vh - r.top) / (vh * .9 + Math.min(r.height, vh) * .4)).toFixed(3); if (t === f.k) return; f.k = t; f.el.style.setProperty('--t', t); });
}

/* ---------- proof row: the figures count up once when they arrive (final values are in the HTML) ---------- */
const pcs = $$('[data-pc]');
const pio = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; pio.unobserve(e.target);
  const el = e.target, to = +el.dataset.pc, from = +(el.dataset.from || 0), dec = +(el.dataset.dec || 0), t0 = performance.now(), dur = 1300;
  const st = (now) => { const t = clamp((now - t0) / dur), v = from + (to - from) * (1 - Math.pow(1 - t, 3)); el.textContent = v.toFixed(dec); if (t < 1) requestAnimationFrame(st); };
  requestAnimationFrame(st); }), { threshold: .6 });
pcs.forEach((el) => pio.observe(el));
$('#proof') && new IntersectionObserver((es, ob) => es.forEach((e) => { if (e.isIntersecting) { ob.disconnect(); addIn(e.target); } }), { threshold: .3 }).observe($('#proof'));

/*TAIL*/

/* ---------- one scheduler: runs at most once a frame, only after the page scrolled or resized ---------- */
let queued = false;
function run() { queued = false; heroUpdate(); whyUpdate(); curtainUpdate(); driftUpdate(); vFrame(false); cuUpdate(); footUpdate(); flowUpdate(); filmsNear(); }
function onScroll() { if (!queued) { queued = true; requestAnimationFrame(run); } }
addEventListener('scroll', onScroll, { passive: true });
function relayout() {
  filmsNear(); for (const k in films) if (films[k].state) films[k].size();
  wKeys = whyKeys(); layout(); vMeasure(); cuLayout(); footLayout(); curtains.forEach((o) => { o.k = ''; }); wLast = -1; FT.k = ''; CU.k = '';
  whyUpdate(true); run();
}
window.__relayout = relayout;
let rT; addEventListener('resize', () => { clearTimeout(rT); rT = setTimeout(relayout, 60); });
relayout();
if (document.fonts) document.fonts.ready.then(relayout);
addEventListener('load', relayout);
})();
