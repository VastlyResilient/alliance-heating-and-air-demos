/* Round 4 "Tell us what's wrong" (from round 3 "The System"): every 3D piece on the page, built from primitives in three.js r170.
   One WebGL context renders all pieces; each frame is copied to that piece's own 2D canvas, so a canvas keeps
   its last picture as a still and phones never hold more than one context. Nothing here runs a loop:
   the page calls draw() only when scroll or input changed. */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const seg = (p, a, b) => clamp((p - a) / (b - a));
const D = Math.PI / 180;

export async function createSystem() {
  const T = await import('three');
  const [{ RoundedBoxGeometry: RBox }, { RoomEnvironment }] = await Promise.all([
    import('three/addons/geometries/RoundedBoxGeometry.js'), import('three/addons/environments/RoomEnvironment.js')]);
  const glc = document.createElement('canvas');
  const renderer = new T.WebGLRenderer({ canvas: glc, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.NeutralToneMapping; renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const pmrem = new T.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), .04).texture; pmrem.dispose();

  const canvasTex = (w, h, draw, color = true) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new T.CanvasTexture(c); if (color) t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; return t;
  };
  let sd = 7; const rnd = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };

  /* ---------- textures ---------- */
  const finMap = canvasTex(512, 256, (x, w, h) => {
    x.fillStyle = '#cdd0d4'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 3) { x.fillStyle = i % 6 ? 'rgba(80,86,96,.4)' : 'rgba(255,255,255,.38)'; x.fillRect(i, 0, 1, h); }
    for (let j = 14; j < h; j += 32) { x.fillStyle = 'rgba(176,108,62,.55)'; x.fillRect(0, j, w, 3); }
  });
  finMap.wrapS = finMap.wrapT = T.RepeatWrapping; finMap.repeat.set(2.2, 2.6);
  const finMapV = finMap.clone(); finMapV.repeat.set(2.4, 2.2); finMapV.needsUpdate = true;
  const brushed = canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = '#808080'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) { const y = rnd() * h, l = 40 + rnd() * 240, v = 96 + rnd() * 70 | 0; x.fillStyle = `rgba(${v},${v},${v},.35)`; x.fillRect(rnd() * w - 40, y, l, 1); }
  }, false);
  brushed.wrapS = brushed.wrapT = T.RepeatWrapping;
  const pinBump = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#6a6a6a'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) { const v = 80 + rnd() * 70 | 0; x.fillStyle = `rgba(${v},${v},${v},.5)`; x.fillRect(rnd() * w, rnd() * h, 2, 2); }
    for (let j = 16; j < h; j += 32) for (let i = 16; i < w; i += 32) { const g = x.createRadialGradient(i, j, 0, i, j, 9); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(i - 10, j - 10, 20, 20); }
  }, false);
  pinBump.wrapS = pinBump.wrapT = T.RepeatWrapping; pinBump.repeat.set(3, 3);
  const pleatMap = canvasTex(256, 64, (x, w, h) => {
    for (let i = 0; i < w; i += 8) { const g = x.createLinearGradient(i, 0, i + 8, 0); g.addColorStop(0, '#fbfaf7'); g.addColorStop(.5, '#d6d1c8'); g.addColorStop(1, '#f4f1ec'); x.fillStyle = g; x.fillRect(i, 0, 8, h); }
  });
  pleatMap.wrapS = pleatMap.wrapT = T.RepeatWrapping; pleatMap.repeat.set(14, 1);
  const pleatOld = canvasTex(256, 64, (x, w, h) => {
    for (let i = 0; i < w; i += 8) { const g = x.createLinearGradient(i, 0, i + 8, 0); g.addColorStop(0, '#b3aa9c'); g.addColorStop(.5, '#7d7468'); g.addColorStop(1, '#a89f91'); x.fillStyle = g; x.fillRect(i, 0, 8, h); }
    for (let i = 0; i < 500; i++) { x.fillStyle = 'rgba(70,62,52,.35)'; x.fillRect(rnd() * w, rnd() * h, 3, 2); }
  });
  pleatOld.wrapS = pleatOld.wrapT = T.RepeatWrapping; pleatOld.repeat.set(14, 1);
  const bladeMap = canvasTex(256, 32, (x, w, h) => {
    for (let i = 0; i < w; i += 8) { const g = x.createLinearGradient(i, 0, i + 8, 0); g.addColorStop(0, '#5b5f68'); g.addColorStop(.55, '#22252b'); g.addColorStop(1, '#474b54'); x.fillStyle = g; x.fillRect(i, 0, 8, h); }
  });
  bladeMap.wrapS = bladeMap.wrapT = T.RepeatWrapping; bladeMap.repeat.set(6, 1);
  const slotMap = canvasTex(256, 64, (x, w, h) => {
    x.fillStyle = '#b9bcc0'; x.fillRect(0, 0, w, h);
    for (let i = 6; i < w; i += 12) { x.fillStyle = '#2a2c30'; x.fillRect(i, 14, 5, 12); x.fillRect(i + 6, 38, 5, 12); }
  });
  slotMap.wrapS = slotMap.wrapT = T.RepeatWrapping; slotMap.repeat.set(3, 1);
  const PW = 256, PH = 512, FX = 16, FY = 18, PITCH = 13, GAP = 5;
  const louverMap = canvasTex(PW, PH, (x, w, h) => {
    x.fillStyle = '#f1eee8'; x.fillRect(0, 0, w, h);
    for (let y = FY; y < h - FY; y += PITCH) {
      const gr = x.createLinearGradient(0, y, 0, y + PITCH - GAP); gr.addColorStop(0, '#fbf9f5'); gr.addColorStop(1, '#cfc9bf');
      x.fillStyle = gr; x.fillRect(FX, y, w - 2 * FX, PITCH - GAP);
      x.fillStyle = '#56524c'; x.fillRect(FX, y + PITCH - GAP, w - 2 * FX, GAP);
      x.fillStyle = '#8f897f'; x.fillRect(FX, y + PITCH - GAP, w - 2 * FX, 1);
    }
  });
  const louverBump = canvasTex(PW, PH, (x, w, h) => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    for (let y = FY; y < h - FY; y += PITCH) { const gr = x.createLinearGradient(0, y, 0, y + PITCH); gr.addColorStop(0, '#d8d8d8'); gr.addColorStop(.62, '#8a8a8a'); gr.addColorStop(.7, '#151515'); gr.addColorStop(1, '#151515'); x.fillStyle = gr; x.fillRect(FX, y, w - 2 * FX, PITCH); }
  }, false);
  const shadowTex = canvasTex(256, 256, (x, w, h) => {
    const gr = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(40,28,14,.62)'); gr.addColorStop(.45, 'rgba(40,28,14,.4)'); gr.addColorStop(1, 'rgba(40,28,14,0)');
    x.fillStyle = gr; x.fillRect(0, 0, w, h);
  });
  const gaugeMap = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#f6f3ee'; x.beginPath(); x.arc(128, 128, 128, 0, 7); x.fill();
    x.strokeStyle = '#1d2433'; x.lineCap = 'butt';
    for (let i = 0; i <= 30; i++) { const a = (135 + i * 9) * D, r0 = i % 5 ? 98 : 88; x.lineWidth = i % 5 ? 2 : 4; x.beginPath(); x.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0); x.lineTo(128 + Math.cos(a) * 110, 128 + Math.sin(a) * 110); x.stroke(); }
    x.strokeStyle = '#b3261e'; x.lineWidth = 5; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + Math.cos(-70 * D) * 92, 128 + Math.sin(-70 * D) * 92); x.stroke();
    x.fillStyle = '#1d2433'; x.beginPath(); x.arc(128, 128, 10, 0, 7); x.fill();
  });

  /* ---------- materials: warm white and warm grey painted metal, real copper and brass, navy accents ---------- */
  const std = (o) => new T.MeshStandardMaterial(o), phy = (o) => new T.MeshPhysicalMaterial(o);
  const M = {
    paint: phy({ color: 0xefebe4, roughness: .48, metalness: 0, clearcoat: .32, clearcoatRoughness: .42 }),
    paintGrey: phy({ color: 0xd3cdc3, roughness: .55, metalness: 0, clearcoat: .2, clearcoatRoughness: .5 }),
    louver: std({ map: louverMap, bumpMap: louverBump, bumpScale: 1.2, side: T.DoubleSide, roughness: .55, metalness: 0 }),
    graphite: std({ color: 0x2c2f36, roughness: .5, metalness: .45 }),
    wire: std({ color: 0x23262c, roughness: .38, metalness: .7 }),
    baseMat: std({ color: 0x4d4f55, roughness: .8, metalness: .05 }),
    castIron: std({ color: 0x3a3b3f, roughness: .78, metalness: .35, bumpMap: pinBump, bumpScale: 2.2 }),
    navy: phy({ color: 0x1D2F6B, roughness: .36, metalness: .2, clearcoat: .7, clearcoatRoughness: .25 }),
    copper: std({ color: 0xc87f4f, roughness: .28, metalness: 1 }),
    brass: std({ color: 0xc9a25a, roughness: .33, metalness: 1 }),
    steel: std({ color: 0xc4c6c9, roughness: .34, metalness: 1, roughnessMap: brushed, bumpMap: brushed, bumpScale: .25 }),
    galv: std({ color: 0xb4b8bb, roughness: .5, metalness: .85, roughnessMap: brushed }),
    alu: std({ map: finMap, roughness: .42, metalness: .55 }),
    aluV: std({ map: finMapV, roughness: .42, metalness: .55 }),
    rubber: std({ color: 0x1b1c1f, roughness: .92, metalness: 0 }),
    pvc: phy({ color: 0xf4f2ee, roughness: .35, metalness: 0, clearcoat: .4 }),
    pleat: std({ map: pleatMap, bumpMap: pleatMap, bumpScale: 1.5, roughness: .95, metalness: 0 }),
    pleatOld: std({ map: pleatOld, bumpMap: pleatOld, bumpScale: 1.5, roughness: 1, metalness: 0, transparent: true }),
    card: std({ color: 0xcdbfa6, roughness: .9, metalness: 0 }),
    cardOld: std({ color: 0x9a8d78, roughness: .95, metalness: 0, transparent: true }),
    blades: std({ map: bladeMap, bumpMap: bladeMap, bumpScale: 1, roughness: .45, metalness: .6 }),
    slots: std({ map: slotMap, roughness: .4, metalness: .9 }),
    gauge: std({ map: gaugeMap, roughness: .5, metalness: 0 }),
    white: std({ color: 0xf5f2ec, roughness: .6, metalness: 0 }),
  };

  const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const rod = (a, b, r, mat, sg = 14) => { const d = new T.Vector3().subVectors(b, a), m = mesh(new T.CylinderGeometry(r, r, d.length(), sg), mat);
    m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m; };
  const tube = (pts, r, mat, n = 56, tension = .5) => mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'catmullrom', tension), n, r, 12), mat);
  const cyl = (r, h, mat, axis = 'y', x = 0, y = 0, z = 0, sg = 40, r2 = r) => { const g = new T.CylinderGeometry(r2, r, h, sg); if (axis === 'x') g.rotateZ(-Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2); return mesh(g, mat, x, y, z); };
  const box = (w, h, d, mat, x = 0, y = 0, z = 0, r = 0) => mesh(r ? new RBox(w, h, d, 4, r) : new T.BoxGeometry(w, h, d), mat, x, y, z);
  const ring = (R, r, mat, axis = 'y', x = 0, y = 0, z = 0) => { const g = new T.TorusGeometry(R, r, 10, 64); if (axis === 'y') g.rotateX(Math.PI / 2); if (axis === 'x') g.rotateY(Math.PI / 2); return mesh(g, mat, x, y, z); };
  // a finned coil slab (thin along x) with copper return bends up one edge
  const coilSlab = (w, h, d, bendsZ = 1) => {
    const g = new T.Group();
    g.add(box(w, h, d, M.alu));
    g.add(box(w + .012, .014, d + .012, M.galv, 0, h / 2, 0), box(w + .012, .014, d + .012, M.galv, 0, -h / 2, 0));
    const n = Math.floor(h / .05);
    for (let i = 0; i < n; i++) for (const sx of [-1, 1]) {
      const b = mesh(new T.TorusGeometry(.016, .0048, 8, 16, Math.PI), M.copper, sx * w * .22, -h / 2 + .04 + i * .05, bendsZ * (d / 2 + .003));
      b.rotation.set(Math.PI / 2, 0, bendsZ > 0 ? Math.PI / 2 : -Math.PI / 2); b.rotation.set(0, bendsZ > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI / 2); g.add(b);
    }
    return g;
  };

  const newScene = ({ ext = 2, key = [-1.0, 6.4, 2.0], floor = true, shadow = .075, blob = 1.7 } = {}) => {
    const scene = new T.Scene(); scene.environment = env; scene.environmentIntensity = .7;
    scene.add(new T.HemisphereLight(0xffffff, 0xd9cfc0, .55));
    const k = new T.DirectionalLight(0xfff0e0, 2.2); k.position.set(...key); k.castShadow = true;
    Object.assign(k.shadow.camera, { left: -ext, right: ext, top: ext * 1.6, bottom: -ext, near: .5, far: 18 });
    k.shadow.mapSize.set(1536, 1536); k.shadow.bias = -.0003; k.shadow.normalBias = .015; k.shadow.radius = 5;
    const rim = new T.DirectionalLight(0xe3e8ff, .85); rim.position.set(3.2, 2.6, -3.4);
    const fill = new T.DirectionalLight(0xfff6ea, .4); fill.position.set(3, 1.2, 3);
    scene.add(k, rim, fill);
    if (floor) {
      const contact = new T.Mesh(new T.PlaneGeometry(blob, blob), new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: .5 }));
      contact.rotation.x = -Math.PI / 2; contact.position.y = .002; scene.add(contact);
      const ground = new T.Mesh(new T.PlaneGeometry(14, 14), new T.ShadowMaterial({ opacity: shadow }));
      ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
      scene.userData.contact = contact;
    }
    return scene;
  };
  const tmp = new T.Vector3(), tgt = new T.Vector3();
  const orbit = (cam, st, c, dist, az, el) => {
    cam.aspect = st.W / st.H; cam.updateProjectionMatrix();
    cam.position.set(c.x + dist * Math.cos(el) * Math.sin(az), c.y + dist * Math.sin(el), c.z + dist * Math.cos(el) * Math.cos(az)); cam.lookAt(c); cam.updateMatrixWorld();
  };
  const fit = (cam, st, halfH, halfW, fill = .86) => { const tf = Math.tan(cam.fov * D / 2); return Math.max(halfH / (tf * fill), halfW / (tf * (st.W / st.H) * fill)); };
  const project = (cam, st, grp, a) => { tmp.set(a[0], a[1], a[2]); grp.localToWorld(tmp); const w = tmp.clone(); tmp.project(cam); return { x: (tmp.x * .5 + .5) * st.W, y: (-tmp.y * .5 + .5) * st.H, w }; };
  // shared timeline for the pieces that come apart: 0-.1 whole, .1-.3 apart, then one hold per part
  const focusW = (st) => st.k < 0 ? 0 : Math.pow(Math.sin(Math.PI * clamp(st.f)), .7);
  const stag = (E, i, n, len = .55) => ease(clamp((E - i * (1 - len) / Math.max(1, n - 1)) / len));

  /* =============================== 1. Thermostat (round 4: the page's control, finished like a product photograph) =============================== */
  function thermostat() {
    const scene = newScene({ ext: 1.1, key: [-2.0, 3.2, 4.6], floor: false });
    scene.environmentIntensity = 1.05;
    const wall = new T.Mesh(new T.PlaneGeometry(9, 9), new T.ShadowMaterial({ opacity: .2 })); wall.receiveShadow = true; scene.add(wall);
    const g = new T.Group(); scene.add(g);
    const lathe = (pts, mat, seg = 160) => mesh(new T.LatheGeometry(pts.map(([r, z]) => new T.Vector2(r, z)), seg).rotateX(Math.PI / 2), mat);
    // spun-metal texture: fine concentric rings (rows of the lathe's v coordinate) for roughness and bump
    const spun = canvasTex(64, 1024, (x, w, h) => { x.fillStyle = '#8a8a8a'; x.fillRect(0, 0, w, h); for (let j = 0; j < h; j++) { const v = 110 + rnd() * 60 | 0; x.fillStyle = `rgba(${v},${v},${v},.55)`; x.fillRect(0, j, w, 1); } }, false);
    spun.wrapS = spun.wrapT = T.RepeatWrapping;
    // backplate: warm white ceramic with a soft rounded edge
    const ceramic = phy({ color: 0xf3efe8, roughness: .36, metalness: 0, clearcoat: .55, clearcoatRoughness: .3, sheen: .2, sheenColor: new T.Color(0xffffff) });
    g.add(lathe([[0, 0], [.505, 0], [.52, .006], [.527, .018], [.524, .03], [.512, .038], [0, .038]], ceramic));
    // brushed steel ring: anisotropic, spun grain, knurled grip
    const steelA = phy({ color: 0xdcdde0, metalness: 1, roughness: .24, roughnessMap: spun, bumpMap: spun, bumpScale: .06, anisotropy: .75, clearcoat: .35, clearcoatRoughness: .18 });
    const STOPS = 5, A0 = -60, STEP = 30, dots = [];
    for (let i = 0; i < STOPS; i++) { const a = (A0 + i * STEP) * D; const d = cyl(.012, .006, phy({ color: 0x1D2F6B, roughness: .3, metalness: .2, clearcoat: 1, emissive: 0x000000 }), 'z', Math.sin(a) * .478, Math.cos(a) * .478, .041, 24); g.add(d); dots.push(d); }
    g.add(cyl(.405, .1, M.graphite, 'z', 0, 0, .088, 96));
    const turn = new T.Group(); g.add(turn);
    const knurl = canvasTex(1024, 16, (x, w, h) => { for (let i = 0; i < w; i += 6) { const gr = x.createLinearGradient(i, 0, i + 6, 0); gr.addColorStop(0, '#2a2a2a'); gr.addColorStop(.5, '#f2f2f2'); gr.addColorStop(1, '#2a2a2a'); x.fillStyle = gr; x.fillRect(i, 0, 6, h); } }, false);
    knurl.wrapS = T.RepeatWrapping; knurl.repeat.set(4, 1);
    turn.add(mesh(new T.CylinderGeometry(.445, .445, .074, 192, 1, true).rotateX(Math.PI / 2), phy({ color: 0xd6d7da, roughness: .38, metalness: 1, bumpMap: knurl, bumpScale: 1.4 }), 0, 0, .134));
    // the ring's front: a spun-steel face that rolls over into a polished chamfer at the glass
    turn.add(lathe([[.445, .171], [.447, .174], [.443, .181], [.43, .187], [.41, .19], [.385, .188]], steelA));
    turn.add(lathe([[.385, .188], [.374, .184], [.366, .177], [.362, .17]], phy({ color: 0xf0f1f3, metalness: 1, roughness: .16, clearcoat: 1, clearcoatRoughness: .08 })));
    turn.add(cyl(.445, .004, M.steel, 'z', 0, 0, .097, 128));
    const notch = cyl(.011, .008, phy({ color: 0xD3001F, roughness: .3, metalness: .1, clearcoat: 1, emissive: 0x3a0008 }), 'z', 0, .414, .19, 24); turn.add(notch);
    for (let i = 1; i < 72; i++) { const a = i * 5 * D, t = box(.0026, i % 6 ? .01 : .019, .0016, M.graphite, Math.sin(a) * .4, Math.cos(a) * .4, .1895); t.rotation.z = -a; t.castShadow = false; turn.add(t); }
    // glass over a lit display
    const dc = document.createElement('canvas'); dc.width = dc.height = 1024; const dx = dc.getContext('2d');
    const dtex = new T.CanvasTexture(dc); dtex.colorSpace = T.SRGBColorSpace; dtex.anisotropy = aniso;
    g.add(cyl(.364, .03, phy({ color: 0x07080c, roughness: .2, metalness: .3 }), 'z', 0, 0, .152, 96));
    const glass = new T.Mesh(new T.CircleGeometry(.363, 128), phy({ color: 0x040507, roughness: .04, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, ior: 1.52, specularIntensity: 1, emissive: 0xffffff, emissiveMap: dtex, emissiveIntensity: 1.2 }));
    glass.position.z = .168; g.add(glass);
    // a soft window reflection resting on the glass (it slides as the camera turns)
    const rtex = canvasTex(512, 512, (x, w, h) => {
      x.save(); x.translate(w / 2, h / 2); x.rotate(-.5);
      const gr = x.createLinearGradient(0, -200, 0, -40); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.45, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr; x.beginPath(); x.ellipse(0, -120, 230, 80, 0, 0, Math.PI * 2); x.fill();
      const g2 = x.createRadialGradient(0, 190, 10, 0, 190, 170); g2.addColorStop(0, 'rgba(255,240,225,.16)'); g2.addColorStop(1, 'rgba(255,240,225,0)'); x.fillStyle = g2; x.fillRect(-256, 0, 512, 256);
      x.restore();
      const rim = x.createRadialGradient(w / 2, h / 2, w * .44, w / 2, h / 2, w * .5); rim.addColorStop(0, 'rgba(255,255,255,0)'); rim.addColorStop(1, 'rgba(255,255,255,.22)'); x.fillStyle = rim; x.fillRect(0, 0, w, h);
    });
    const refl = new T.Mesh(new T.CircleGeometry(.362, 96), new T.MeshBasicMaterial({ map: rtex, transparent: true, opacity: .34, blending: T.AdditiveBlending, depthWrite: false }));
    refl.position.z = .1695; g.add(refl);
    const glowM = new T.MeshBasicMaterial({ color: 0xE29A73 }); const glow = new T.Mesh(new T.TorusGeometry(.3605, .0028, 8, 160), glowM); glow.position.z = .1685; g.add(glow);
    const camera = new T.PerspectiveCamera(22, 1, .1, 40);
    let DISP = [], COL = [], season = 'heat';
    const mix = new T.Color(); let lastKey = '';
    const ICON = {
      flame: (c) => { c.beginPath(); c.moveTo(0, -30); c.bezierCurveTo(18, -8, 22, 8, 0, 30); c.bezierCurveTo(-22, 8, -16, -6, -4, -14); c.bezierCurveTo(-4, -4, 2, 0, 0, -30); c.fill(); },
      snow: (c) => { c.lineWidth = 5; c.lineCap = 'round'; for (let k = 0; k < 3; k++) { c.save(); c.rotate(k * Math.PI / 3); c.beginPath(); c.moveTo(0, -30); c.lineTo(0, 30); c.moveTo(-9, -22); c.lineTo(0, -14); c.lineTo(9, -22); c.moveTo(-9, 22); c.lineTo(0, 14); c.lineTo(9, 22); c.stroke(); c.restore(); } },
      drop: (c) => { c.beginPath(); c.moveTo(0, -30); c.bezierCurveTo(14, -10, 22, 4, 22, 12); c.arc(0, 12, 22, 0, Math.PI); c.bezierCurveTo(-22, 4, -14, -10, 0, -30); c.fill(); },
      house: (c) => { c.lineWidth = 5; c.lineJoin = 'round'; c.beginPath(); c.moveTo(-26, 2); c.lineTo(0, -24); c.lineTo(26, 2); c.moveTo(-18, -6); c.lineTo(-18, 26); c.lineTo(18, 26); c.lineTo(18, -6); c.stroke(); },
      gauge: (c) => { c.lineWidth = 5; c.beginPath(); c.arc(0, 6, 26, Math.PI * .85, Math.PI * 2.15); c.stroke(); c.beginPath(); c.moveTo(0, 6); c.lineTo(14, -10); c.stroke(); },
      clock: (c) => { c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 26, 0, 7); c.stroke(); c.beginPath(); c.moveTo(0, -14); c.lineTo(0, 0); c.lineTo(11, 8); c.stroke(); },
    };
    const paintOne = (i, al) => {
      const d = DISP[i]; if (!d || al <= 0) return; const col = '#' + COL[i].getHexString();
      dx.save(); dx.globalAlpha = al; dx.textAlign = 'center'; dx.textBaseline = 'middle';
      // the arc of segments, lit across the illustrative range
      const n = 54, a0 = 135, sweep = 270;
      for (let k = 0; k < n; k++) { const t = k / (n - 1), a = (a0 + t * sweep) * D, lit = t >= d.arc[0] && t <= d.arc[1];
        dx.strokeStyle = lit ? col : 'rgba(240,235,228,.13)'; dx.lineWidth = lit ? 9 : 6; dx.shadowColor = lit ? col : 'transparent'; dx.shadowBlur = lit ? 22 : 0;
        dx.beginPath(); dx.moveTo(512 + Math.cos(a) * 404, 512 + Math.sin(a) * 404); dx.lineTo(512 + Math.cos(a) * (lit ? 440 : 432), 512 + Math.sin(a) * (lit ? 440 : 432)); dx.stroke(); }
      dx.shadowColor = col; dx.shadowBlur = 26; dx.fillStyle = col; dx.strokeStyle = col;
      dx.save(); dx.translate(512, 262); dx.scale(1.25, 1.25); ICON[d.icon] && ICON[d.icon](dx); dx.restore();
      dx.font = "500 36px 'Roboto Mono', monospace"; try { dx.letterSpacing = '5px'; } catch (e) {}
      dx.fillText(d.top, 512, 340);
      dx.shadowColor = 'rgba(255,240,225,.7)'; dx.shadowBlur = 36; dx.fillStyle = '#FBF7F1';
      dx.save(); dx.translate(512, 548); dx.scale(.78, 1); const fs = d.big.length > 4 ? 250 : 330;
      try { dx.letterSpacing = '0px'; } catch (e) {}
      dx.font = `400 ${fs}px 'League Gothic', Impact, sans-serif`; dx.fillText(d.big, 0, 0); dx.restore();
      dx.shadowBlur = 16; dx.shadowColor = col; dx.fillStyle = 'rgba(244,240,234,.86)'; dx.font = "400 30px 'Roboto Mono', monospace"; try { dx.letterSpacing = '3px'; } catch (e) {}
      dx.fillText(d.bot, 512, 742);
      dx.shadowColor = 'rgba(211,0,31,.8)'; dx.shadowBlur = 18; dx.fillStyle = '#FF2A45'; try { dx.letterSpacing = '6px'; } catch (e) {}
      dx.font = "italic 400 40px 'League Gothic', Impact, sans-serif"; dx.fillText('ALLIANCE', 512, 820);
      dx.restore();
    };
    const lcd = (() => { const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d');
      const gr = x.createRadialGradient(512, 470, 60, 512, 512, 520); gr.addColorStop(0, '#0d1118'); gr.addColorStop(1, '#030405'); x.fillStyle = gr; x.fillRect(0, 0, 1024, 1024);
      for (let j = 0; j < 1024; j += 3) { x.fillStyle = 'rgba(255,255,255,.012)'; x.fillRect(0, j, 1024, 1); } return c; })();
    return { scene, camera, redraw() { lastKey = ''; },
      setSet(disp, cols, s) { DISP = disp; COL = cols.map((c) => new T.Color(c)); season = s; lastKey = ''; },
      update(st) {
        if (!DISP.length) return {};
        const s = clamp(st.s, 0, STOPS - 1), i0 = Math.floor(s), fr = s - i0, i1 = Math.min(STOPS - 1, i0 + 1);
        turn.rotation.z = -(A0 + s * STEP) * D;
        mix.copy(COL[i0]).lerp(COL[i1], fr); glowM.color.copy(mix);
        dots.forEach((d, i) => { const on = 1 - clamp(Math.abs(s - i) * 2.5); d.material.color.copy(COL[i]).lerp(new T.Color(0x1D2F6B), 1 - on); d.material.emissive.copy(COL[i]).multiplyScalar(on * .9); d.scale.setScalar(1 + on * .5); });
        const q = Math.round(fr * 12) / 12, key = season + i0 + ':' + q;
        if (key !== lastKey) { lastKey = key; dx.globalAlpha = 1; dx.drawImage(lcd, 0, 0);
          const a0 = clamp(1 - q * 2.2), a1 = clamp((q - .55) * 2.2); paintOne(i0, a0); if (i1 !== i0) paintOne(i1, a1); dtex.needsUpdate = true; }
        const az = lerp(15, -15, clamp(st.p)) * D, el = 6 * D;
        refl.rotation.z = az * 1.6; rtex.offset.set(az * .25, 0);
        tgt.set(0, 0, .09); orbit(camera, st, tgt, fit(camera, st, .56, .58, st.phone ? .97 : .93), az, el);
        return {};
      } };
  }
  /* =============================== 2. Boiler =============================== */
  function boiler() {
    const scene = newScene({ ext: 2.4 });
    const unit = new T.Group(); scene.add(unit);
    const G = () => { const x = new T.Group(); unit.add(x); return x; };
    const base = G(), burner = G(), hx = G(), pump = G(), tank = G(), flue = G(), jacket = G();
    base.add(box(.62, .05, .68, M.baseMat, 0, .025, 0, .012));
    // burner: tray, four slotted tubes, brass manifold, gas valve
    burner.add(box(.5, .014, .52, M.galv, 0, .068, 0));
    for (const x of [-.18, -.06, .06, .18]) { burner.add(cyl(.021, .44, M.slots, 'z', x, .125, -.02, 24)); burner.add(cyl(.012, .03, M.brass, 'z', x, .125, .215, 16)); }
    burner.add(rod(V(-.23, .125, .24), V(.23, .125, .24), .015, M.brass));
    burner.add(box(.1, .085, .075, M.paintGrey, .2, .135, .32, .012), cyl(.022, .03, M.navy, 'y', .2, .19, .32, 20), cyl(.012, .05, M.brass, 'x', .135, .13, .32, 14));
    burner.add(rod(V(.25, .13, .32), V(.4, .13, .32), .015, M.graphite), cyl(.021, .03, M.graphite, 'x', .4, .13, .32, 16));
    burner.add(rod(V(-.25, .1, .2), V(-.25, .16, .2), .006, M.white));
    // heat exchanger: cast-iron sections, tie rods, gauge, limit control
    for (let i = 0; i < 5; i++) hx.add(box(.5, .5, .1, M.castIron, 0, .47, -.22 + i * .11, .018));
    for (const x of [-.17, .17]) { hx.add(rod(V(x, .68, -.29), V(x, .68, .29), .012, M.steel)); hx.add(cyl(.02, .016, M.steel, 'z', x, .68, .292, 6), cyl(.02, .016, M.steel, 'z', x, .68, -.292, 6)); }
    hx.add(box(.34, .035, .4, M.galv, 0, .735, -.02, .01));
    hx.add(cyl(.046, .022, M.brass, 'z', -.12, .56, .285, 32)); const gf = mesh(new T.CircleGeometry(.04, 32), M.gauge, -.12, .56, .2965); gf.castShadow = false; hx.add(gf);
    hx.add(box(.075, .1, .04, M.navy, .13, .55, .288, .008), cyl(.008, .05, M.brass, 'z', .13, .49, .27, 12));
    hx.add(rod(V(-.15, .72, -.1), V(-.15, .8, -.1), .017, M.copper), tube([[.24, .3, 0], [.3, .3, 0], [.36, .3, 0]], .017, M.copper, 8));
    // circulator pump on the return line
    pump.add(tube([[.36, .3, 0], [.4, .3, 0], [.42, .32, 0], [.42, .4, 0]], .017, M.copper, 24), rod(V(.42, .4, 0), V(.42, .98, 0), .017, M.copper));
    pump.add(cyl(.062, .075, M.graphite, 'z', .42, .64, 0, 40), cyl(.056, .13, M.navy, 'z', .42, .64, .1, 40), cyl(.058, .012, M.steel, 'z', .42, .64, .17, 40));
    pump.add(box(.05, .035, .06, M.graphite, .42, .705, .1, .006));
    for (const y of [.565, .715]) { pump.add(cyl(.043, .014, M.brass, 'y', .42, y, 0, 32)); for (const a of [45, 135, 225, 315]) pump.add(cyl(.006, .022, M.steel, 'y', .42 + Math.cos(a * D) * .033, y, Math.sin(a * D) * .033, 8)); }
    pump.add(box(.05, .045, .05, M.brass, .42, .86, 0, .01), box(.012, .012, .09, M.navy, .42, .9, .03, .004), cyl(.009, .03, M.brass, 'y', .42, .89, 0, 10));
    // expansion tank hanging from the supply line
    tank.add(rod(V(-.15, .8, -.1), V(-.15, 1.02, -.1), .017, M.copper), tube([[-.15, 1.02, -.1], [-.15, 1.05, -.1], [-.18, 1.07, -.1], [-.24, 1.07, -.1]], .017, M.copper, 20), rod(V(-.24, 1.07, -.1), V(-.7, 1.07, -.1), .017, M.copper));
    tank.add(box(.11, .075, .075, M.castIron, -.5, 1.07, -.1, .016), cyl(.016, .05, M.brass, 'y', -.5, 1.13, -.1, 14), cyl(.011, .016, M.graphite, 'y', -.5, 1.16, -.1, 12));
    tank.add(rod(V(-.5, 1.03, -.1), V(-.5, .99, -.1), .014, M.brass));
    tank.add(mesh(new T.CapsuleGeometry(.115, .2, 12, 40), M.paintGrey, -.5, .77, -.1), ring(.116, .004, M.paint, 'y', -.5, .77, -.1), cyl(.012, .02, M.brass, 'y', -.5, .55, -.1, 12));
    // flue: draft hood, pipe, elbow
    flue.add(cyl(.14, .1, M.galv, 'y', 0, .9, -.08, 48, .09), cyl(.088, .42, M.galv, 'y', 0, 1.16, -.08, 48));
    flue.add(ring(.09, .005, M.steel, 'y', 0, 1.0, -.08), ring(.09, .005, M.steel, 'y', 0, 1.36, -.08));
    flue.add(tube([[0, 1.36, -.08], [0, 1.47, -.09], [0, 1.54, -.17], [0, 1.55, -.3], [0, 1.55, -.42]], .088, M.galv, 40, .5), ring(.09, .005, M.steel, 'z', 0, 1.55, -.3));
    // jacket: warm white casing with a navy badge, display and louvre slots
    jacket.add(box(.66, .68, .72, M.paint, 0, .51, 0, .03));
    jacket.add(box(.6, .004, .01, M.graphite, 0, .37, .3605), box(.16, .05, .006, M.navy, -.19, .76, .361, .004), box(.13, .055, .006, phy({ color: 0x0c0e14, roughness: .1, clearcoat: 1 }), .2, .76, .361, .006));
    for (let i = 0; i < 5; i++) jacket.add(box(.3, .008, .006, M.graphite, 0, .23 + i * .022, .3605));
    for (const [x, y] of [[-.3, .2], [.3, .2], [-.3, .82], [.3, .82]]) jacket.add(cyl(.008, .006, M.steel, 'z', x, y, .361, 12));
    const LIFT = [[burner, 0, 0, 0], [hx, 0, .42, 0], [pump, .36, .42, 0], [tank, -.3, .72, 0], [jacket, 0, 1.22, 0], [flue, 0, 1.36, 0]];
    const ORDER = [flue, jacket, tank, pump, hx, burner];
    const AN = [[burner, [.18, .125, .2]], [hx, [.25, .5, .27]], [pump, [.42, .64, .17]], [tank, [-.5, .77, .02]], [flue, [.09, 1.2, -.08]]];
    const camera = new T.PerspectiveCamera(24, 1, .1, 60);
    return { scene, camera, update(st) {
      const E = ease(seg(st.p, .1, .3));
      LIFT.forEach(([g, x, y, z]) => { const e = stag(E, ORDER.indexOf(g), ORDER.length); g.position.set(x * e, y * e, z * e); });
      scene.userData.contact.scale.setScalar(1 + .3 * E); scene.userData.contact.material.opacity = .5 * (1 - .85 * focusW(st));
      unit.updateMatrixWorld();
      const top = lerp(1.62, 3.0, stag(E, 0, 6)), cy = top / 2 - .02, w = focusW(st);
      tgt.set(lerp(-.08, -.06, E), cy, 0);
      let dist = fit(camera, st, top / 2 + .06, lerp(.86, 1.12, E), st.phone ? .94 : .88);
      if (st.k >= 0) { const [g, a] = AN[st.k]; tmp.set(...a); g.localToWorld(tmp); tgt.lerp(tmp, .22 * w); dist *= 1 - .14 * w; }
      orbit(camera, st, tgt, dist, lerp(30, 14, st.p) * D, lerp(10, 15, st.p) * D);
      return { anchors: AN.map(([g, a]) => project(camera, st, g, a)) };
    } };
  }

  /* =============================== 3. Heat pump (version A's approved unit, extended) =============================== */
  function heatpump() {
    const scene = newScene({ ext: 2.2 });
    const unit = new T.Group(); scene.add(unit);
    const G = () => { const x = new T.Group(); unit.add(x); return x; };
    const baseG = G(), C = G(), RV = G(), LS = G(), K = G(), B = G(), F = G(), P = G();
    const S = .9, HALF = S / 2;
    baseG.add(box(S + .05, .065, S + .05, M.baseMat, 0, .0325, 0, .016));
    for (const [z, r] of [[.07, .016], [.17, .011]]) { baseG.add(rod(V(HALF - .06, .15, z), V(HALF + .1, .15, z), r, M.copper)); baseG.add(cyl(r * 1.8, .05, M.brass, 'x', HALF + .12, .15, z, 6)); baseG.add(cyl(r * 1.3, .02, M.brass, 'x', HALF + .155, .15, z, 14)); }
    // compressor, accumulator, discharge lines
    C.add(cyl(.15, .025, M.graphite, 'y', -.1, .078, .02, 32, .14));
    C.add(mesh(new T.CapsuleGeometry(.115, .2, 10, 36), M.navy, -.1, .3, .02), ring(.116, .004, M.graphite, 'y', -.1, .23, .02));
    C.add(box(.075, .07, .05, M.graphite, -.1, .32, .14, .012));
    C.add(mesh(new T.CapsuleGeometry(.045, .14, 8, 24), M.navy, .11, .225, .13));
    C.add(tube([[-.1, .47, .02], [-.08, .56, .02], [.05, .58, .05], [.2, .5, .1], [.31, .36, .13], [HALF - .06, .15, .07]], .011, M.copper));
    C.add(tube([[.11, .34, .13], [.12, .4, .14], [.02, .42, .12], [-.02, .36, .1]], .009, M.copper));
    C.add(tube([[.11, .12, .13], [.2, .12, .16], [HALF - .06, .15, .17]], .008, M.copper));
    for (const a of [30, 150, 270]) C.add(cyl(.018, .03, M.rubber, 'y', -.1 + Math.cos(a * D) * .13, .075, .02 + Math.sin(a * D) * .13, 12));
    // reversing valve: brass body, one port above, three below, navy solenoid
    RV.add(cyl(.024, .15, M.brass, 'x', .05, .66, -.12, 24), cyl(.026, .012, M.brass, 'x', -.028, .66, -.12, 24), cyl(.026, .012, M.brass, 'x', .128, .66, -.12, 24));
    RV.add(tube([[.05, .68, -.12], [.05, .74, -.12], [.03, .78, -.12], [-.04, .78, -.12]], .009, M.copper, 20));
    for (const x of [0, .05, .1]) RV.add(tube([[x, .64, -.12], [x, .58, -.12], [x + (x - .05) * .6, .53, -.12]], .009, M.copper, 12));
    RV.add(box(.05, .045, .04, M.navy, .05, .66, -.075, .008), tube([[.02, .68, -.1], [.0, .71, -.09], [-.02, .68, -.1]], .003, M.copper, 12));
    // line set: insulated suction line and bare liquid line, bent up the wall
    LS.add(tube([[HALF + .17, .15, .07], [HALF + .3, .15, .07], [HALF + .36, .18, .07], [HALF + .38, .26, .07], [HALF + .38, .62, .07]], .03, M.rubber, 40));
    LS.add(tube([[HALF + .14, .15, .07], [HALF + .2, .15, .07]], .016, M.copper, 6), rod(V(HALF + .38, .62, .07), V(HALF + .38, .7, .07), .016, M.copper));
    LS.add(tube([[HALF + .17, .15, .17], [HALF + .28, .15, .17], [HALF + .33, .18, .16], [HALF + .345, .26, .14], [HALF + .345, .7, .14]], .011, M.copper, 40));
    for (const y of [.36, .56]) LS.add(box(.1, .018, .12, M.pvc, HALF + .365, y, .1, .006));
    // coil
    const CI = HALF - .055, CH = .74, CY = .08 + CH / 2;
    const fa = new T.BoxGeometry(2 * CI, CH, .018), fb = new T.BoxGeometry(.018, CH, 2 * CI);
    K.add(mesh(fa, M.alu, 0, CY, CI), mesh(fa, M.alu, 0, CY, -CI), mesh(fb, M.alu, CI, CY, 0), mesh(fb, M.alu, -CI, CY, 0));
    for (let i = 0; i < 13; i++) { const b = mesh(new T.TorusGeometry(.016, .0045, 8, 16, Math.PI), M.copper, -CI - .006, .12 + i * .054, CI + .012); b.rotation.set(0, Math.PI / 4, Math.PI / 2); K.add(b); }
    K.add(rod(V(-CI + .045, .1, CI - .022), V(-CI + .045, .82, CI - .022), .012, M.copper));
    K.add(box(2 * CI + .03, .02, 2 * CI + .03, M.graphite, 0, .08, 0), box(2 * CI + .03, .012, .03, M.galv, 0, .825, CI), box(2 * CI + .03, .012, .03, M.galv, 0, .825, -CI), box(.03, .012, 2 * CI + .03, M.galv, CI, .825, 0), box(.03, .012, 2 * CI + .03, M.galv, -CI, .825, 0));
    // cabinet
    const PY = .065 + .4, PHH = .78;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) B.add(box(.085, .8, .085, M.paint, sx * (HALF - .035), PY, sz * (HALF - .035), .03));
    const pg = new T.PlaneGeometry(S - .07, PHH);
    const sideP = (x, z, ry) => { const m = mesh(pg, M.louver, x, PY, z); m.rotation.y = ry; return m; };
    B.add(sideP(0, HALF - .02, 0), sideP(0, -HALF + .02, Math.PI), sideP(HALF - .02, 0, Math.PI / 2), sideP(-HALF + .02, 0, -Math.PI / 2));
    B.add(box(S + .01, .035, S + .01, M.paint, 0, .085, 0, .012));
    const panel = new T.Group(); B.add(panel);
    panel.add(box(.026, .5, .3, M.paint, HALF - .005, .5, .25, .01));
    const badge = mesh(new T.PlaneGeometry(.1, .06), M.navy, HALF + .009, .63, .3); badge.rotation.y = Math.PI / 2; panel.add(badge);
    for (const [y, z] of [[.28, .13], [.28, .37], [.72, .13], [.72, .37]]) panel.add(cyl(.008, .006, M.graphite, 'x', HALF + .01, y, z, 12));
    // fan
    const FY0 = .8, rotor = new T.Group(); rotor.position.y = FY0; F.add(rotor);
    F.add(cyl(.075, .09, M.graphite, 'y', 0, FY0 + .06, 0, 32, .07));
    for (const a of [0, 120, 240]) F.add(rod(V(Math.cos(a * D) * .07, FY0 + .09, Math.sin(a * D) * .07), V(Math.cos(a * D) * .4, FY0 + .1, Math.sin(a * D) * .4), .006, M.wire, 8));
    rotor.add(cyl(.055, .045, M.graphite, 'y', 0, 0, 0, 32, .05));
    rotor.add(mesh(new T.SphereGeometry(.03, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.navy, 0, -.022, 0));
    const bs = new T.Shape(); bs.moveTo(.045, -.028);
    bs.bezierCurveTo(.13, -.075, .27, -.12, .33, -.06); bs.quadraticCurveTo(.355, .02, .31, .075); bs.bezierCurveTo(.22, .1, .12, .065, .045, .03); bs.closePath();
    const bladeGeo = new T.ExtrudeGeometry(bs, { depth: .004, bevelEnabled: true, bevelThickness: .002, bevelSize: .002, bevelSegments: 2, curveSegments: 24 }); bladeGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 3; i++) { const piv = new T.Group(); piv.rotation.y = i * Math.PI * 2 / 3; const bl = mesh(bladeGeo, M.graphite); bl.rotation.x = .38; piv.add(bl); rotor.add(piv); }
    // top cover and wire guard
    const TY = .865, ts = new T.Shape(), R = .05, A = HALF + .005;
    ts.moveTo(-A + R, -A); ts.lineTo(A - R, -A); ts.absarc(A - R, -A + R, R, -Math.PI / 2, 0); ts.lineTo(A, A - R); ts.absarc(A - R, A - R, R, 0, Math.PI / 2);
    ts.lineTo(-A + R, A); ts.absarc(-A + R, A - R, R, Math.PI / 2, Math.PI); ts.lineTo(-A, -A + R); ts.absarc(-A + R, -A + R, R, Math.PI, Math.PI * 1.5);
    const hole = new T.Path(); hole.absarc(0, 0, .37, 0, Math.PI * 2, true); ts.holes.push(hole);
    const topGeo = new T.ExtrudeGeometry(ts, { depth: .018, bevelEnabled: true, bevelThickness: .008, bevelSize: .008, bevelSegments: 3, curveSegments: 64 }); topGeo.rotateX(-Math.PI / 2);
    P.add(mesh(topGeo, M.paint, 0, TY, 0)); P.add(ring(.372, .012, M.paintGrey, 'y', 0, TY + .026, 0));
    const dome = (r) => TY + .03 + .05 * (1 - (r / .37) ** 2);
    for (let r = .075; r <= .36; r += .028) P.add(mesh(new T.TorusGeometry(r, .0032, 6, 120).rotateX(Math.PI / 2), M.wire, 0, dome(r), 0));
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, pts = []; for (let k = 0; k <= 6; k++) { const r = .06 + (.31 * k) / 6; pts.push([Math.cos(a) * r, dome(r) - .004, Math.sin(a) * r]); } P.add(tube(pts, .0045, M.wire, 24)); }
    P.add(cyl(.075, .016, M.wire, 'y', 0, dome(0) - .004, 0), cyl(.05, .006, M.navy, 'y', 0, dome(0) + .007, 0));
    const LIFT = [[C, 0, .06, 0], [RV, .0, .0, 0], [LS, .34, 0, 0], [K, 0, .86, 0], [B, 0, 1.8, 0], [F, 0, 2.0, 0], [P, 0, 2.26, 0]];
    const ORDER = [P, F, B, K, RV, LS, C];
    const AN = [[P, [.2, TY + .05, .25]], [F, [.24, FY0 - .01, .16]], [K, [CI, .5, .2]], [C, [-.02, .36, .12]], [RV, [.05, .66, -.075]], [LS, [HALF + .38, .5, .09]]];
    const camera = new T.PerspectiveCamera(24, 1, .1, 60);
    return { scene, camera, update(st) {
      const E = ease(seg(st.p, .1, .3));
      LIFT.forEach(([g, x, y, z]) => { const e = stag(E, ORDER.indexOf(g), ORDER.length); g.position.set(x * e, y * e, z * e); });
      // the reversing valve leaves through the open top of the coil, then moves out to the side
      { const e = stag(E, ORDER.indexOf(RV), ORDER.length); const out = ease(seg(e, .4, 1)); RV.scale.setScalar(1 + .7 * out); RV.position.set(-1.02 * out - .05 * .7 * out, 1.5 * ease(seg(e, 0, .55)) - (1.02 + .66 * .7) * out, .34 * out + .12 * .7 * out); }
      panel.position.x = .22 * stag(E, 2, 7); rotor.rotation.y = -st.p * Math.PI * 5;
      scene.userData.contact.scale.setScalar(1 + .25 * E); scene.userData.contact.material.opacity = .5 * (1 - .85 * focusW(st));
      unit.updateMatrixWorld();
      const top = lerp(.98, 3.24, stag(E, 0, 7)), cy = top / 2 - .02, w = focusW(st);
      tgt.set(lerp(.05, .0, E), cy, 0);
      let dist = fit(camera, st, top / 2 + .06, lerp(.86, 1.3, E), st.phone ? .94 : .88);
      if (st.k >= 0) { const [g, a] = AN[st.k]; tmp.set(...a); g.localToWorld(tmp); tgt.lerp(tmp, .22 * w); dist *= 1 - .14 * w; }
      orbit(camera, st, tgt, dist, lerp(40, 22, st.p) * D, lerp(13, 17, st.p) * D);
      return { anchors: AN.map(([g, a]) => project(camera, st, g, a)) };
    } };
  }

  /* =============================== 4. Pool-room dehumidifier =============================== */
  function dehum() {
    const scene = newScene({ ext: 2.6, blob: 2.6 });
    
    const unit = new T.Group(); scene.add(unit);
    const G = () => { const x = new T.Group(); unit.add(x); return x; };
    const base = G(), filt = G(), evap = G(), pan = G(), comp = G(), reheat = G(), blower = G(), shell = G();
    for (const z of [-.26, .26]) base.add(box(1.78, .06, .07, M.baseMat, 0, .03, z, .01));
    for (const x of [-.8, -.3, .3, .8]) base.add(box(.05, .04, .6, M.baseMat, x, .04, 0));
    base.add(box(1.74, .012, .6, M.galv, 0, .066, 0));
    // filter
    filt.add(box(.045, .54, .5, M.pleat, -.78, .37, 0));
    for (const [y, z, h, d] of [[.645, 0, .014, .53], [.095, 0, .014, .53], [.37, .258, .564, .014], [.37, -.258, .564, .014]]) filt.add(box(.055, h, d, M.card, -.78, y, z));
    // cold coil (evaporator) with expansion valve
    const ec = coilSlab(.11, .5, .5); ec.position.set(-.55, .39, 0); evap.add(ec);
    evap.add(rod(V(-.61, .16, .27), V(-.61, .62, .27), .011, M.copper), box(.035, .05, .035, M.brass, -.61, .4, .3, .006), tube([[-.61, .43, .3], [-.59, .5, .31], [-.55, .56, .3]], .003, M.copper, 12));
    // drain pan and trap
    pan.add(box(.3, .012, .58, M.galv, -.55, .078, 0), box(.3, .04, .012, M.galv, -.55, .092, .29), box(.3, .04, .012, M.galv, -.55, .092, -.29), box(.012, .04, .58, M.galv, -.7, .092, 0), box(.012, .04, .58, M.galv, -.4, .092, 0));
    pan.add(tube([[-.55, .086, .29], [-.55, .086, .36], [-.55, .05, .39], [-.55, .03, .43], [-.55, .05, .47], [-.55, .086, .5], [-.55, .086, .58]], .017, M.pvc, 48), cyl(.021, .03, M.pvc, 'z', -.55, .086, .34, 20));
    // compressor bay
    comp.add(box(.36, .014, .5, M.graphite, -.12, .08, 0), mesh(new T.CapsuleGeometry(.115, .22, 10, 36), M.navy, -.15, .32, -.06), ring(.116, .004, M.graphite, 'y', -.15, .26, -.06));
    comp.add(mesh(new T.CapsuleGeometry(.042, .15, 8, 24), M.navy, .0, .23, .15), box(.09, .12, .05, M.graphite, -.2, .3, .2, .01));
    comp.add(tube([[-.15, .5, -.06], [-.14, .6, -.05], [-.05, .63, 0], [.03, .6, .02], [.05, .52, .02]], .011, M.copper), tube([[0, .35, .15], [0, .42, .15], [-.07, .45, .1], [-.12, .44, .02]], .009, M.copper));
    for (const a of [45, 165, 285]) comp.add(cyl(.018, .03, M.rubber, 'y', -.15 + Math.cos(a * D) * .13, .1, -.06 + Math.sin(a * D) * .13, 12));
    // reheat coil
    const rc = coilSlab(.13, .5, .5, -1); rc.position.set(.24, .39, 0); reheat.add(rc);
    reheat.add(rod(V(.17, .16, -.27), V(.17, .62, -.27), .013, M.copper), rod(V(.31, .16, -.27), V(.31, .62, -.27), .013, M.copper));
    // blower: scroll housing, wheel, motor
    blower.add(cyl(.235, .3, M.galv, 'z', .62, .33, 0, 64), box(.2, .22, .3, M.galv, .78, .5, 0));
    blower.add(cyl(.15, .31, M.blades, 'z', .62, .33, 0, 48), cyl(.17, .306, M.graphite, 'z', .62, .33, 0, 48), cyl(.172, .012, M.galv, 'z', .62, .33, .155, 48));
    blower.add(ring(.152, .008, M.galv, 'z', .62, .33, .158), cyl(.07, .14, M.graphite, 'z', .62, .33, -.22, 32), cyl(.012, .1, M.steel, 'z', .62, .33, .18, 12), cyl(.03, .02, M.navy, 'z', .62, .33, .165, 24));
    // shell: top, long sides, supply collar end
    shell.add(box(1.8, .03, .66, M.paint, 0, .715, 0, .012), box(1.8, .62, .02, M.paint, 0, .39, .32, .008), box(1.8, .62, .02, M.paint, 0, .39, -.32, .008));
    shell.add(box(.02, .62, .62, M.paint, .89, .39, 0, .008), box(.012, .2, .28, M.graphite, .897, .5, 0));
    for (const x of [-.45, 0, .45]) shell.add(box(.004, .6, .004, M.graphite, x, .39, .331));
    shell.add(box(.14, .05, .006, M.navy, -.68, .62, .331, .004));
    for (const x of [-.22, .22, .66]) for (const y of [.14, .64]) shell.add(cyl(.008, .006, M.steel, 'z', x - .2, y, .331, 12));
    const LIFT = [[filt, -.46, 0, 0], [evap, -.2, .34, 0], [pan, -.2, 0, 0], [comp, .02, 0, 0], [reheat, .16, 0, 0], [blower, .44, 0, 0], [shell, 0, 1.12, 0]];
    const ORDER = [shell, filt, blower, evap, reheat, pan, comp];
    const AN = [[filt, [-.78, .5, .2]], [evap, [-.55, .5, .25]], [pan, [-.55, .09, .45]], [comp, [-.15, .4, .06]], [reheat, [.24, .5, .25]], [blower, [.62, .33, .17]]];
    const camera = new T.PerspectiveCamera(24, 1, .1, 60);
    return { scene, camera, update(st) {
      const E = ease(seg(st.p, .1, .3));
      LIFT.forEach(([g, x, y, z]) => { const e = stag(E, ORDER.indexOf(g), ORDER.length); g.position.set(x * e, y * e, z * e); });
      scene.userData.contact.scale.set(1 + .22 * E, .55, 1); scene.userData.contact.material.opacity = .5 * (1 - .9 * focusW(st));
      unit.updateMatrixWorld();
      const top = lerp(.76, 1.9, stag(E, 0, 7)), cy = top / 2 - .02, w = focusW(st);
      tgt.set(0, cy, 0);
      let dist = fit(camera, st, top / 2 + .08, lerp(1.08, 1.5, E), st.phone ? .96 : .8);
      if (st.k >= 0) { const [g, a] = AN[st.k]; tmp.set(...a); g.localToWorld(tmp); tgt.lerp(tmp, .22 * w); dist *= 1 - .14 * w; }
      orbit(camera, st, tgt, dist, lerp(-26, -12, st.p) * D, lerp(16, 21, st.p) * D);
      return { anchors: AN.map(([g, a]) => project(camera, st, g, a)) };
    } };
  }

  /* =============================== 5. The visit: a furnace is opened, looked at, given a new filter, closed =============================== */
  function visit() {
    const scene = newScene({ ext: 2.2, blob: 2 });
    const unit = new T.Group(); scene.add(unit);
    const W = .56, H = 1.12, Dp = .68, t = .018;
    // cabinet (open front)
    unit.add(box(W, H, t, M.paint, 0, H / 2 + .02, -Dp / 2), box(t, H, Dp, M.paint, -W / 2, H / 2 + .02, 0), box(t, H, Dp, M.paint, W / 2, H / 2 + .02, 0), box(W, t, Dp, M.paint, 0, H + .02, 0), box(W, t, Dp, M.paint, 0, .03, 0), box(W, t, Dp, M.paintGrey, 0, .56, 0));
    unit.add(box(W + .02, .02, Dp + .02, M.baseMat, 0, .01, 0));
    // upper bay: burners and heat exchanger
    for (const x of [-.16, 0, .16]) { unit.add(box(.1, .34, .46, M.steel, x, .84, -.06, .04)); unit.add(cyl(.02, .2, M.slots, 'z', x, .64, .2, 20), cyl(.01, .03, M.brass, 'z', x, .64, .31, 12)); }
    unit.add(rod(V(-.22, .64, .325), V(.22, .64, .325), .013, M.brass), box(.09, .08, .07, M.paintGrey, .2, .62, .29, .01));
    unit.add(cyl(.05, .1, M.graphite, 'z', -.12, 1.02, .28, 32), cyl(.062, .05, M.galv, 'z', -.12, 1.02, .22, 32));
    // lower bay: blower and control board
    unit.add(cyl(.2, .3, M.galv, 'x', -.02, .3, -.06, 56), cyl(.13, .31, M.blades, 'x', -.02, .3, -.06, 48), cyl(.15, .306, M.graphite, 'x', -.02, .3, -.06, 48));
    unit.add(box(.17, .14, .012, M.navy, .14, .42, .3, .006));
    for (const [x, y] of [[.09, .46], [.12, .46], [.15, .46], [.19, .39], [.1, .38]]) unit.add(box(.018, .018, .012, M.brass, x, y, .308));
    const led2 = new T.Mesh(new T.SphereGeometry(.007, 12, 8), new T.MeshBasicMaterial({ color: 0xE0A020 })); led2.position.set(.19, .46, .31); unit.add(led2);
    // plenum, flue, return duct
    unit.add(box(W - .04, .24, Dp - .1, M.galv, 0, H + .15, -.03), box(W - .02, .012, Dp - .08, M.steel, 0, H + .034, -.03));
    unit.add(cyl(.055, .5, M.pvc, 'y', .17, H + .28, .24, 32), ring(.058, .006, M.pvc, 'y', .17, H + .2, .24));
    unit.add(box(.34, .44, Dp - .06, M.galv, -W / 2 - .2, .27, 0), box(.012, .46, Dp - .04, M.steel, -W / 2 - .37, .27, 0), box(.03, .46, Dp, M.paintGrey, -W / 2 - .03, .27, 0));
    // filters (old leaves, new arrives)
    const mkF = (mat, fr) => { const g = new T.Group(); g.add(box(.022, .4, Dp - .1, mat, 0, 0, 0)); for (const [y, z, h, d] of [[.205, 0, .012, Dp - .08], [-.205, 0, .012, Dp - .08], [0, (Dp - .09) / 2, .42, .012], [0, -(Dp - .09) / 2, .42, .012]]) g.add(box(.03, h, d, fr, 0, y, z)); return g; };
    const fOld = mkF(M.pleatOld, M.cardOld), fNew = mkF(M.pleat, M.card); const FX0 = -W / 2 - .03 - .001;
    fOld.position.set(FX0, .27, 0); fNew.position.set(FX0, .27, 0); unit.add(fOld, fNew);
    // doors
    const dU = new T.Group(), dL = new T.Group(); unit.add(dU, dL);
    dU.add(box(W + .012, .545, .02, M.paint, 0, 0, 0, .008)); dU.add(box(.15, .045, .006, M.navy, -.15, .2, .012, .004));
    for (let i = 0; i < 6; i++) dU.add(box(.3, .008, .006, M.graphite, 0, -.2 + i * .022, .011));
    const ledM = new T.MeshBasicMaterial({ color: 0xE0A020 }); const led = new T.Mesh(new T.SphereGeometry(.013, 16, 12), ledM); led.position.set(.2, .2, .014); dU.add(led);
    dU.add(ring(.017, .003, M.steel, 'z', .2, .2, .012));
    dL.add(box(W + .012, .54, .02, M.paint, 0, 0, 0, .008)); for (const x of [-.2, .2]) dL.add(box(.06, .012, .012, M.graphite, x, .2, .012, .004));
    const DU0 = [0, .845, Dp / 2 + .012], DL0 = [0, .295, Dp / 2 + .012];
    const amber = new T.Color(0xE8A21C), green = new T.Color(0x35C46A);
    const camera = new T.PerspectiveCamera(24, 1, .1, 60);
    return { scene, camera, update(st) {
      const p = st.p;
      // doors off .26-.4, back on .82-.94
      const off = ease(seg(p, .24, .4)) * (1 - ease(seg(p, .82, .94)));
      dU.position.set(DU0[0] + .7 * off, DU0[1] - .35 * ease(seg(off, .3, 1)), DU0[2] + .22 * Math.sin(Math.PI * Math.min(1, off * 1.2)) + .06 * off); dU.rotation.set(-.16 * off, -.5 * off, 0);
      const off2 = ease(seg(p, .28, .44)) * (1 - ease(seg(p, .8, .92)));
      dL.position.set(DL0[0] + .8 * off2, DL0[1] - .0 * off2, DL0[2] + .24 * Math.sin(Math.PI * Math.min(1, off2 * 1.2)) + .2 * off2); dL.rotation.set(-.2 * off2, -.62 * off2, 0);
      // old filter out .56-.68 and away; new filter in .68-.8
      const o1 = ease(seg(p, .54, .64)), o2 = ease(seg(p, .64, .72));
      fOld.position.set(FX0 - .5 * o2, .27 - .1 * o2, .78 * o1); fOld.rotation.y = .5 * o2; M.pleatOld.opacity = M.cardOld.opacity = 1 - o2; fOld.visible = o2 < 1;
      const n1 = ease(seg(p, .68, .8)); fNew.visible = p > .66; fNew.position.set(FX0, .27 + .0, .82 * (1 - n1)); 
      const g = seg(p, .93, .97); ledM.color.copy(amber).lerp(green, g); led2.material.color.copy(ledM.color);
      const blink = p < .22 ? (Math.floor(p * 60) % 2 ? .45 : 1) : 1; if (g === 0) ledM.color.multiplyScalar(blink);
      unit.updateMatrixWorld();
      const zoom = ease(seg(p, .3, .5)) * (1 - ease(seg(p, .84, .96)));
      tgt.set(lerp(-.08, .2, zoom), lerp(.72, .6, zoom), 0);
      const dist = fit(camera, st, lerp(.86, .8, zoom), lerp(.82, 1.32, zoom), st.phone ? .96 : .9);
      orbit(camera, st, tgt, dist, lerp(-34, -8, ease(seg(p, 0, .5))) * D + lerp(0, -14, ease(seg(p, .8, 1))) * D, lerp(9, 14, zoom) * D);
      return { anchors: [project(camera, st, dU, [.2, .2, .02]), project(camera, st, unit, [.14, .42, .31]), project(camera, st, fNew, [0, .1, .2])] };
    } };
  }

  const BUILD = { thermostat, boiler, heatpump, dehum, visit };
  const pieces = {};
  return {
    piece(name) { return pieces[name] || (pieces[name] = BUILD[name]()); },
    draw(piece, cv, st) {
      const dpr = st.dpr || 1, w = Math.max(2, Math.round(st.W * dpr)), h = Math.max(2, Math.round(st.H * dpr));
      if (glc.width !== w || glc.height !== h) renderer.setSize(w, h, false);
      const out = piece.update(st);
      renderer.render(piece.scene, piece.camera);
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      const c = cv.getContext('2d'); c.clearRect(0, 0, w, h); c.drawImage(glc, 0, 0);
      return out;
    },
  };
}
