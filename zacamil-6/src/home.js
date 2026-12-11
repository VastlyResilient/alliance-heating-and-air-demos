(function(){
/* Round 4 "Tell us what's wrong". Nothing here loops: every piece is redrawn from one scheduler that runs only after a scroll,
   a resize, an input or a newly loaded frame, so the page draws nothing at rest. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const seg = (p, a, b) => clamp((p - a) / (b - a));
const eio = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const eo = (t) => 1 - Math.pow(1 - t, 3);
const isMobile = () => matchMedia('(max-width:767px)').matches;
const H = document.documentElement;
const pinP = (sec, st) => { const span = sec.offsetHeight - st.offsetHeight; return span > 0 ? clamp(-sec.getBoundingClientRect().top / span) : 0; };
const setO = (el, v) => { const s = v.toFixed(3); if (el._o !== s) { el._o = s; el.style.opacity = s; } };
const setT = (el, v) => { if (el._t !== v) { el._t = v; el.style.transform = v; } };
const MO = []; let moQ = 0, forceAll = false;
function moTick() { if (!moQ) moQ = requestAnimationFrame(moRun); }

/* ---------------- season: the visitor's lens (default by month, ?season= overrides, the switch changes it) ---------------- */
const seasonListeners = [];
const season = () => H.dataset.season === 'cool' ? 'cool' : 'heat';
function setSeason(s) {
  if (s === season()) return;
  H.dataset.season = s;
  try { const u = new URL(location.href); u.searchParams.set('season', s); history.replaceState(null, '', u); } catch (e) {}
  $$('.season button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.s === s)));
  seasonListeners.forEach((f) => f(s));
  layoutAll();
}
$$('.season button').forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.s === season())); b.addEventListener('click', () => setSeason(b.dataset.s)); });
$$('[data-swap]').forEach((b) => b.addEventListener('click', () => setSeason(season() === 'heat' ? 'cool' : 'heat')));

/* ---------------- reveals (hidden only once JS runs; a skipped transition just lands on the final state) ---------------- */
const rio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
$$('[data-rv]').forEach((el) => rio.observe(el));

/* ---------------- films: canvas frame sequences (never <video>), wired by name from img/film/FILMS.json ----------------
   Until a film's frames exist, its poster (the matching still) stands in. Frames load coarse to fine when the film is within
   1.5 screens; portrait boxes take the -m set (a 9:16 window cut from the same 4K film); an HD twin set replaces each frame
   where the screen can show it. Drawing happens only when the frame changes. Runs with Reduce Motion too: scroll is the playhead. */
