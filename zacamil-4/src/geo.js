/* ---------- Geothermal: the lawn photograph slides up and the ground under it comes into view (one strip, 2D translate) ---------- */
const geo2 = $('#geo2');
const geoS = geo2 && { st: geo2.querySelector('.gstage'), strip: $('#geoStrip'), cut: geo2.querySelector('.gcut'), fb: $('#geoFB'), ta: $('#geoTA'), tb: $('#geoTB'), k: -1 };
function geoUpdate() {
  if (!geo2) return; const r = geo2.getBoundingClientRect(), vh = innerHeight; if (r.bottom < -80 || r.top > vh + 80) return;
  const p = clamp(-r.top / (geo2.offsetHeight - geoS.st.offsetHeight)); if (p === geoS.k) return; geoS.k = p;
  const gh = geoS.cut.offsetHeight, z = ioCubic(range(p, .14, .62)), t = range(p, .56, .7);
  geoS.strip.style.transform = `translate(0,${(-gh * z).toFixed(1)}px)`;
  geoS.ta.style.opacity = (1 - range(p, .08, .2)).toFixed(3);
  geoS.fb.style.opacity = range(p, .42, .62).toFixed(3);
  geoS.tb.style.opacity = t.toFixed(3); geoS.tb.style.transform = `translate(0,${(18 * (1 - t)).toFixed(1)}px)`;
}

