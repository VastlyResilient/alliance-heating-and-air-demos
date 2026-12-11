/* inside/: the boiler, heat pump and pool-room dehumidifier from round 3, each starting as Alliance's own job photo.
   One WebGL context draws all three into their own canvases, only when scroll or input changed (0 draws at rest). */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (p, a, b) => clamp((p - a) / (b - a));
const eio = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const isMobile = () => matchMedia('(max-width:767px)').matches;
const pinP = (sec, st) => { const span = sec.offsetHeight - st.offsetHeight; return span > 0 ? clamp(-sec.getBoundingClientRect().top / span) : 0; };
const setO = (el, v) => { const s = v.toFixed(3); if (el._o !== s) { el._o = s; el.style.opacity = s; } };
const dprFor = (W, H) => { let d = Math.min(devicePixelRatio || 1, 2); while (W * H * d * d > 3.4e6 && d > 1) d -= .25; return d; };
const rio = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
$$('[data-rv]').forEach((el) => rio.observe(el));
const MO = []; let SYS = null, sysP = null, moQ = 0;
const idle = window.requestIdleCallback || ((f) => setTimeout(f, 60));
function loadSys() {
  return sysP || (sysP = import('../r4/system.js').then((m) => m.createSystem()).then((s) => { SYS = s; return s; })
    .catch((err) => { console.warn('3D unavailable; showing the still pictures.', err && err.message); return null; }));
}
function arm(o) {
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect();
    idle(() => loadSys().then((s) => { if (!s) return; idle(() => { try { o.build(); } catch (err) { console.warn('3D piece failed', err && err.message); return; } o.p = -1; moTick(); }, { timeout: 600 }); }), { timeout: 1200 }); } }, { rootMargin: '150% 0px 150% 0px' });
  io.observe(o.sec);
}
$$('.xp').forEach((sec) => {
  const st = sec.querySelector('.mstage'), box = sec.querySelector('.x3d'), cv = box.querySelector('canvas'), still = box.querySelector('.still');
  const labs = $$('.xl', sec), ticks = $$('.xticks i', sec), dot = sec.querySelector('.xdot');
  const photo = sec.querySelector('.xphoto'), big = sec.querySelector('.xslot-big'), sm = sec.querySelector('.xslot-sm'), cap = sec.querySelector('.xcap');
  const name = sec.dataset.piece, N = +sec.dataset.n;
  let piece = null, W = 0, H = 0, R = { dx: 0, dy: 0, s: 1 }, on = -9;
  const o = { sec, st, p: -1 };
  sec._layout = () => {
    W = box.clientWidth; H = box.clientHeight;
    if (!photo) return;
    photo.style.transform = 'none';
    const sr = st.getBoundingClientRect(), b = big.getBoundingClientRect(), s = sm.getBoundingClientRect();
    photo.style.left = (b.left - sr.left) + 'px'; photo.style.top = (b.top - sr.top) + 'px'; photo.style.width = b.width + 'px'; photo.style.height = b.height + 'px';
    R = { dx: s.left - b.left, dy: s.top - b.top, s: s.width / b.width };
  };
  o.update = (p) => {
    let k, f;
    if (p < .3) { k = -1; f = 0; } else { const u = (p - .3) / .68 * N; k = Math.min(N - 1, Math.floor(u)); f = clamp(u - k); }
    if (k !== on) { on = k; labs.forEach((l, i) => l.classList.toggle('on', i === k + 1)); ticks.forEach((t, i) => t.classList.toggle('on', i === k)); }
    if (photo) {
      const t = eio(seg(p, .025, .12)), s = 1 + (R.s - 1) * t;
      photo.style.transform = `translate(${(R.dx * t).toFixed(1)}px,${(R.dy * t).toFixed(1)}px) scale(${s.toFixed(4)})`;
      photo.style.borderRadius = (18 / s).toFixed(1) + 'px';
      setO(cap, seg(p, .11, .15)); const a = seg(p, .05, .13); setO(cv, a); setO(still, a);
    }
    let shown = 0;
    if (piece && W > 0) {
      const out = SYS.draw(piece, cv, { p, k, f, W, H, dpr: dprFor(W, H), phone: isMobile() });
      if (out.anchors && k >= 0) { const an = out.anchors[k]; dot.style.transform = `translate(${an.x.toFixed(1)}px,${an.y.toFixed(1)}px)`; shown = clamp(Math.sin(Math.PI * f) * 2.4); }
    }
    setO(dot, shown);
  };
  o.build = () => { piece = SYS.piece(name); sec.classList.add('gl-on'); sec._layout(); };
  MO.push(o); arm(o);
});
function moRun() { moQ = 0; MO.forEach((m) => { const r = m.sec.getBoundingClientRect(); if (r.bottom < -innerHeight || r.top > innerHeight * 2) return; const p = pinP(m.sec, m.st); if (m.p !== p) { m.p = p; m.update(p); } }); }
function moTick() { if (!moQ) moQ = requestAnimationFrame(moRun); }
function layout() { MO.forEach((m) => { m.sec._layout && m.sec._layout(); m.p = -1; }); moRun(); }
addEventListener('scroll', moTick, { passive: true });
addEventListener('resize', layout);
layout();
if (document.fonts) document.fonts.ready.then(layout);
addEventListener('load', layout);