const FILM_DIR = '../img/film/';
let FJ = null; try { FJ = JSON.parse(($('#films-json') || {}).textContent || 'null'); } catch (e) { FJ = null; }
const pick = (o, ...k) => { for (const x of k) if (o && o[x] != null) return o[x]; return null; };
function entry(name) {
  if (!FJ) return null;
  let e = FJ[name];
  if (!e && FJ.films) e = Array.isArray(FJ.films) ? FJ.films.find((f) => f.name === name) : FJ.films[name];
  if (!e || typeof e !== 'object') return null;
  const n = +pick(e, 'frames', 'n', 'count', 'frame_count', 'nframes') || 0; if (!n) return null;
  const f = e.folders || e.sets || {}, leaf = (v, dflt) => String(v || dflt).replace(/\/$/, '').split('/').pop();
  return { n, d: leaf(pick(f, 'd', 'desktop') || e.d, name + '-d'), m: leaf(pick(f, 'm', 'mobile', 'phone') || e.m, name + '-m'),
    dh: leaf(pick(f, 'dh', 'desktop_hd') || e.dh, name + '-dh'), mh: leaf(pick(f, 'mh', 'mobile_hd') || e.mh, name + '-mh'),
    hd: e.hd !== false, stops: pick(e, 'stops', 'stop_frames', 'holds') };
}
let EXT = 'webp';
const webpP = new Promise((r) => { const t = new Image(); t.onload = () => r(t.width > 0 ? 'webp' : 'jpg'); t.onerror = () => r('jpg'); t.src = 'data:image/webp;base64,UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA'; }).then((x) => (EXT = x));
const net = navigator.connection || {};
class Film {
  constructor(el) {
    this.el = el; this.name = el.dataset.film; this.can = el.querySelector('canvas'); this.ctx = this.can.getContext('2d');
    this.e = entry(this.name); this.frames = []; this.loaded = 0; this.hdn = 0; this.p = 0; this.key = ''; this.blend = el.dataset.blend === '1'; this.blendFrom = +(el.dataset.blendfrom || 0);
    this.A = (el.dataset.anch || '.5,.5').split(',').map(Number); this.Am = (el.dataset.anchm || el.dataset.anch || '.5,.5').split(',').map(Number);
    el._film = this; this.draws = 0;
    if (this.e) { el.classList.add('has-film'); this.io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) this.load(); }, { rootMargin: '150% 0px 150% 0px' }); this.io.observe(el); }
  }
  size() { const W = this.el.clientWidth, Hh = this.el.clientHeight; if (!W || !Hh) return false; const dpr = Math.min(devicePixelRatio || 1, 3, 2560 / Math.max(W, Hh)); const cw = Math.round(W * dpr), ch = Math.round(Hh * dpr); if (cw !== this.can.width || ch !== this.can.height) { this.can.width = cw; this.can.height = ch; this.key = ''; } this.portrait = Hh > W * 1.05; return true; }
  async load() {
    if (this.started || !this.e) return; if (!this.size()) return; this.started = true; if (this.io) this.io.disconnect();
    await webpP; const N = this.e.n, base = FILM_DIR + (this.portrait ? this.e.m : this.e.d) + '/';
    const one = (i) => new Promise((res) => { if (this.frames[i]) return res(); const im = new Image(); im.decoding = 'async'; im.src = base + String(i).padStart(3, '0') + '.' + EXT;
      im.onload = () => (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { if (!this.frames[i]) { this.frames[i] = im; this.loaded++; this.key = ''; forceAll = true; moTick(); } res(); }); im.onerror = () => res(); });
    await one(0); await one(N - 1);
    for (const st of [8, 4, 2, 1]) { const q = []; for (let i = 0; i < N; i += st) q.push(i); for (let k = 0; k < q.length; k += 6) await Promise.all(q.slice(k, k + 6).map(one)); }
    // HD twins where the screen can show more, never on data saver or slow connections; ?hd=0 turns them off
    const fw = this.portrait ? 720 : 1280; if (!this.e.hd || EXT !== 'webp' || /[?&]hd=0\b/.test(location.search) || net.saveData || /(^|-)2g|3g/.test(net.effectiveType || '') || this.can.width < fw * 1.1) return;
    const hb = FILM_DIR + (this.portrait ? this.e.mh : this.e.dh) + '/', seen = new Set(), q = [], add = (i) => { if (!seen.has(i)) { seen.add(i); q.push(i); } };
    add(Math.round(this.p * (N - 1))); for (const st of [8, 4, 2, 1]) for (let i = 0; i < N; i += st) add(i);
    const hd = (i) => new Promise((res) => { const im = new Image(); im.decoding = 'async'; im.src = hb + String(i).padStart(3, '0') + '.webp';
      im.onload = () => (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { this.frames[i] = im; this.hdn++; this.key = ''; forceAll = true; moTick(); res(); }); im.onerror = () => res(); });
    for (let k = 0; k < q.length; k += 4) await Promise.all(q.slice(k, k + 4).map(hd));
  }
  near(i) { const F = this.frames, N = this.e.n; if (F[i]) return F[i]; for (let d = 1; d < N; d++) { if (F[i - d]) return F[i - d]; if (F[i + d]) return F[i + d]; } return null; }
  set(p) {
    this.p = clamp(p); if (!this.e || !this.loaded) return;
    const N = this.e.n, fi = this.p * (N - 1), bl = this.blend && fi >= this.blendFrom, i0 = bl ? Math.floor(fi) : Math.round(fi), t = bl ? fi - i0 : 0; // camera moves: snap; locked camera: blend neighbours
    const key = i0 + ':' + (t > .02 ? t.toFixed(2) : 0) + ':' + this.loaded + ':' + this.hdn + ':' + this.can.width;
    if (key === this.key) return; this.key = key;
    const a = this.near(i0), b = t > .02 ? this.near(Math.min(N - 1, i0 + 1)) : null; if (!a) return;
    const c = this.ctx, A = this.portrait ? this.Am : this.A;
    const dr = (im, al) => { const s = Math.max(this.can.width / im.naturalWidth, this.can.height / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s; c.globalAlpha = al; c.drawImage(im, (this.can.width - w) * A[0], (this.can.height - h) * A[1], w, h); };
    dr(a, 1); if (b && b !== a) dr(b, t); c.globalAlpha = 1; this.draws++;
    if (!this.el.classList.contains('ready')) this.el.classList.add('ready');
  }
}
const films = $$('.film').map((el) => new Film(el));
window.__films = films;

