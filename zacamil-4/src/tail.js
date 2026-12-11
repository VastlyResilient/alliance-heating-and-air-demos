/* ---------- Photo drift fallback where CSS scroll-driven animations are missing (reviews, closing photo) and tilt fallback ---------- */
const hasSDA = !!(window.CSS && CSS.supports && CSS.supports('animation-timeline: view()'));
const driftEls = hasSDA ? [] : $$('.rvx .bg, .fin .bg');
const tiltImgs = $$('.tilt img');   /* driven from scroll in JS: Chrome kept repainting a half-finished CSS view() tilt at rest */
const eo = (t) => 1 - Math.pow(1 - t, 3);
function driftUpdate() {
  const vh = innerHeight;
  driftEls.forEach((el) => {
    const r = el.parentElement.getBoundingClientRect(); if (r.bottom < -60 || r.top > vh + 60) return;
    const t = clamp((vh - r.top) / (vh + r.height)); el.style.transform = `translate(0,${(5.5 - 11 * t).toFixed(2)}%)`;
  });
  tiltImgs.forEach((im) => {
    const r = im.getBoundingClientRect(); if (r.bottom < -40 || r.top > vh + 40) return;
    const t = eo(clamp((vh - r.top) / (vh * .48 + r.height * .48))), v = t.toFixed(3); if (im._v === v) return; im._v = v;
    const ry = parseFloat(getComputedStyle(im.parentElement).getPropertyValue('--ry')) || 0;
    im.style.transform = t >= 1 ? 'none' : `rotateX(${(8 * (1 - t)).toFixed(2)}deg) rotateY(${(ry * (1 - t)).toFixed(2)}deg) scale(${(.95 + .05 * t).toFixed(4)})`;
  });
}

/* ---------- First-screen rating counters: 4.8 and 132 count up once ---------- */
(function countUp() {
  const els = $$('[data-count]'); if (!els.length) return;
  const t0 = performance.now() + 350, dur = 1500;
  const step = (now) => { const t = eo(clamp((now - t0) / dur)); els.forEach((el) => { el.textContent = (+el.dataset.count * t).toFixed(+(el.dataset.dec || 0)); }); if (t < 1) requestAnimationFrame(step); };
  els.forEach((el) => { el.textContent = (0).toFixed(+(el.dataset.dec || 0)); }); requestAnimationFrame(step);
})();

