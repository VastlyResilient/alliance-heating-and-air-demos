/* ---------- Scroll films: canvas frame sequences (never <video>), loaded coarse to fine, drawn only when the frame changes.
   The frame sets are listed at build time (window.__FILMS, from img/film/); a film that has not landed keeps its still. ---------- */
const FMETA = window.__FILMS || {};
const FROOT = '{{FILMROOT}}';
class Film {
  constructor(el, o = {}) {
    this.el = el; this.name = el.dataset.film; this.can = el.querySelector('canvas'); this.ctx = this.can.getContext('2d');
    this.info = FMETA[this.name] || null; this.blendFrom = o.blendFrom == null ? Infinity : o.blendFrom;
    this.anch = o.anch || [.5, .5]; this.anchM = o.anchM || [.5, .5];
    this.frames = []; this.N = this.info ? this.info.n : 0; this.loaded = 0; this.hd = 0; this.fp = 0; this.key = ''; this.state = 0; this.draws = 0; this.fi = 0; this.gen = 0;
    el._film = this;
  }
  get ok() { return !!this.info; }
  size() {
    const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return;
    const dpr = Math.min(devicePixelRatio || 1, 3, 2560 / Math.max(w, h)), cw = Math.round(w * dpr), ch = Math.round(h * dpr);
    if (cw !== this.can.width || ch !== this.can.height) { this.can.width = cw; this.can.height = ch; this.key = ''; }
    const por = innerHeight > innerWidth; if (this.state && por !== this.por) { this.stop(); this.start(); } else if (this.state) this.draw();
  }
  start() {
    if (this.state || !this.info) return; this.state = 1; const I = this.info, gen = ++this.gen;
    this.por = innerHeight > innerWidth;   /* the set is picked by screen shape (skill rule): portrait screens get the 9:16 window */
    this.base = FROOT + (this.por && I.m ? I.m : I.d) + '/'; this.hdBase = this.por ? (I.mh && FROOT + I.mh + '/') : (I.dh && FROOT + I.dh + '/');
    this.frames = new Array(this.N); this.loaded = 0; this.hd = 0; this.size();
    const load = (i, base, hd) => new Promise((res) => {
      if (gen !== this.gen || (!hd && this.frames[i])) return res();
      const im = new Image(); im.decoding = 'async'; im.src = base + String(i).padStart(3, '0') + '.webp';
      im.onload = () => (im.decode ? im.decode() : Promise.resolve()).catch(() => {}).then(() => { if (gen === this.gen) { this.frames[i] = im; hd ? this.hd++ : this.loaded++; if (Math.abs(i - this.fi) < 9) this.later(); } res(); });
      im.onerror = res;
    });
    (async () => {
      await load(0, this.base); await load(this.N - 1, this.base);
      for (const st of [8, 4, 2, 1]) { const q = []; for (let i = 0; i < this.N; i += st) q.push(i); for (let k = 0; k < q.length; k += 6) { if (gen !== this.gen) return; await Promise.all(q.slice(k, k + 6).map((i) => load(i, this.base))); } }
      const net = navigator.connection || {}, fw = this.por ? 720 : 1280, fh = this.por ? 1280 : 720;
      if (!this.hdBase || net.saveData || /(^|-)2g|3g/.test(net.effectiveType || '') || /[?&]hd=0\b/.test(location.search) || Math.max(this.can.width / fw, this.can.height / fh) <= 1.1) return;
      const seen = new Set(), q = [], add = (i) => { if (!seen.has(i)) { seen.add(i); q.push(i); } }; add(Math.round(this.fi));
      for (const st of [8, 4, 2, 1]) for (let i = 0; i < this.N; i += st) add(i);
      for (let k = 0; k < q.length; k += 4) { if (gen !== this.gen) return; await Promise.all(q.slice(k, k + 4).map((i) => load(i, this.hdBase, true))); }
    })();
  }
  stop() { this.gen++; this.state = 0; this.frames = []; this.loaded = 0; this.key = ''; }
  later() { if (this._q) return; this._q = true; requestAnimationFrame(() => { this._q = false; this.draw(); }); }
  near(i) { const f = this.frames; if (f[i]) return f[i]; for (let d = 1; d < this.N; d++) { if (f[i - d]) return f[i - d]; if (f[i + d]) return f[i + d]; } return null; }
  /* fp: 0..1 through the film, or pass a frame number with frame() */
  set(fp) { this.frame(clamp(fp) * (this.N - 1)); }
  frame(fi) { this.fi = Math.min(Math.max(fi, 0), Math.max(0, this.N - 1)); if (this.state) this.draw(); }
  draw() {
    if (!this.state || !this.can.width) return;
    const blend = this.fi >= this.blendFrom, i0 = blend ? Math.floor(this.fi) : Math.round(this.fi), t = blend ? this.fi - i0 : 0;
    const a = this.near(i0), b = t > .02 ? this.near(Math.min(this.N - 1, i0 + 1)) : null; if (!a) return;
    const key = i0 + '|' + t.toFixed(2) + '|' + this.loaded + '|' + this.hd + '|' + this.can.width; if (key === this.key) return; this.key = key; this.draws++;
    const c = this.ctx, A = this.por ? this.anchM : this.anch, cw = this.can.width, ch = this.can.height;
    const put = (im, al) => { const s = Math.max(cw / im.naturalWidth, ch / im.naturalHeight), w = im.naturalWidth * s, h = im.naturalHeight * s; c.globalAlpha = al; c.drawImage(im, (cw - w) * A[0], (ch - h) * A[1], w, h); };
    put(a, 1); if (b && b !== a) put(b, t); c.globalAlpha = 1;
    if (!this.ready) { this.ready = true; this.el.classList.add('ready'); }
  }
}
const films = {};
$$('.film[data-film]').forEach((el) => { films[el.dataset.film] = new Film(el, { blendFrom: el.dataset.blend == null ? null : +el.dataset.blend, anch: (el.dataset.anch || '.5,.5').split(',').map(Number), anchM: (el.dataset.anchm || el.dataset.anch || '.5,.5').split(',').map(Number) }); });
window.__films = films;
/* load a film when it comes within two and a half screens, drop its frames once it is three or four screens away (phones keep one or two sets in memory) */
function filmsNear() {
  const vh = innerHeight;
  for (const k in films) { const f = films[k]; if (!f.ok) continue; if (f.el.offsetParent === null && getComputedStyle(f.el).display === 'none') { if (f.state) f.stop(); continue; }
    const r = f.el.getBoundingClientRect(), near = r.bottom > -1.5 * vh && r.top < 2.5 * vh, far = r.bottom < -3 * vh || r.top > 4 * vh;
    if (near && !f.state) f.start(); else if (far && f.state) f.stop(); }
}
