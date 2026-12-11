/* The Visit: a copper refrigerant line set in true 3D, with the instruments a technician uses on it.
   Built from primitives with physically based materials. Renders only when update() is called (no idle loop).
   Timeline (p = 0..1 across the pinned section):
     0.00-0.16  outdoor unit, frosted suction line and service valves
     0.20-0.31  the valve caps unscrew
     0.31-0.40  gauge hoses run down to the manifold
     0.40-0.52  the gauge needles sweep to their readings
     0.58-0.68  the wall opening, the mechanical room seen through it
     0.68-0.745 the camera goes through the opening
     0.80-0.90  a coupling slides on, is brazed (glows), and cools
     0.94-1.00  the thermostat turns to its set temperature */
export function buildVisit(T, RBox, RoomEnv, canvas) {
  const D = Math.PI / 180;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const range = (p, a, b) => clamp((p - a) / (b - a));
  const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  const V = (x, y, z) => new T.Vector3(x, y, z);

  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = .96;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new T.Scene();
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnv(), .04).texture; pmrem.dispose();
  scene.environmentIntensity = .7;
  const hemi = new T.HemisphereLight(0xffffff, 0xd9d1c5, .5); scene.add(hemi);
  const key = new T.DirectionalLight(0xfff4e8, 2.2); key.castShadow = true;
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: .5, far: 40 });
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .02; key.shadow.radius = 9; key.shadow.blurSamples = 16;
  scene.add(key, key.target);
  const rim = new T.DirectionalLight(0xdfe8ff, .9); scene.add(rim, rim.target);
  const COOL = new T.Color(0xe4eeff), NEUT = new T.Color(0xfff4e8), WARM = new T.Color(0xffdcb8);

  /* ---------- textures ---------- */
  function canvasTex(w, h, draw, color = true) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); if (color) t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; return t;
  }
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const louverMap = canvasTex(256, 512, (x, w, h) => {
    x.fillStyle = '#e9e6e0'; x.fillRect(0, 0, w, h);
    for (let y = 18; y < h - 18; y += 13) {
      const g = x.createLinearGradient(0, y, 0, y + 8); g.addColorStop(0, '#f1eeea'); g.addColorStop(1, '#c4bfb7');
      x.fillStyle = g; x.fillRect(16, y, w - 32, 8); x.fillStyle = '#55524d'; x.fillRect(16, y + 8, w - 32, 5);
    }
  });
  const louverBump = canvasTex(256, 512, (x, w, h) => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    for (let y = 18; y < h - 18; y += 13) { const g = x.createLinearGradient(0, y, 0, y + 13); g.addColorStop(0, '#d8d8d8'); g.addColorStop(.62, '#8a8a8a'); g.addColorStop(.7, '#151515'); g.addColorStop(1, '#151515'); x.fillStyle = g; x.fillRect(16, y, w - 32, 13); }
  }, false);
  // frost: dense at the start of the line, breaking into crystals, gone by the end (u runs along the tube)
  const frostAlpha = canvasTex(1024, 128, (x, w, h) => {
    x.fillStyle = '#000'; x.fillRect(0, 0, w, h);
    const img = x.getImageData(0, 0, w, h), d = img.data;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const u = i / w, cover = 1 - clamp((u - .3) / .68);             // 1 near the valve, 0 at the far end
      const base = Math.pow(cover, 1.15) * 255, v = clamp(base * (.72 + .28 * rnd()) + (rnd() < cover * .06 ? 60 : 0), 0, 255);
      const k = (j * w + i) * 4; d[k] = d[k + 1] = d[k + 2] = v; d[k + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    
  }, false);
  frostAlpha.wrapT = T.RepeatWrapping;
  const frostBump = canvasTex(256, 256, (x, w, h) => {
    const img = x.createImageData(w, h), d = img.data;
    for (let k = 0; k < d.length; k += 4) { const v = rnd() * 255; d[k] = d[k + 1] = d[k + 2] = v; d[k + 3] = 255; }
    x.putImageData(img, 0, 0);
  }, false);
  frostBump.wrapS = frostBump.wrapT = T.RepeatWrapping; frostBump.repeat.set(14, 2);
  const brushed = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#808080'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { x.strokeStyle = `rgba(${rnd() < .5 ? 255 : 0},${rnd() < .5 ? 255 : 0},${rnd() < .5 ? 255 : 0},.06)`; x.strokeStyle = rnd() < .5 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.07)'; const y = rnd() * h; x.beginPath(); x.moveTo(0, y); x.lineTo(w, y + (rnd() - .5) * 2); x.stroke(); }
  }, false);
  brushed.wrapS = brushed.wrapT = T.RepeatWrapping;
  const shadowTex = canvasTex(256, 256, (x, w, h) => {
    const g = x.createRadialGradient(w / 2, h / 2, w * .2, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(.55, 'rgba(0,0,0,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
  function gaugeFace(max, step, band) {
    return canvasTex(512, 512, (x, w) => {
      const c = w / 2; x.fillStyle = '#f6f4ef'; x.beginPath(); x.arc(c, c, c, 0, 7); x.fill();
      const g = x.createRadialGradient(c, c * .8, 20, c, c, c); g.addColorStop(0, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(210,205,196,.55)'); x.fillStyle = g; x.beginPath(); x.arc(c, c, c, 0, 7); x.fill();
      const A0 = 135 * D, SW = 270 * D;                                 // canvas angles: start lower-left, sweep clockwise
      x.strokeStyle = band; x.lineWidth = 14; x.beginPath(); x.arc(c, c, c - 34, A0, A0 + SW); x.stroke();
      const n = max / step * 5;
      for (let i = 0; i <= n; i++) {
        const a = A0 + SW * i / n, maj = i % 5 === 0, r1 = c - 50, r2 = c - (maj ? 92 : 70);
        x.strokeStyle = '#14161c'; x.lineWidth = maj ? 5 : 2;
        x.beginPath(); x.moveTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1); x.lineTo(c + Math.cos(a) * r2, c + Math.sin(a) * r2); x.stroke();
        if (maj) { x.fillStyle = '#14161c'; x.font = '700 34px "Roboto Mono", ui-monospace, monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(i / 5 * step), c + Math.cos(a) * (c - 128), c + Math.sin(a) * (c - 128)); }
      }
      x.fillStyle = '#14161c'; x.font = '400 26px "Roboto Mono", ui-monospace, monospace'; x.fillText('psi', c, c + 96);
      x.fillStyle = band; x.font = '700 22px "Roboto Mono", ui-monospace, monospace'; x.fillText(band === '#1f4fa8' ? 'LOW' : 'HIGH', c, c + 136);
    });
  }

  /* ---------- materials ---------- */
  const copper = new T.MeshStandardMaterial({ color: 0xcf8552, roughness: .27, metalness: 1 });
  const brass = new T.MeshStandardMaterial({ color: 0xc9a25a, roughness: .33, metalness: 1 });
  const brassD = new T.MeshStandardMaterial({ color: 0xb08a48, roughness: .42, metalness: 1 });
  const steel = new T.MeshStandardMaterial({ color: 0xc9ccd0, roughness: .34, metalness: 1, bumpMap: brushed, bumpScale: .4 });
  const chrome = new T.MeshStandardMaterial({ color: 0xe6e8ea, roughness: .12, metalness: 1 });
  const alu = new T.MeshStandardMaterial({ color: 0xaeb4bd, roughness: .38, metalness: .9, bumpMap: brushed, bumpScale: .3 });
  const paint = new T.MeshPhysicalMaterial({ color: 0xdcd8d1, roughness: .5, metalness: 0, clearcoat: .3, clearcoatRoughness: .45 });
  const paintGrey = new T.MeshPhysicalMaterial({ color: 0xd6d2cb, roughness: .55, metalness: 0, clearcoat: .2, clearcoatRoughness: .5 });
  const louver = new T.MeshStandardMaterial({ map: louverMap, bumpMap: louverBump, bumpScale: 1.4, roughness: .55, metalness: 0 });
  const graphite = new T.MeshStandardMaterial({ color: 0x2b2e35, roughness: .5, metalness: .45 });
  const rubberB = new T.MeshPhysicalMaterial({ color: 0x1f4fa8, roughness: .6, metalness: 0, clearcoat: .25, clearcoatRoughness: .5 });
  const rubberR = new T.MeshPhysicalMaterial({ color: 0xb8242b, roughness: .6, metalness: 0, clearcoat: .25, clearcoatRoughness: .5 });
  const rubberY = new T.MeshPhysicalMaterial({ color: 0xdcae2f, roughness: .6, metalness: 0, clearcoat: .25, clearcoatRoughness: .5 });
  const foam = new T.MeshStandardMaterial({ color: 0x1c1d21, roughness: .96, metalness: 0 });
  const glass = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: .04, metalness: 0, transparent: true, opacity: .13, clearcoat: 1, clearcoatRoughness: .03, depthWrite: false });
  const frostMat = new T.MeshStandardMaterial({ color: 0xf2f8fc, roughness: 1, metalness: 0, transparent: true, alphaMap: frostAlpha, bumpMap: frostBump, bumpScale: 2.2, depthWrite: false });
  const silver = new T.MeshStandardMaterial({ color: 0xd7d2c4, roughness: .3, metalness: 1 });

  const mesh = (geo, mat, x = 0, y = 0, z = 0, shadow = true) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = shadow; return m; };
  const cylX = (r, len, seg = 32, r2 = r) => new T.CylinderGeometry(r, r2, len, seg).rotateZ(Math.PI / 2);
  const cylZ = (r, len, seg = 32, r2 = r) => new T.CylinderGeometry(r, r2, len, seg).rotateX(Math.PI / 2);
  const cylY = (r, len, seg = 32, r2 = r) => new T.CylinderGeometry(r, r2, len, seg);
  function roundedPath(pts, R) {
    const path = new T.CurvePath(); let prev = pts[0].clone();
    for (let i = 1; i < pts.length - 1; i++) {
      const p = pts[i], dIn = p.clone().sub(pts[i - 1]), dOut = pts[i + 1].clone().sub(p);
      const r = Math.min(R, dIn.length() * .49, dOut.length() * .49);
      const s = p.clone().addScaledVector(dIn.normalize(), -r), e = p.clone().addScaledVector(dOut.normalize(), r);
      if (s.distanceTo(prev) > 1e-4) path.add(new T.LineCurve3(prev, s));
      path.add(new T.QuadraticBezierCurve3(s, p.clone(), e)); prev = e;
    }
    path.add(new T.LineCurve3(prev, pts[pts.length - 1].clone())); return path;
  }
  const tube = (path, r, mat, seg = 200, rad = 20) => mesh(new T.TubeGeometry(path, seg, r, rad, false), mat);
  const smooth = (pts) => new T.CatmullRomCurve3(pts, false, 'centripetal');

  /* =====================================================================
     EXTERIOR: unit corner, service valves, line set on the wall, gauges, wall opening
     ===================================================================== */
  const E = new T.Group(); scene.add(E);
  const RS = .11, RL = .052, XS = -.21, XL = .21, ZP = .35, YH = -12.5;        // suction, liquid radii and positions

  // outdoor unit (only its lower right corner is ever in frame), on a wall bracket
  E.add(mesh(new RBox(2.3, 3.0, 1.7, 4, .1), paint, -2.72, .95, .97));
  E.add(mesh(new T.PlaneGeometry(1.86, 2.5), louver, -2.72, .95, 1.823));
  E.add(mesh(new T.BoxGeometry(.03, 1.6, 1.3), paintGrey, -1.566, .42, .97));
  for (const [y, z] of [[1.12, .42], [1.12, 1.52], [-.28, .42], [-.28, 1.52]]) E.add(mesh(cylX(.03, .02, 12), graphite, -1.548, y, z));
  E.add(mesh(new T.BoxGeometry(2.4, .1, .12), steel, -2.72, -.6, .45), mesh(new T.BoxGeometry(2.4, .1, .12), steel, -2.72, -.6, 1.5));
  E.add(mesh(new T.BoxGeometry(.12, 1.9, .08), steel, -2.3, -1.45, .05));
  { const a = V(-2.3, -2.25, .1), b = V(-2.3, -.66, 1.6), d = b.clone().sub(a), m = mesh(new T.BoxGeometry(.1, d.length(), .06), steel); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize()); E.add(m); }
  E.add(mesh(new T.BoxGeometry(.12, .1, 1.7), steel, -2.3, -.6, .9));

  function valve(c, s, mat) {
    const g = new T.Group(); g.position.copy(c); g.scale.setScalar(s);
    g.add(mesh(new RBox(.38, .32, .32, 3, .035), mat));
    g.add(mesh(cylX(.09, .3), mat, -.3, 0, 0));                                   // stub into the unit
    g.add(mesh(cylX(.165, .2, 6), brassD, .29, 0, 0));                            // outlet nut
    g.add(mesh(cylZ(.115, .1), mat, 0, 0, .2));                                   // stem boss
    g.add(mesh(cylZ(.085, .26), brassD, 0, 0, .36));                              // threaded stem
    for (let i = 0; i < 6; i++) { const t = mesh(new T.TorusGeometry(.088, .011, 6, 28), brass, 0, 0, .27 + i * .036); g.add(t); }
    g.add(mesh(cylZ(.045, .012, 6), graphite, 0, 0, .492));                       // hex socket
    const cap = new T.Group(); cap.position.set(0, 0, .25);
    cap.add(mesh(cylZ(.15, .26, 6), mat, 0, 0, .13)); cap.add(mesh(cylZ(.125, .03, 32, .1), mat, 0, 0, .275));
    cap.add(mesh(cylZ(.155, .03, 32), brassD, 0, 0, .015)); g.add(cap);
    g.add(mesh(cylY(.05, .2), brassD, -.1, -.24, 0));                             // service port
    for (let i = 0; i < 4; i++) g.add(mesh(new T.TorusGeometry(.052, .008, 6, 20).rotateX(Math.PI / 2), brass, -.1, -.24 - i * .028, 0));
    const pcap = new T.Group(); pcap.position.set(-.1, -.29, 0);
    pcap.add(mesh(cylY(.078, .13, 12), brassD)); g.add(pcap);
    E.add(g); return { g, cap, pcap };
  }
  const VS = valve(V(-1.3, 0, .7), 1, brass), VL = valve(V(-1.05, .78, 1.0), .72, brass);

  // the two copper lines: out of the valves, down the wall, into the wall opening
  const sPts = [V(-.91, 0, .7), V(XS, 0, .7), V(XS, -.9, ZP), V(XS, YH, ZP), V(XS, YH - .0001, -1.3)];
  sPts[2] = V(XS, -1.05, ZP); sPts.splice(2, 0, V(XS, -.42, .7));
  const lPts = [V(-.76, .78, 1.0), V(XL, .78, 1.0), V(XL, .35, 1.0), V(XL, -.35, ZP), V(XL, YH, ZP), V(XL, YH - .0001, -1.3)];
  const sPath = roundedPath(sPts, .3), lPath = roundedPath(lPts, .3);
  const sTube = tube(sPath, RS, copper, 360, 24), lTube = tube(lPath, RL, copper, 360, 16); E.add(sTube, lTube);
  // frost shell on the suction line (the big one is the line that ices)
  const fPath = roundedPath([V(-1.12, 0, .7), V(XS, 0, .7), V(XS, -.42, .7), V(XS, -1.05, ZP), V(XS, -9.4, ZP)], .3);
  const frost = mesh(new T.TubeGeometry(fPath, 220, RS * 1.13, 24, false), frostMat); frost.castShadow = false; E.add(frost);
  { const f = mesh(new RBox(.43, .37, .37, 3, .06), new T.MeshStandardMaterial({ color: 0xf2f8fc, roughness: 1, transparent: true, opacity: .82, bumpMap: frostBump, bumpScale: 2 }), -1.3, 0, .7); f.castShadow = false; E.add(f); E.userData.valveFrost = f; }

  // strut clamps holding the line set off the wall
  function strut(y, grp = E, z = ZP) {
    grp.add(mesh(new T.BoxGeometry(1.25, .15, .07), steel, 0, y, z - ZP + .04));
    for (const [x, r] of [[XS, RS], [XL, RL]]) {
      const s = mesh(new T.TorusGeometry(r + .022, .022, 8, 28, Math.PI), steel, x, y, z); s.rotation.x = Math.PI / 2; grp.add(s);
      grp.add(mesh(new T.BoxGeometry(.05, .11, z - (z - ZP) - .04), steel, x - r - .03, y, (z + (z - ZP) + .04) / 2), mesh(new T.BoxGeometry(.05, .11, z - (z - ZP) - .04), steel, x + r + .03, y, (z + (z - ZP) + .04) / 2));
    }
  }
  strut(-2.7); strut(-9.9);

  // manifold gauge set, hung on a wall hook
  const MX = -2.55, MY = -6.45, MZ = .55, M = new T.Group(); M.position.set(MX, MY, MZ); E.add(M);
  M.add(mesh(new RBox(2.0, .42, .36, 4, .05), alu));
  M.add(mesh(cylZ(.12, .05), chrome, 0, 0, .185), mesh(cylZ(.09, .052), graphite, 0, 0, .19));
  const needles = [];
  for (const [sx, mat, max, step, band] of [[-1, rubberB, 350, 50, '#1f4fa8'], [1, rubberR, 800, 100, '#b8242b']]) {
    const gx = sx * .6, gy = .88;
    M.add(mesh(cylY(.08, .16), brass, gx, .28, 0));
    M.add(mesh(cylZ(.57, .3, 64), mat, gx, gy, 0));
    M.add(mesh(new T.TorusGeometry(.5, .04, 14, 72), chrome, gx, gy, .165));
    const face = mesh(new T.CircleGeometry(.49, 64), new T.MeshStandardMaterial({ map: gaugeFace(max, step, band), roughness: .7, metalness: 0 }), gx, gy, .156, false); M.add(face);
    const nd = new T.Group(); nd.position.set(gx, gy, .172);
    nd.add(mesh(new T.BoxGeometry(.022, .5, .008), graphite, 0, .17, 0, false), mesh(cylZ(.045, .02), graphite, 0, 0, 0, false));
    M.add(nd); needles.push(nd);
    M.add(mesh(new T.CircleGeometry(.49, 64), glass, gx, gy, .2, false));
    const knob = mesh(cylX(.2, .24, 12), mat, sx * 1.14, 0, 0); knob.material = mat; M.add(knob);
    M.add(mesh(cylX(.07, .1), brass, sx * 1.02, 0, 0));
  }
  for (const x of [-.62, 0, .62]) M.add(mesh(cylY(.07, .18), brass, x, -.29, 0));
  { const hook = smooth([V(0, .2, -.1), V(0, 1.2, -.2), V(0, 1.62, -.3), V(.14, 1.8, -.38), V(.3, 1.66, -.42), V(.3, 1.5, -.42)]); M.add(mesh(new T.TubeGeometry(hook, 40, .035, 10), steel)); M.add(mesh(cylZ(.06, .5), steel, .22, 1.62, -.4)); }
  // hoses: blue to the suction port, red to the liquid port; yellow parked on the manifold
  const hose = (pts, mat) => { const c = smooth(pts); const m = mesh(new T.TubeGeometry(c, 160, .06, 12), mat); E.add(m); const nut = mesh(cylY(.085, .2, 10), brassD); E.add(nut); const nut0 = mesh(cylY(.085, .2, 10), brassD, pts[0].x, pts[0].y + .06, pts[0].z); E.add(nut0); return { c, m, nut, nut0, seg: 160, rad: 12 }; };
  const HB = hose([V(-1.4, -.5, .7), V(-1.4, -1.6, .78), V(-1.12, -3.6, .86), V(-1.0, -6.0, .9), V(-1.05, -7.6, .9), V(-1.6, -8.25, .8), V(-2.6, -8.3, .68), V(-3.1, -7.75, .58), V(MX - .62, -7.0, MZ), V(MX - .62, MY - .42, MZ)], rubberB);
  const HR = hose([V(-1.122, .58, 1.0), V(-1.1, -.2, 1.12), V(-.8, -1.6, 1.12), V(-.7, -3.6, 1.0), V(-.68, -6.0, .9), V(-.75, -7.3, .86), V(-1.25, -7.85, .76), V(-1.8, -7.6, .62), V(MX + .62, -7.1, MZ), V(MX + .62, MY - .42, MZ)], rubberR);
  { const c = smooth([V(MX, MY - .4, MZ), V(MX - .05, -7.5, MZ + .1), V(MX - .8, -8.05, MZ + .1), V(MX - 1.45, -7.4, MZ), V(MX - 1.35, MY - .1, MZ - .25)]); E.add(mesh(new T.TubeGeometry(c, 80, .06, 12), rubberY)); E.add(mesh(cylY(.085, .2, 10), brassD, MX, MY - .47, MZ)); }
  E.add(mesh(cylY(.085, .2, 10), brassD, MX - .62, MY - .47, MZ), mesh(cylY(.085, .2, 10), brassD, MX + .62, MY - .47, MZ));

  // the wall opening the lines go through
  const HC = V(.1, -12.85, 0), HR0 = .86;
  E.add(mesh(new T.RingGeometry(HR0, HR0 + .2, 96), steel, HC.x, HC.y, .012));
  { const m = mesh(new T.TorusGeometry(HR0 + .2, .018, 8, 96), chrome, HC.x, HC.y, .016); E.add(m); const t = mesh(new T.TorusGeometry(HR0, .02, 8, 96), chrome, HC.x, HC.y, .02); E.add(t); }
  { const s = mesh(new T.CylinderGeometry(HR0, HR0, .7, 96, 1, true).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ color: 0x8d9197, roughness: .5, metalness: .9, side: T.BackSide }), HC.x, HC.y, -.35, false); E.add(s); }
  for (let i = 0; i < 4; i++) { const a = 45 * D + i * 90 * D; E.add(mesh(cylZ(.035, .03, 12), graphite, HC.x + Math.cos(a) * (HR0 + .1), HC.y + Math.sin(a) * (HR0 + .1), .03)); }
  // invisible wall that only catches shadows (the page's paper is the wall)
  { const sh = new T.Shape(); sh.moveTo(-16, -24); sh.lineTo(16, -24); sh.lineTo(16, 10); sh.lineTo(-16, 10); sh.closePath();
    const h = new T.Path(); h.absarc(HC.x, HC.y, HR0, 0, Math.PI * 2, true); sh.holes.push(h);
    const wall = new T.Mesh(new T.ShapeGeometry(sh, 64), new T.ShadowMaterial({ opacity: .11 })); wall.receiveShadow = true; E.add(wall); }

  /* =====================================================================
     INTERIOR: the lines continue, a brazed coupling, the thermostat
     ===================================================================== */
  const I = new T.Group(); scene.add(I); I.visible = false;
  const JY = -3;
  I.add(mesh(cylY(RS, 11 - .07, 24), copper, XS, JY + .07 + (11 - .07) / 2, 0), mesh(cylY(RS, 17 - .07, 24), copper, XS, JY - .07 - (17 - .07) / 2, 0));
  I.add(mesh(cylY(RL, 28, 16), copper, XL, -6, 0));
  I.add(mesh(cylY(.2, 9.2, 24), foam, XS, JY + 1.75 + 4.6, 0), mesh(cylY(.2, 15, 24), foam, XS, JY - 1.75 - 7.5, 0));
  for (const y of [JY + 1.75, JY - 1.75]) I.add(mesh(cylY(.205, .08, 24), graphite, XS, y, 0));
  // coupling that slides over the cut, with braze fillets
  const coupling = new T.Group(); I.add(coupling); coupling.position.set(XS, JY, 0);
  const coupMat = new T.MeshStandardMaterial({ color: 0xcf8552, roughness: .27, metalness: 1, emissive: 0xff5a1e, emissiveIntensity: 0 });
  coupling.add(mesh(cylY(RS + .026, .5, 32), coupMat), mesh(cylY(RS + .03, .03, 32), coupMat, 0, .235, 0), mesh(cylY(RS + .03, .03, 32), coupMat, 0, -.235, 0));
  const fillets = [.262, -.262].map((y) => { const f = mesh(new T.TorusGeometry(RS + .012, .02, 10, 40).rotateX(Math.PI / 2), silver, XS, JY + y, 0); I.add(f); return f; });
  // heat sleeves: the copper either side of the joint glows, then keeps a dark heat tint
  const heatMap = canvasTex(8, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#000'); g.addColorStop(.55, '#555'); g.addColorStop(1, '#fff'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  const tintMap = canvasTex(8, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(207,133,82,0)'); g.addColorStop(.35, 'rgba(196,120,78,.5)'); g.addColorStop(.62, 'rgba(150,84,92,.8)'); g.addColorStop(.82, 'rgba(84,62,96,.9)'); g.addColorStop(1, 'rgba(58,44,48,.95)'); x.clearRect(0, 0, w, h); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  const sleeves = [1, -1].map((dir) => {
    const mat = new T.MeshStandardMaterial({ map: tintMap, transparent: true, opacity: 0, roughness: .4, metalness: .85, emissive: 0xff5a1e, emissiveMap: heatMap, emissiveIntensity: 0, depthWrite: false });
    const m = mesh(cylY(RS + .004, 1.1, 24), mat, XS, JY + dir * (.25 + .55), 0, false); if (dir < 0) m.rotation.z = Math.PI; I.add(m); return mat;
  });
  const hot = new T.PointLight(0xff7a33, 0, 5, 2); hot.position.set(XS + .3, JY, .8); I.add(hot);
  { const sy = -6.4; I.add(mesh(new T.BoxGeometry(1.25, .15, .07), steel, 0, sy, -.31));
    for (const [x, r] of [[XS, .2], [XL, RL]]) { const s = mesh(new T.TorusGeometry(r + .022, .022, 8, 28, Math.PI), steel, x, sy, 0); s.rotation.x = Math.PI / 2; I.add(s); } }

  // thermostat: brushed steel ring that turns, glass face that reads the set temperature
  const TH = V(7, -9.4, 0), th = new T.Group(); th.position.copy(TH); I.add(th);
  { const sh = new T.Mesh(new T.PlaneGeometry(3.6, 3.6), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: .5 })); sh.position.set(.12, -.16, -.02); th.add(sh); }
  th.add(mesh(cylZ(.99, .05, 96), paintGrey, 0, 0, .025, false));
  th.add(mesh(cylZ(.86, .26, 96), graphite, 0, 0, .15, false));
  const ringProfile = [[.77, .29], [.8, .335], [.9, .345], [.945, .31], [.95, .06], [.9, .05]].map(([r, z]) => new T.Vector2(r, z));
  const ringMat = new T.MeshStandardMaterial({ color: 0xdfe1e4, roughness: .22, metalness: 1, bumpMap: brushed, bumpScale: .5, side: T.DoubleSide });
  const ring = new T.Group(); ring.add(mesh(new T.LatheGeometry(ringProfile, 128).rotateX(Math.PI / 2), ringMat, 0, 0, 0, false));
  ring.add(mesh(new T.TorusGeometry(.952, .012, 8, 128), chrome, 0, 0, .2, false), mesh(cylZ(.03, .02, 16), graphite, 0, .86, .345, false));
  th.add(ring);
  const faceCv = document.createElement('canvas'); faceCv.width = faceCv.height = 512;
  const faceTex = new T.CanvasTexture(faceCv); faceTex.colorSpace = T.SRGBColorSpace; faceTex.anisotropy = aniso;
  const faceMat = new T.MeshStandardMaterial({ map: faceTex, roughness: .25, metalness: 0, emissive: 0xffffff, emissiveMap: faceTex, emissiveIntensity: .55 });
  th.add(mesh(new T.CircleGeometry(.78, 96), faceMat, 0, 0, .3, false));
  th.add(mesh(new T.CircleGeometry(.78, 96), glass, 0, 0, .308, false));
  let faceKey = '';
  function drawFace(temp, warm) {
    const k = temp + ':' + Math.round(warm * 16); if (k === faceKey) return; faceKey = k;
    const x = faceCv.getContext('2d'), w = 512, c = 256, mix = (a, b) => Math.round(lerp(a, b, warm));
    const g = x.createRadialGradient(c, c * .9, 10, c, c, c);
    g.addColorStop(0, `rgb(${mix(34, 238)},${mix(38, 128)},${mix(48, 44)})`); g.addColorStop(1, `rgb(${mix(10, 196)},${mix(11, 70)},${mix(14, 18)})`);
    x.fillStyle = g; x.fillRect(0, 0, w, w);
    for (let i = 0; i <= 60; i++) {
      const tv = 55 + i * .5, a = (120 + i * 5) * D, on = tv >= 64 && tv <= temp, set = Math.abs(tv - 70) < .01;
      x.strokeStyle = set ? '#fff' : on ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.34)'; x.lineWidth = set ? 7 : 3;
      const r1 = 236, r2 = set ? 196 : 212;
      x.beginPath(); x.moveTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1); x.lineTo(c + Math.cos(a) * r2, c + Math.sin(a) * r2); x.stroke();
    }
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '400 27px "Roboto Mono", ui-monospace, monospace'; x.fillText(temp >= 70 ? 'HEAT SET TO' : 'HEATING TO', c, c - 104);
    x.font = '400 216px "League Gothic", Impact, sans-serif'; x.fillText(String(temp), c - 6, c + 16);
    x.font = '400 60px "League Gothic", Impact, sans-serif'; x.fillText('°', c + 92, c - 40);
    faceTex.needsUpdate = true;
  }
  drawFace(64, 0);

  /* ---------- camera ---------- */
  const camera = new T.PerspectiveCamera(26, 1, .08, 120);
  let W = 2, H = 2;
  const KE = [   // exterior keys: progress, focus, needed width/height, azimuth, elevation (degrees); p* = phone overrides
    { p: 0, f: [-1.2, .45, .6], w: 4.6, h: 4.5, az: 15, el: 6, pw: 3.9 },
    { p: .16, f: [-.95, .05, .6], w: 4.6, h: 4.5, az: 10, el: 5, pw: 3.9 },
    { p: .215, f: [-1.12, .3, .8], w: 2.7, h: 2.5, az: 24, el: 9 },
    { p: .31, f: [-1.12, .26, .8], w: 2.6, h: 2.4, az: 15, el: 8 },
    { p: .40, f: [-1.75, -6.3, .5], w: 4.9, h: 4.4, az: 8, el: 3 },
    { p: .52, f: [-1.75, -6.42, .5], w: 4.9, h: 4.4, az: 3, el: 3 },
    { p: .59, f: [.1, -12.55, .2], w: 3.3, h: 3.2, az: 9, el: 2, pw: 3.0 },
    { p: .68, f: [.1, -12.62, .2], w: 3.1, h: 3.0, az: 0, el: 0, pw: 2.9 },
  ];
  const KI = [   // interior keys
    { p: .745, f: [6.2, -1.6, 0], w: 1.2, h: 1.2, az: 0, el: 0 },
    { p: .80, f: [.05, -2.9, 0], w: 3.2, h: 3.3, az: -14, el: 4, pw: 2.6 },
    { p: .90, f: [.05, -3.12, 0], w: 3.0, h: 3.1, az: -6, el: 4, pw: 2.5 },
    { p: .945, f: [7, -9.4, .1], w: 3.4, h: 3.0, az: -12, el: 2, pw: 2.6, ph: 2.6 },
    { p: 1, f: [7, -9.4, .1], w: 3.2, h: 2.8, az: 0, el: 1, pw: 2.5, ph: 2.5 },
  ];
  const pose = { f: V(0, 0, 0), w: 4, h: 4, az: 0, el: 0 };
  function sample(K, p, phone) {
    let i = 0; while (i < K.length - 2 && p > K[i + 1].p) i++;
    const a = K[i], b = K[i + 1], t = ease(range(p, a.p, b.p));
    const fa = (phone && a.pf) || a.f, fb = (phone && b.pf) || b.f;
    pose.f.set(lerp(fa[0], fb[0], t), lerp(fa[1], fb[1], t), lerp(fa[2], fb[2], t));
    pose.w = lerp((phone && a.pw) || a.w, (phone && b.pw) || b.w, t); pose.h = lerp((phone && a.ph) || a.h, (phone && b.ph) || b.h, t);
    pose.az = lerp(a.az, b.az, t) * D; pose.el = lerp(a.el, b.el, t) * D; return pose;
  }
  const camPos = V(0, 0, 0), camTgt = V(0, 0, 0), v = V(0, 0, 0), v2 = V(0, 0, 0), up = V(0, 1, 0), tan = V(0, 0, 0), q = new T.Quaternion();
  const THROUGH = V(HC.x, HC.y - .22, -.35);
  function placeHose(h, t) {
    h.m.geometry.setDrawRange(0, Math.floor(t * h.seg) * h.rad * 6); h.m.visible = h.nut.visible = h.nut0.visible = t > .004;
    const u = clamp(t, 0, 1); h.c.getPointAt(u, v); h.c.getTangentAt(Math.min(u, .999), tan); h.nut.position.copy(v); h.nut.quaternion.setFromUnitVectors(up, tan.normalize());
  }
  const project = (x, y, z) => { v.set(x, y, z).project(camera); return { x: (v.x * .5 + .5) * W, y: (-v.y * .5 + .5) * H }; };

  return {
    resize(w, h) { W = w; H = h; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); },
    /* L: { zx, zy, zw, zh, phone } = centre and size of the 3D zone as fractions of the stage */
    update(p, L) {
      const inside = p >= .745; E.visible = !inside; I.visible = inside;
      const tf = Math.tan(camera.fov * D / 2), aspect = W / H;
      const P = sample(inside ? KI : KE, p, L.phone);
      const dist = Math.max(P.h / (2 * tf * L.zh), P.w / (2 * tf * aspect * L.zw));
      camTgt.copy(P.f);
      camPos.set(P.f.x + dist * Math.cos(P.el) * Math.sin(P.az), P.f.y + dist * Math.sin(P.el), P.f.z + dist * Math.cos(P.el) * Math.cos(P.az));
      let push = 0;
      if (!inside && p > .68) {                         // through the wall opening
        push = range(p, .68, .745); const t = push * push * (1.6 - .6 * push);
        camPos.lerp(THROUGH, t); v2.set(THROUGH.x, THROUGH.y, -8); camTgt.lerp(v2, t);
      }
      camera.position.copy(camPos); camera.up.set(0, 1, 0); camera.lookAt(camTgt);
      const off = 1 - push;                               // the frame recentres as the camera goes through
      camera.setViewOffset(W, H, (.5 - L.zx) * W * off, (.5 - L.zy) * H * off, W, H);
      camera.updateMatrixWorld();

      // light follows the focus; cool outdoors, warm indoors
      const lt = inside ? 1 : range(p, .3, .7) * .5;
      key.color.copy(COOL).lerp(NEUT, clamp(lt * 2)).lerp(WARM, clamp(lt * 2 - 1));
      key.position.set(camTgt.x - 3.2, camTgt.y + 7.5, camTgt.z + 6.5); key.target.position.copy(camTgt); key.target.updateMatrixWorld();
      rim.position.set(camTgt.x + 5, camTgt.y + 2, camTgt.z + 3); rim.target.position.copy(camTgt); rim.target.updateMatrixWorld();
      key.castShadow = !inside;

      if (!inside) {
        // caps unscrew and float clear, exploded-view style
        const u = range(p, .205, .30), u1 = clamp(u / .7), u2 = easeOut(clamp((u - .55) / .45));
        VS.cap.rotation.z = u1 * Math.PI * 7; VS.cap.position.set(.3 * u2, .34 * u2, .25 + .5 * u1 + .25 * u2);
        VL.cap.rotation.z = u1 * Math.PI * 7; VL.cap.position.set(.3 * u2, .3 * u2, .25 + .4 * u1);
        const w1 = range(p, .225, .30), wa = clamp(w1 / .6), wb = easeOut(clamp((w1 - .5) / .5));
        for (const o of [VS, VL]) { o.pcap.rotation.y = wa * Math.PI * 6; o.pcap.position.set(-.1 - .1 * wb, -.29 - .3 * wa - .12 * wb, .62 * wb); }
        // hoses run from the ports down to the manifold
        placeHose(HB, ease(range(p, .30, .392))); placeHose(HR, ease(range(p, .305, .40)));
        // needles: sweep, overshoot a little, settle
        const n = range(p, .405, .50), sw = (frac) => { const s = 1 - Math.exp(-6.5 * n) * Math.cos(11 * n); return (-135 + 270 * frac * clamp(s, 0, 1.2)) * D; };
        needles[0].rotation.z = -sw(118 / 350); needles[1].rotation.z = -sw(365 / 800);
      } else {
        // coupling slides over the cut, is brazed, cools
        const sl = ease(range(p, .795, .83)); coupling.position.y = JY + .95 * (1 - sl);
        const hu = range(p, .83, .862), cd = range(p, .868, .915), glow = hu * hu * (1 - cd) * (1 - cd);
        coupMat.emissiveIntensity = glow * 1.15; coupMat.emissive.setRGB(1, .12 + .2 * glow, .02 + .05 * glow);
        coupMat.color.setRGB(lerp(.62, .45, hu * (1 - .35 * cd)), lerp(.235, .15, hu * (1 - .3 * cd)), lerp(.085, .1, hu));
        sleeves.forEach((m) => { m.opacity = clamp(hu * 1.4); m.emissiveIntensity = glow * 1.0; m.emissive.copy(coupMat.emissive); });
        hot.intensity = glow * 9;
        const fs = clamp(range(p, .84, .858)); fillets.forEach((f) => { f.visible = fs > .01; f.scale.set(1, fs, 1); });
        // thermostat: the ring turns, the face counts up to the set temperature and warms
        const d = ease(range(p, .945, .972)), tf2 = 64 + 6 * d;
        ring.rotation.z = -(tf2 - 64) * 18 * D - Math.sin(clamp(range(p, .972, .98)) * Math.PI) * 2 * D;
        drawFace(Math.round(tf2), range(p, .955, .976));
      }
      renderer.render(scene, camera);

      // anchors for the page: the wall opening and the thermostat face, in stage pixels
      const out = { inside, push };
      if (!inside) {
        const c = project(HC.x, HC.y, 0), e = project(HC.x + HR0, HC.y, 0), dz = camera.position.z;
        out.hole = { x: c.x, y: c.y, r: dz < .12 ? 1e5 : Math.hypot(e.x - c.x, e.y - c.y) };
      } else {
        const c = project(TH.x, TH.y, .3), e = project(TH.x + .78, TH.y, .3);
        out.thermo = { x: c.x, y: c.y, r: Math.hypot(e.x - c.x, e.y - c.y) };
      }
      return out;
    },
    snap() { return canvas.toDataURL('image/png'); },
  };
}