/* ---------------- 1. first screen: the season's film runs under the scroll; the words leave near the end ---------------- */
(() => {
  const sec = $('#top'), pin = sec.querySelector('.hpin'), text = sec.querySelector('.htext'), cue = sec.querySelector('.cue');
  MO.push({ sec, st: pin, p: -1, update(p) {
    const f = films.find((x) => x.el.closest('#top') && x.el.offsetParent !== null);
    if (f) f.set(seg(p, 0, .92));
    const t = seg(p, .4, .66); setO(text, 1 - t); setT(text, t ? `translate(0,${(-40 * eio(t)).toFixed(1)}px)` : 'none');
    if (cue) setO(cue, 1 - seg(p, .02, .08));
  } });
})();

/* ---------------- 3D (three.js, loaded once in idle time; one WebGL context draws every piece) ---------------- */
let SYS = null, sysP = null;
const idle = window.requestIdleCallback || ((f) => setTimeout(f, 60));
const dprFor = (W, Hh) => { let d = Math.min(devicePixelRatio || 1, 2); while (W * Hh * d * d > 3.4e6 && d > 1) d -= .25; return d; };
function loadSys() {
  return sysP || (sysP = import('./r4/system.js').then((m) => m.createSystem()).then((s) => { SYS = s; return s; })
    .catch((err) => { console.warn('3D unavailable; showing the still picture.', err && err.message); return null; }));
}

