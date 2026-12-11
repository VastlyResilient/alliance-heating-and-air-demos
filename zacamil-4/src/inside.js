(function(){
const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ioCubic = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const range = (p, a, b) => clamp((p - a) / (b - a));
/*GEO*/
let q = false;
const run = () => { q = false; geoUpdate(); };
addEventListener('scroll', () => { if (!q) { q = true; requestAnimationFrame(run); } }, { passive: true });
addEventListener('resize', () => { geoS && (geoS.k = -1); run(); });
run();
})();