/* ---------- THE VISIT: pinned stage; the 3D line set (visit3d.js, three.js) renders only when scroll changes ---------- */
const vsec = $('#visit'), vstage = $('#vstage'), vcanvas = $('#vc');
const vphA = $('#vphA'), vphB = $('#vphB'), vshA = $('#vshA'), vshB = $('#vshB'), vbed = $('#vbed'), vsoftA = vphA.querySelector('.soft');
const vsteps = $$('.vs', vsec).map((el) => ({ el, a: +el.dataset.a, b: +el.dataset.b })), vrail = $('#vrail'), vrailLi = $$('li', vrail);
const vplate = $('#vplateImg');
let V3 = null, vLast = -1, vLoading = false, vW = 0, vH = 0;
const setClip = (els, v) => els.forEach((el) => { el.style.clipPath = el.style.webkitClipPath = v; el.style.visibility = v === 'hide' ? 'hidden' : 'visible'; });
function vLayout() {
  const hdr = isMobile() ? 60 : 72;
  if (isMobile()) { const zoneB = vH * .5; return { phone: true, zx: .5, zy: (hdr + (zoneB - hdr) / 2) / vH, zw: .9, zh: (zoneB - hdr) / vH * .9 }; }
  return { phone: false, zx: .7, zy: (hdr + (vH - hdr) / 2) / vH, zw: .52, zh: (vH - hdr) / vH * .84 };
}
function vFrame(force) {
  const r = vsec.getBoundingClientRect(), vh = innerHeight;
  if (!force && (r.bottom < -vh * .3 || r.top > vh * 1.3)) return;
  const p = clamp(-r.top / (vsec.offsetHeight - vstage.offsetHeight));
  if (!force && p === vLast) return; vLast = p;
  const mob = isMobile(), L = vLayout(), diag = Math.hypot(vW, vH) * 1.05;
  // step copy: one at a time, rising in and out with scroll
  let active = -1;
  vsteps.forEach((s, i) => {
    const tin = range(p, s.a, s.a + .014), tout = range(p, s.b - .014, s.b), o = Math.min(tin, 1 - tout);
    s.el.style.opacity = o.toFixed(3); s.el.style.pointerEvents = o > .6 ? 'auto' : 'none';
    const y = (26 * (1 - tin) - 26 * tout).toFixed(1);
    s.el.style.transform = mob ? `translate(0,${y}px)` : `translate(0,calc(-50% + ${y}px))`;
    if (p >= s.a) active = i;
  });
  vrailLi.forEach((li, i) => li.classList.toggle('on', i + 1 <= active));
  vrail.style.opacity = active >= 1 ? 1 : 0; vrail.classList.toggle('room', p > .76);
  // step 2: the van photograph opens in its frame
  const pt = ioCubic(range(p, .208, .25)); vplate.parentElement.style.clipPath = vplate.parentElement.style.webkitClipPath = pt >= 1 ? 'none' : `inset(${(42 * (1 - pt)).toFixed(2)}% ${(30 * (1 - pt)).toFixed(2)}% round 14px)`;
  vplate.style.transform = `scale(${(1.22 - .22 * pt).toFixed(4)})`;
  // 3D
  let o = null;
  if (V3) o = V3.update(p, L);
  const inside = p >= .745;
  // photograph A (mechanical room): seen through the wall opening, then the camera goes through it
  if (!inside) {
    let c;
    if (o && o.hole) c = o.hole.r > diag ? 'none' : (p > .5 ? `circle(${o.hole.r.toFixed(1)}px at ${o.hole.x.toFixed(1)}px ${o.hole.y.toFixed(1)}px)` : 'hide');
    else { const t = range(p, .62, .745); c = t <= 0 ? 'hide' : `circle(${(t * t * diag).toFixed(1)}px at ${(L.zx * vW).toFixed(1)}px ${(L.zy * vH).toFixed(1)}px)`; }
    setClip([vphA, vshA], c);
  } else setClip([vphA, vshA], 'none');
  vsoftA.style.opacity = (range(p, .758, .80) * .96).toFixed(3);
  vshA.style.opacity = range(p, .755, .80).toFixed(3);
  vbed.style.opacity = (1 - range(p, .70, .745)).toFixed(3);
  // photograph B (the warm room): opens out of the thermostat face
  const ap = ioCubic(range(p, .974, .997));
  if (ap <= 0) setClip([vphB, vshB], 'hide');
  else {
    const cx = o && o.thermo ? o.thermo.x : L.zx * vW, cy = o && o.thermo ? o.thermo.y : L.zy * vH, r0 = o && o.thermo ? o.thermo.r * .9 : 40;
    setClip([vphB, vshB], ap >= 1 ? 'none' : `circle(${(r0 + (diag - r0) * ap * ap).toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`);
  }
}
function vMeasure() { vW = vstage.clientWidth; vH = vstage.clientHeight; if (V3) V3.resize(vW, vH); vFrame(true); }
async function vLoad() {
  if (vLoading) return; vLoading = true;
  try {
    const [T, rb, re, mod] = await Promise.all([import('three'), import('three/addons/geometries/RoundedBoxGeometry.js'), import('three/addons/environments/RoomEnvironment.js'), import('./visit3d.js')]);
    if (document.fonts && document.fonts.load) await Promise.race([Promise.all([document.fonts.load('400 40px "League Gothic"'), document.fonts.load('700 34px "Roboto Mono"'), document.fonts.load('400 26px "Roboto Mono"')]), new Promise((r) => setTimeout(r, 1500))]);
    V3 = mod.buildVisit(T, rb.RoundedBoxGeometry, re.RoomEnvironment, vcanvas);
    window.__visit = V3;
    vMeasure();
    requestAnimationFrame(() => requestAnimationFrame(() => {
      vsec.classList.add('gl-on');
      requestAnimationFrame(() => requestAnimationFrame(() => { if (!vcanvas.getAnimations().length && getComputedStyle(vcanvas).opacity !== '1') { vsec.classList.remove('gl-on'); void vcanvas.offsetWidth; vsec.classList.add('gl-on'); } }));
    }));
  } catch (err) { V3 = null; console.warn('The 3D line set is unavailable; showing the still.', err && err.message); }
}
{ const idle = window.requestIdleCallback || ((f) => setTimeout(f, 60));
  const vio = new IntersectionObserver((es) => { if (es.some((x) => x.isIntersecting)) { vio.disconnect(); idle(vLoad, { timeout: 1200 }); } }, { rootMargin: '200% 0px 200% 0px' }); vio.observe(vsec); }
vcanvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); vsec.classList.remove('gl-on'); V3 = null; });