/* ---------------- 2. Tell us what's wrong: scroll steps through five problems; drag the ring or tap it to move a stop ---------------- */
(() => {
  const sec = $('#wrong'); if (!sec) return;
  const st = sec.querySelector('.mstage'), box = $('#tdial'), cv = box.querySelector('canvas');
  const DATA = JSON.parse($('#tst-data').textContent);
  const set = () => { const s = season(); return { probs: $$(`.probs.s-${s} .tprob`, sec), nums: $$(`.tnums.s-${s} .tnum`, sec), ans: $$(`.tanss.s-${s} .tans`, sec) }; };
  let E = set(), N = 5, piece = null, W = 0, Hh = 0, on = -1, ov = null, ovT = 0, lastP = 0;
  const o = { sec, st, p: -1 };
  const sOf = (p) => { const u = clamp(p) * N, i = Math.min(N - 1, Math.floor(u)), q = u - i; return i >= N - 1 ? N - 1 : i + eio(seg(q, .62, 1)); };
  const goto = (i) => { const span = sec.offsetHeight - st.offsetHeight, top = sec.getBoundingClientRect().top + scrollY; scrollTo({ top: Math.round(top + span * ((i + .3) / N)), behavior: 'smooth' }); };
  sec._layout = () => { W = box.clientWidth; Hh = box.clientHeight; };
  o.update = (p) => {
    lastP = p; const s = ov != null ? ov : sOf(p), k = Math.round(s);
    if (k !== on) { on = k; [E.probs, E.nums, E.ans].forEach((a) => a.forEach((el, i) => el.classList.toggle('on', i === k))); }
    if (piece && W > 0) SYS.draw(piece, cv, { s, p, W, H: Hh, dpr: dprFor(W, Hh), phone: isMobile() });
  };
  const apply = () => { if (piece) { const d = DATA[season()]; piece.setSet(d.disp, d.cols, season()); } };
  seasonListeners.push(() => { E = set(); on = -1; apply(); o.p = -1; });
  o.build = () => { piece = SYS.piece('thermostat'); apply(); sec.classList.add('gl-on'); sec._layout(); if (document.fonts) document.fonts.ready.then(() => { piece.redraw(); o.p = -1; moTick(); }); };
  sec.addEventListener('click', (e) => { const b = e.target.closest('.tprob,.tnum'); if (b) goto(+b.dataset.i); });
  let d = null;
  const settle = (target) => {
    const from = ov == null ? sOf(lastP) : ov, t0 = performance.now();
    const step = (now) => { const t = clamp((now - t0) / 240); ov = from + (target - from) * eo(t); o.update(lastP); if (t < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step); goto(target);
    clearTimeout(ovT); ovT = setTimeout(() => { ov = null; o.p = -1; moTick(); }, 1100);
  };
  box.addEventListener('pointerdown', (e) => { if (e.button) return; clearTimeout(ovT); d = { x: e.clientX, s0: ov == null ? sOf(lastP) : ov, moved: false, id: e.pointerId }; box.classList.add('drag'); });
  addEventListener('pointermove', (e) => { if (!d || e.pointerId !== d.id) return; const dx = e.clientX - d.x; if (Math.abs(dx) > 6) d.moved = true; if (!d.moved) return; ov = clamp(d.s0 + dx / (W * .2), 0, N - 1); o.update(lastP); });
  const end = (e, cancel) => { if (!d || e.pointerId !== d.id) return; const was = d; d = null; box.classList.remove('drag');
    if (cancel) { if (ov != null) settle(Math.round(ov)); return; }
    settle(was.moved ? Math.round(ov) : (on + 1) % N); };
  addEventListener('pointerup', (e) => end(e, false)); addEventListener('pointercancel', (e) => end(e, true));
  MO.push(o);
  const io = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { io.disconnect();
    idle(() => loadSys().then((s) => { if (!s) return; idle(() => { try { o.build(); } catch (err) { console.warn('3D piece failed', err && err.message); return; } o.p = -1; moTick(); }, { timeout: 600 }); }), { timeout: 1200 }); } }, { rootMargin: '150% 0px 150% 0px' });
  io.observe(sec);
})();

/* ---------------- 3. Why Alliance: the gauge film holds at each reason; the last stop opens onto the team ---------------- */
(() => {
  const sec = $('#why'); if (!sec) return;
  const st = sec.querySelector('.mstage'), stops = $$('.wstop', sec), ticks = $$('.xticks i', sec), team = sec.querySelector('.wteam'), f = sec.querySelector('.film')._film;
  const N = stops.length; let on = 0;
  // where the film should be at each stop: the push-in, the needle swing, the needle settled (from FILMS.json when it gives them)
  const fs = () => { if (!f.e) return [0, .45, 1, 1]; const n = f.e.n - 1, S = f.e.stops; let a = null, b = null;
    if (Array.isArray(S) && S.length) { const v = S.map((x) => typeof x === 'object' ? +pick(x, 'frame', 'f', 'at') : +x).filter((x) => x >= 0); a = v[0]; b = v[v.length - 1]; }
    else if (S && typeof S === 'object') { a = +pick(S, 'push_end', 'pushEnd', 'push', 'in'); b = +pick(S, 'needle_settled', 'settle', 'settled', 'set', 'end'); }
    a = a > 0 ? a / n : .45; b = b > 0 ? b / n : 1; return [0, a, b, b]; };
  MO.push({ sec, st, p: -1, update(p) {
    const u = clamp(p) * N, i = Math.min(N - 1, Math.floor(u)), q = u - i, s = i >= N - 1 ? N - 1 : i + eio(seg(q, .55, 1));
    const k = Math.round(s); if (k !== on) { on = k; stops.forEach((el, j) => el.classList.toggle('on', j === k)); ticks.forEach((el, j) => el.classList.toggle('on', j === k)); }
    const F = fs(), i0 = Math.min(N - 2, Math.floor(s)), fp = lerp(F[i0], F[i0 + 1], s - i0); f.set(fp);
    setO(team, seg(s, 2.5, 2.95));
  } });
})();

/* ---------------- 4. chapters: the film runs as the chapter arrives; the giant word rises letter by letter ---------------- */
$$('.chap').forEach((ch) => {
  const sec = ch.querySelector('.ccurtain'), st = ch.querySelector('.cstage'), f = ch.querySelector('.film')._film, ls = $$('.cword .l', ch), n = ls.length;
  MO.push({ sec, st, p: -1, live: true, update(p) {
    // p counts while the stage is pinned; the film also runs as the stage slides in from below
    const r = sec.getBoundingClientRect(), vh = innerHeight, pre = clamp(1 - r.top / vh);
    f.set(clamp(pre * .25 + p * .75));
    ls.forEach((l, i) => { const t = eo(seg(pre * .55 + p * .9, .35 + i * .035, .62 + i * .035)); setT(l, t >= 1 ? 'none' : `translate(0,${((1 - t) * 105).toFixed(1)}%)`); });
  } });
});

/* ---------------- 5. how a visit goes: each step deals its photo onto the stack ---------------- */
(() => {
  const sec = $('#visit'); if (!sec) return;
  const st = sec.querySelector('.mstage'), steps = $$('.vstep', sec), ph = $$('.vph', sec), N = steps.length; let on = 0;
  ph.forEach((p) => { const d = document.createElement('i'); d.className = 'dim'; p.appendChild(d); p._dim = d; });
  MO.push({ sec, st, p: -1, update(p) {
    const u = clamp(p) * N, i = Math.min(N - 1, Math.floor(u)), q = u - i, s = i >= N - 1 ? N - 1 : i + eio(seg(q, .5, 1));
    const k = Math.round(s); if (k !== on) { on = k; steps.forEach((el, j) => el.classList.toggle('on', j === k)); }
    ph.forEach((el, j) => {
      const t = j === 0 ? 1 : clamp(s - (j - 1)), after = clamp(s - j);
      const sc = 1 - .06 * after, y = (1 - t) * 112, rot = (1 - t) * (j % 2 ? 4 : -4);
      setT(el, t >= 1 && after <= 0 ? 'none' : `translate(0,${y.toFixed(2)}%) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(4)})`);
      setO(el._dim, after * .45);
    });
  } });
})();

/* ---------------- sign-off: the sheen crosses the logo, the proof row rolls in like a counter ---------------- */
(() => {
  const sec = $('#signoff'); if (!sec) return;
  const lg = sec.querySelector('.lg'), rolls = $$('.roll', sec);
  const ABC = 'ABCDEFGHJKLMNPRSTUVWXYZ';
  rolls.forEach((r) => { const txt = r.dataset.roll; r.setAttribute('aria-label', txt); r.textContent = ''; r._cols = [];
    [...txt].forEach((ch, ci) => { const c = document.createElement('span'); c.className = 'col'; c.setAttribute('aria-hidden', 'true'); let seq;
      if (/\d/.test(ch)) { seq = []; for (let d = 0; d <= +ch; d++) seq.push(String(d)); if (seq.length < 4) seq = ['7', '8', '9'].concat(seq); }
      else if (/[A-Z]/.test(ch)) { seq = []; for (let k = 0; k < 5; k++) seq.push(ABC[(ABC.indexOf(ch) + 23 - (5 - k) * 3 + ci) % ABC.length]); seq.push(ch); }
      else seq = [ch];
      seq.forEach((x) => { const s = document.createElement('span'); s.textContent = x; c.appendChild(s); }); r.appendChild(c); r._cols.push({ c, n: seq.length }); }); });
  const proof = sec.querySelector('.proof');
  // each counter column is as wide as the character it lands on, so the row reads as one word
  const sizeCols = () => rolls.forEach((ro) => ro._cols.forEach((c) => { const t = document.createElement('span'); t.style.cssText = 'position:absolute;visibility:hidden;white-space:pre'; t.textContent = c.c.lastChild.textContent; ro.appendChild(t); c.c.style.width = t.getBoundingClientRect().width + 'px'; t.remove(); }));
  sizeCols(); if (document.fonts) document.fonts.ready.then(sizeCols);
  MO.push({ sec, st: null, p: -1, view: true, update() {
    const vh = innerHeight, lr = lg.getBoundingClientRect(), pr = proof.getBoundingClientRect();
    // the sheen crosses while the logo rises through the lower two-thirds of the screen; the counters land before the row reaches the middle
    lg.style.setProperty('--sx', (100 - eio(seg((vh - lr.top) / vh, .15, .75)) * 100).toFixed(2) + '%');
    const t = (vh - pr.top) / vh;
    rolls.forEach((ro, i) => ro._cols.forEach((c, j) => { const k = eo(seg(t, .06 + i * .04 + j * .02, .3 + i * .04 + j * .02)); setT(c.c, `translate(0,${(-(c.n - 1) * k).toFixed(3)}em)`); }));
  } });
})();

/* ---------------- questions: fine airflow lines that move only with the scroll, tinted by the season ---------------- */
(() => {
  const sec = $('#faq'), cv = sec && sec.querySelector('.air'); if (!cv) return;
  const c = cv.getContext('2d'); let W = 0, Hh = 0, dpr = 1;
  sec._layout = () => { W = sec.clientWidth; Hh = sec.clientHeight; dpr = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr); };
  MO.push({ sec, st: null, p: -1, view: true, update() {
    if (!W) sec._layout(); const r = sec.getBoundingClientRect(), ph = (innerHeight - r.top) / (innerHeight + r.height);
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, Hh);
    const col = getComputedStyle(H).getPropertyValue('--sea').trim() || '#C9733F'; c.strokeStyle = col; c.lineWidth = 1;
    for (let k = 0; k < 16; k++) { const y0 = Hh * (k + .5) / 16, amp = 18 + (k % 5) * 7, fr = .0026 + (k % 4) * .0007, sh = ph * 9 + k * 1.7;
      c.globalAlpha = .1 + (k % 3) * .05; c.beginPath();
      for (let x = 0; x <= W; x += 12) { const y = y0 + Math.sin(x * fr + sh) * amp + Math.sin(x * fr * 2.3 - sh * .6) * amp * .3; x ? c.lineTo(x, y) : c.moveTo(x, y); }
      c.stroke(); }
    c.globalAlpha = 1;
  } });
  seasonListeners.push(() => moTick());
})();

/* ---------------- frosted backdrops drift slower than the page where CSS scroll-driven animations are missing ---------------- */
const noTL = !(CSS.supports && CSS.supports('animation-timeline: view()'));
const driftEls = noTL ? $$('[data-drift]') : [];
const flogo = noTL ? $('#flogo') : null;
function driftUpdate() {
  const vh = innerHeight;
  driftEls.forEach((el) => { const r = el.parentElement.getBoundingClientRect(); if (r.bottom < -60 || r.top > vh + 60) return;
    const t = clamp((vh - r.top) / (vh + r.height)); setT(el, `translate(0,${(-4.5 + 9 * t).toFixed(2)}%)`); });
  if (flogo) { const r = flogo.getBoundingClientRect(); if (r.top < vh + 40 && r.bottom > -40) { const t = clamp((vh - r.top) / (vh * .45)); setT(flogo, `scale(${(.82 + .18 * t).toFixed(4)})`); setO(flogo, .2 + .8 * t); } }
}

/* ---------------- one scheduler for all of the above ---------------- */
function moRun() {
  moQ = 0; const vh = innerHeight, fa = forceAll; forceAll = false;
  MO.forEach((m) => { const r = m.sec.getBoundingClientRect(); if (r.bottom < -vh * .5 || r.top > vh * 1.5) return;
    const p = m.st ? pinP(m.sec, m.st) : -2 - r.top; if (m.p !== p || m.live || fa) { m.p = p; m.update(p); } });
  driftUpdate();
}
function layoutAll() { films.forEach((f) => { if (f.size()) { f.key = ''; if (f.e && !f.started && f.el.offsetParent !== null) { const r = f.el.getBoundingClientRect(); if (r.top < innerHeight * 2.5 && r.bottom > -innerHeight * 1.5) f.load(); } } });
  MO.forEach((m) => { m.sec._layout && m.sec._layout(); m.p = -1; }); moRun(); }
addEventListener('scroll', moTick, { passive: true });
let rzT = 0; addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(layoutAll, 60); });
layoutAll();
if (document.fonts) document.fonts.ready.then(layoutAll);
addEventListener('load', layoutAll);
})();
