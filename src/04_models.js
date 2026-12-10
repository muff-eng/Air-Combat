// ---------- Aircraft model builder ----------
class ACB {
  constructor(def, team) {
    MK.ZC = def.zc;
    this.def = def; this.team = team;
    this.root = new THREE.Group();
    this.detail = new THREE.Group(); this.root.add(this.detail);
    this.C = MAT.getCommon();
    const teamCol = team === 'blue' ? 0x2f6ee8 : 0xd21a22;
    const key = def.id + team;
    if (!ACB.matCache[key]) {
      const p = { ...def.paint, team: teamCol };
      if (p.radomeZ !== undefined) p.radomeZ = p.radomeZ - def.zc;
      if (p.burnZ !== undefined) p.burnZ = p.burnZ - def.zc;
      ACB.matCache[key] = { skin: MAT.skin(p), fin: MAT.skin(p, true) };
    }
    this.skin = ACB.matCache[key].skin; this.finSkin = ACB.matCache[key].fin;
    this.surfaces = []; this.hard = []; this.nozzles = []; this.gear = []; this.bays = { main: [], side: [] };
    this.wingtips = []; this.fins = []; this.sweep = null; this.flames = [];
  }
  m(geo, mat, parent, hide = true, shadow = true) {
    MK.addApos(geo);
    const me = new THREE.Mesh(geo, mat); me.castShadow = shadow; me.receiveShadow = true;
    (parent || this.root).add(me); if (hide) me.userData.cockpitHide = true; return me;
  }
  body(secs, opts = {}) { const g = MK.loft(secs, { seg: 40, capEnd: true, ...opts }); this.m(g, this.skin); this.dense = g.userData.dense; return g; }
  part(secs, mirror = true, mat, opts = {}) {
    const g = MK.loft(secs, { seg: 24, capEnd: true, capStart: true, ...opts });
    this.m(g, mat || this.skin, opts.parent);
    if (mirror) this.m(MK.mirrorX(g), mat || this.skin, opts.parent);
  }
  duct(secs, opts = {}) {
    const d = MK.duct(secs, opts);
    const s0 = secs[0];
    if (opts.slant) {
      const [kx, ky, len] = opts.slant;
      for (const g of [d.outer, d.inner, d.lip]) {
        const p = g.attributes.position.array;
        for (let i = 0; i < p.length; i += 3) {
          const zs = p[i + 2] + MK.ZC;
          if (zs < s0.z + len) { const w = 1 - (zs - s0.z) / len; p[i + 2] += (kx * (Math.abs(p[i]) - Math.abs(s0.x || 0)) + ky * (p[i + 1] - (s0.y || 0))) * w; }
        }
        g.attributes.position.needsUpdate = true; g.computeVertexNormals();
      }
    }
    const sides = opts.mirror === false ? [false] : [false, true];
    for (const mir of sides) {
      this.m(mir ? MK.mirrorX(d.outer) : d.outer, this.skin);
      this.m(mir ? MK.mirrorX(d.lip) : d.lip, this.skin);
      this.m(mir ? MK.mirrorX(d.inner) : d.inner, this.C.intake, null, true, false);
    }
  }
  wing(st, surf = [], opts = {}) {
    for (const side of [1, -1]) {
      const parent = opts.parent ? opts.parent[side > 0 ? 0 : 1] : null;
      const w = MK.wing(st, { map: MK.mapWing(side), surf, foil: opts.foil || 'naca' });
      const off = parent ? parent.position : null;
      if (off) w.geo.translate(-off.x, -off.y, -off.z);
      this.m(w.geo, this.skin, parent, !!opts.hideInCockpit);
      for (const s of w.surfaces) {
        const pv = MK.pivot(s.geo, s.A, s.B, this.skin, off);
        (parent || this.root).add(pv);
        this.surfaces.push({ pivot: pv, role: s.role, side, max: s.role === 'flap' ? 35 * DEG : 22 * DEG });
      }
      const t = st[st.length - 1];
      const tip = [t.x * side, t.y, t.z + t.c * 0.6 - MK.ZC];
      if (!opts.noTip) this.wingtips.push({ pos: new V3(...tip), side, parent });
    }
  }
  stab(st, pf = 0.35, opts = {}) {
    for (const side of [1, -1]) {
      const map = MK.mapWing(side);
      const w = MK.wing(st, { map, foil: 'bicon' });
      const a = st[0], b = st[st.length - 1];
      const A = new V3(...map(a.x, a.y, a.z + a.c * pf)), B = new V3(...map(b.x, b.y, b.z + b.c * pf));
      const pv = MK.pivot(w.geo, A, B, this.skin);
      pv.children[0].userData.cockpitHide = false;
      this.root.add(pv); this.surfaces.push({ pivot: pv, role: 'stab', side, max: 20 * DEG });
    }
  }
  fin(rx, ry, cant, st, rudder, opts = {}) {
    const sides = opts.single ? [1] : [1, -1];
    for (const side of sides) {
      const map = MK.mapFin(rx * side, ry, cant, side);
      if (opts.allMoving) {
        const w = MK.wing(st, { map, foil: 'bicon' });
        const a = st[0], b = st[st.length - 1];
        const A = new V3(...map(a.x, 0, a.z + a.c * 0.42)), B = new V3(...map(b.x, 0, b.z + b.c * 0.42));
        const pv = MK.pivot(w.geo, A, B, this.finSkin); this.root.add(pv);
        this.surfaces.push({ pivot: pv, role: 'rud', side, max: 18 * DEG });
      } else {
        const w = MK.wing(st, { map, foil: 'bicon', surf: rudder ? [{ ...rudder, role: 'rud' }] : [] });
        this.m(w.geo, this.finSkin, null, false);
        for (const s of w.surfaces) { const pv = MK.pivot(s.geo, s.A, s.B, this.finSkin); this.root.add(pv); this.surfaces.push({ pivot: pv, role: 'rud', side, max: 25 * DEG }); }
      }
      this.fins.push({ map, st, side });
    }
  }
  ventral(rx, ry, cant, st, single) {
    const sides = single ? [1] : [1, -1];
    for (const side of sides) { const w = MK.wing(st, { map: MK.mapFin(rx * side, ry, Math.PI - cant, side), foil: 'bicon' }); this.m(w.geo, this.skin); }
  }
  nozzle(x, y, z0, z1, r0, r1, opts = {}) {
    for (const side of opts.single ? [1] : [1, -1]) {
      const cx = x * side;
      const prof = opts.prof || [[z0, r0], [z0 + (z1 - z0) * 0.4, (r0 + r1) / 2 + 0.02], [z1, r1]];
      const outer = MK.lathe(prof, cx, y, 28, { petals: opts.petals ? [opts.petals, 0.025] : null });
      this.m(outer, this.C.nozzle);
      const inner = MK.lathe([[z1 - 1.2, r1 * 0.9], [z1, r1 * 0.96]], cx, y, 20, { inward: true });
      this.m(inner, this.C.nozzleIn, null, true, false);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(r1 * 0.88, 24), this.C.glow.clone());
      disc.position.set(cx, y, z1 - 1.1 - MK.ZC); disc.rotation.y = 0; disc.material.side = THREE.DoubleSide;
      this.root.add(disc);
      // turbine face detail
      const hub = new THREE.Mesh(new THREE.ConeGeometry(r1 * 0.35, 0.5, 12), this.C.metal); hub.rotation.x = Math.PI / 2; hub.position.set(cx, y, z1 - 0.95 - MK.ZC); this.root.add(hub);
      this.nozzles.push({ pos: new V3(cx, y, z1 - MK.ZC), r: r1, disc, rect: null });
    }
  }
  rectNozzle(x, y, z0, z1, w, h) {
    for (const side of [1, -1]) {
      const cx = x * side;
      const g = MK.loft([{ z: z0, x: cx, y, w: w * 1.08, t: h * 1.2, b: h * 1.2, n: 4 }, { z: (z0 + z1) / 2, x: cx, y, w: w * 1.04, t: h * 1.05, b: h * 1.05, n: 6 }, { z: z1, x: cx, y, w, t: h * 0.8, b: h * 0.8, n: 8 }], { seg: 32, sub: 3 });
      this.m(g, this.C.nozzle);
      const inner = MK.loft([{ z: z1 - 1.0, x: cx, y, w: w * 0.88, t: h * 0.62, b: h * 0.62, n: 8 }, { z: z1 + 0.01, x: cx, y, w: w * 0.94, t: h * 0.74, b: h * 0.74, n: 8 }], { seg: 32, sub: 1 });
      { const id = inner.index.array; for (let i = 0; i < id.length; i += 3) { const t = id[i + 1]; id[i + 1] = id[i + 2]; id[i + 2] = t; } inner.computeVertexNormals(); }
      this.m(inner, this.C.nozzleIn, null, true, false);
      const disc = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.7, h * 1.2), this.C.glow.clone());
      disc.material.side = THREE.DoubleSide; disc.position.set(cx, y, z1 - 0.95 - MK.ZC); this.root.add(disc);
      // vectoring paddles (top/bottom)
      this.nozzles.push({ pos: new V3(cx, y, z1 - MK.ZC), r: h * 0.8, disc, rect: [w * 1.6, h * 1.3] });
    }
  }
  canopy(secs, gold, frames = [], opts = {}) {
    const g = MK.loft(secs, { seg: 32, sub: 4 });
    const glass = this.m(g, gold ? this.C.glassGold : this.C.glass, null, true, false);
    glass.renderOrder = 3;
    const dense = g.userData.dense;
    // frames: arcs at stations
    for (const z of frames) {
      const s = MK.sectionAt(dense, z), pts = [];
      for (let i = 0; i <= 12; i++) { const th = (i / 12) * Math.PI; const [x, y] = MK.ringPt({ ...s, w: s.w * 1.03, t: s.t * 1.03 }, th); pts.push([x, y, z]); }
      this.m(MK.tube(pts, opts.frameR || 0.028, 5), this.C.frame, this.detail).userData.cockpitKeep = true;
    }
    // sill rails
    const z0 = secs[1].z, z1 = secs[secs.length - 2].z;
    for (const side of [1, -1]) {
      const pts = [];
      for (let z = z0; z <= z1 + 0.01; z += (z1 - z0) / 6) { const s = MK.sectionAt(dense, z); pts.push([side * s.w * 1.0, s.y + 0.01, z]); }
      this.m(MK.tube(pts, 0.03, 5), this.C.frame, this.detail).userData.cockpitKeep = true;
    }
    this.canopyDense = dense;
  }
  pilot(eye) {
    const [x, y, z] = eye;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.9, 0.18), this.C.seat); seat.position.set(x, y - 0.25, z + 0.38 - MK.ZC); this.detail.add(seat);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 14, 10), this.C.helmet); head.position.set(x, y + 0.02, z + 0.08 - MK.ZC); this.detail.add(head);
    const vis = new THREE.Mesh(new THREE.SphereGeometry(0.138, 14, 8, -0.9, 1.8, 1.2, 0.8), this.C.visor); vis.position.copy(head.position); vis.rotation.y = Math.PI; this.detail.add(vis);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.28), this.C.helmet); torso.position.set(x, y - 0.35, z + 0.12 - MK.ZC); this.detail.add(torso);
    [seat, head, vis, torso].forEach((o) => (o.userData.cockpitHide = true));
  }
  gearLeg(top, len, wr, nW, opts = {}) {
    const g = MK.gearLeg(top, len, wr, nW, this.C, opts);
    this.detail.add(g); this.gear.push(g);
    g.traverse((o) => (o.userData.cockpitHide = true));
  }
  hp(pos, kind, opts = {}) {
    const p = new V3(pos[0], pos[1], pos[2] - MK.ZC);
    const h = { pos: p, kind, bay: opts.bay, side: Math.sign(pos[0]) || 0, pylonH: opts.pylonH || 0, rail: opts.rail, mesh: null, ok: opts.ok || null, top: opts.top, pyl: opts.pyl || null };
    this.hard.push(h); return h;
  }
  pylon(x, yTop, yBot, z0, z1) {
    for (const side of x === 0 ? [1] : [1, -1]) this.detail.add(this.makePylon(x * side, yTop, yBot, z0, z1));
  }
  makePylon(x, yTop, yBot, z0, z1) {
    {
      const side = 1, zs = MK.ZC; MK.ZC = this.def.zc;
      const g = MK.loft([{ z: z0, x: x * side, y: (yTop + yBot) / 2, w: 0.04, t: (yTop - yBot) / 2, b: (yTop - yBot) / 2, n: 6 }, { z: z0 + 0.4, x: x * side, y: (yTop + yBot) / 2, w: 0.07, t: (yTop - yBot) / 2, b: (yTop - yBot) / 2, n: 6 }, { z: z1 - 0.4, x: x * side, y: (yTop + yBot) / 2, w: 0.07, t: (yTop - yBot) / 2, b: (yTop - yBot) / 2, n: 6 }, { z: z1, x: x * side, y: (yTop + yBot) / 2 + 0.05, w: 0.03, t: (yTop - yBot) / 2 - 0.05, b: (yTop - yBot) / 2 - 0.05, n: 6 }], { seg: 12, sub: 1, capStart: true, capEnd: true });
      MK.ZC = zs; MK.addApos(g); const me = new THREE.Mesh(g, this.skin); me.castShadow = true; me.receiveShadow = true; me.userData.cockpitHide = true; return me;
    }
  }
  bayDoor(kind, x0, x1, y, z0, z1) {
    // door panel spanning x0..x1 at height y, hinged at outer edge x1, swings down
    for (const side of [1, -1]) {
      const geo = new THREE.BoxGeometry(Math.abs(x1 - x0), 0.03, z1 - z0);
      geo.translate(side * (x0 + x1) / 2, y, (z0 + z1) / 2 - MK.ZC);
      const A = new V3(side * x1, y, z0 - MK.ZC), B = new V3(side * x1, y, z1 - MK.ZC);
      const pv = MK.pivot(geo, A, B, this.skin); pv.children[0].visible = false; this.root.add(pv);
      // bay interior
      this.bays[kind].push({ pivot: pv, side });
    }
  }
  sideNumber(z, dy, h, text) {
    const s = MK.sectionAt(this.dense, z), hh = dy >= 0 ? s.t : s.b;
    const r = Math.min(Math.abs(dy) / hh, 0.95), x = s.x + s.w * Math.pow(1 - Math.pow(r, s.n), 1 / s.n);
    const mat = MAT.decalMat(MAT.decal('num', text, this.team === 'red' ? '#c8102e' : '#2f6ee8'));
    for (const side of [1, -1]) {
      const m = MAT.decalMesh(mat, [side * (x + 0.01), s.y + dy, z], [side, 0, 0], [0, 1, 0], h * 2, h);
      if (side < 0) m.scale.x = 1; this.detail.add(m); m.userData.cockpitHide = true;
    }
  }
  sideInsignia(z, dy, size) {
    const s = MK.sectionAt(this.dense, z), hh = dy >= 0 ? s.t : s.b;
    const r = Math.min(Math.abs(dy) / hh, 0.95), x = s.x + s.w * Math.pow(1 - Math.pow(r, s.n), 1 / s.n);
    const tex = this.team === 'blue' ? MAT.decal('usstar') : MAT.decal('redstar');
    const mat = MAT.decalMat(tex);
    for (const side of [1, -1]) {
      const m = MAT.decalMesh(mat, [side * (x + 0.01), s.y + dy, z], [side, 0, 0], [0, 1, 0], this.team === 'blue' ? size * 2 : size, size);
      this.detail.add(m); m.userData.cockpitHide = true;
    }
  }
  finDecal(h, zf, size, kind, text) {
    const tex = kind === 'star' ? (this.team === 'blue' ? MAT.decal('usstar') : MAT.decal('redstar')) : MAT.decal('tail', text, '#2b2f33');
    const mat = MAT.decalMat(tex, kind === 'tail' ? 0.85 : 0.95);
    for (const f of this.fins) {
      const st = MK.stationAt(f.st, h); const zc = st.z + st.c * zf; const th = st.t * st.c * 0.5 * MK.thickAt('bicon', zf) + 0.005;
      for (const s of [1, -1]) {
        const p = f.map(h, th * s, zc), p2 = f.map(h, th * s + 1, zc), up = f.map(h + 1, th * s, zc);
        const n = [p2[0] - p[0], p2[1] - p[1], p2[2] - p[2]], u = [up[0] - p[0], up[1] - p[1], up[2] - p[2]];
        const w = kind === 'star' && this.team === 'blue' ? size * 2 : size;
        const m = MAT.decalMesh(mat, [p[0], p[1], p[2] + MK.ZC], n, u, w, size); this.detail.add(m);
      }
    }
  }
  wingDecal(x, z, y, size) {
    const tex = this.team === 'blue' ? MAT.decal('usstar') : MAT.decal('redstar');
    const mat = MAT.decalMat(tex);
    const w = this.team === 'blue' ? size * 2 : size;
    // left wing top, right wing bottom (US convention) / both tops for red
    const m1 = MAT.decalMesh(mat, [-x, y, z], [0, 1, 0], [0, 0, -1], w, size); this.detail.add(m1);
    const m2 = this.team === 'blue' ? MAT.decalMesh(mat, [x, y - 0.12, z], [0, -1, 0], [0, 0, -1], w, size) : MAT.decalMesh(mat, [x, y, z], [0, 1, 0], [0, 0, -1], w, size);
    this.detail.add(m2);
  }
  sensorBall(x, y, z, r = 0.12) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), this.C.sensor); m.position.set(x, y, z - MK.ZC); this.detail.add(m); }
  probe(a, b, r = 0.03) { this.m(MK.cyl(a, b, r, r * 0.6, 8), this.C.metal, this.detail); }
  finish() {
    // nav lights at wingtips
    for (const wt of this.wingtips) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), wt.side > 0 ? this.C.lightG : this.C.lightR);
      l.position.copy(wt.pos); l.position.z -= 0.2;
      if (wt.parent) { l.position.sub(wt.parent.position); wt.parent.add(l); } else this.detail.add(l);
    }
    return this;
  }
}
ACB.matCache = {};

// ---------- Individual aircraft geometry ----------
const MODELS = {};

MODELS.f22 = (b) => {
  b.body([
    { z: 0, w: 0.01, t: 0.01, b: 0.01, y: 0.1, n: 1.7, nb: 1.4 },
    { z: 0.6, w: 0.24, t: 0.2, b: 0.18, y: 0.1, n: 1.7, nb: 1.4 },
    { z: 1.6, w: 0.48, t: 0.36, b: 0.32, y: 0.1, n: 1.7, nb: 1.4 },
    { z: 3.0, w: 0.72, t: 0.52, b: 0.45, y: 0.1, n: 1.8, nb: 1.5 },
    { z: 4.4, w: 0.86, t: 0.6, b: 0.52, y: 0.12, n: 2.0, nb: 1.6 },
    { z: 6.2, w: 1.0, t: 0.64, b: 0.56, y: 0.12, n: 2.4, nb: 2.0 },
    { z: 7.6, w: 1.25, t: 0.68, b: 0.6, y: 0.1, n: 3.0, nb: 2.6 },
    { z: 9.2, w: 1.95, t: 0.66, b: 0.62, y: 0.08, n: 3.6, nb: 3.2 },
    { z: 11.5, w: 2.02, t: 0.62, b: 0.6, y: 0.06, n: 3.8, nb: 3.4 },
    { z: 13.6, w: 1.92, t: 0.56, b: 0.56, y: 0.05, n: 3.8, nb: 3.4 },
    { z: 15.4, w: 1.7, t: 0.48, b: 0.5, y: 0.04, n: 3.6 },
    { z: 16.6, w: 1.42, t: 0.4, b: 0.42, y: 0.02, n: 4 },
  ]);
  b.duct([
    { z: 5.5, x: 1.34, y: -0.1, w: 0.4, t: 0.5, b: 0.48, n: 6 },
    { z: 7.0, x: 1.44, y: -0.08, w: 0.46, t: 0.56, b: 0.54, n: 5 },
    { z: 8.8, x: 1.5, y: -0.04, w: 0.5, t: 0.6, b: 0.58, n: 4.5 },
    { z: 10.2, x: 1.35, y: 0.0, w: 0.5, t: 0.56, b: 0.55, n: 4 },
  ], { slant: [0.55, -0.6, 1.6], lip: 0.07 });
  b.canopy([
    { z: 3.2, w: 0.05, t: 0.02, b: 0.08, y: 0.6 }, { z: 3.9, w: 0.38, t: 0.3, b: 0.08, y: 0.62 }, { z: 5.0, w: 0.5, t: 0.5, b: 0.08, y: 0.63 },
    { z: 6.3, w: 0.48, t: 0.48, b: 0.08, y: 0.64 }, { z: 7.3, w: 0.34, t: 0.26, b: 0.08, y: 0.66 }, { z: 7.9, w: 0.08, t: 0.04, b: 0.08, y: 0.7 },
  ], true, []);
  b.wing([{ x: 1.0, y: 0.0, z: 6.9, c: 8.9, t: 0.05 }, { x: 2.0, y: 0.0, z: 7.8, c: 7.95, t: 0.045 }, { x: 6.78, y: -0.22, z: 12.1, c: 1.55, t: 0.035 }],
    [{ x0: 2.15, x1: 4.3, f: 0.24, role: 'flaperon' }, { x0: 4.4, x1: 6.35, f: 0.27, role: 'ail' }]);
  b.stab([{ x: 1.25, y: 0.02, z: 15.3, c: 3.5, t: 0.04 }, { x: 4.4, y: 0.02, z: 17.9, c: 0.95, t: 0.03 }]);
  b.fin(1.55, 0.5, 28 * DEG, [{ x: 0, y: 0, z: 12.7, c: 4.0, t: 0.045 }, { x: 2.9, y: 0, z: 14.1, c: 1.6, t: 0.035 }], { x0: 0.12, x1: 1.55, f: 0.3 });
  b.rectNozzle(0.62, 0.02, 16.0, 18.2, 0.48, 0.3);
  // weapons bay doors
  b.bayDoor('main', 0.05, 0.75, -0.6, 8.6, 12.0);
  b.bayDoor('side', 1.2, 1.75, -0.45, 6.4, 8.6);
  b.gearLeg([0, -0.45, 4.6], 1.45, 0.32, 1, { door: 1.0 });
  b.gearLeg([1.55, -0.5, 11.2], 1.55, 0.42, 1, { door: 1.1, doorX: 0.35 });
  b.gearLeg([-1.55, -0.5, 11.2], 1.55, 0.42, 1, { door: 1.1, doorX: -0.35 });
  b.pilot([0, 0.95, 5.0]);
  for (let i = 0; i < 3; i++) { b.hp([-0.5 + i * 0.5, -0.38, 10.3], 'bay', { bay: 'main' }); b.hp([-0.5 + i * 0.5, -0.28, 10.3], 'bay', { bay: 'main' }); }
  b.hp([1.5, -0.3, 7.6], 'bay', { bay: 'side' }); b.hp([-1.5, -0.3, 7.6], 'bay', { bay: 'side' });
  for (const x of [3.6, -3.6]) b.hp([x, -0.42, 11.6], 'pylon', { top: -0.4, pyl: [-0.02, -0.42, 10.4, 12.8] });
  b.finDecal(1.6, 0.42, 0.75, 'tail', 'BT|04-4101');
  b.sideInsignia(9.4, 0.2, 0.42);
  b.wingDecal(4.6, 10.8, 0.06, 0.55);
  // gun port
  b.m(MK.boxAt(1.32, 0.52, 7.3, 7.9, 0.16, 0.05), b.C.dark, b.detail);
  return { eye: [0, 0.98, 5.1], gun: [1.35, 0.5, 7.2], len: 18.9 };
};

MODELS.f15 = (b) => {
  b.body([
    { z: 0, w: 0.01, t: 0.01, b: 0.01, y: 0.05 }, { z: 0.8, w: 0.28, t: 0.28, b: 0.28, y: 0.05 }, { z: 2.0, w: 0.48, t: 0.48, b: 0.48, y: 0.05 },
    { z: 3.3, w: 0.6, t: 0.6, b: 0.62, y: 0.08 }, { z: 4.4, w: 0.66, t: 0.66, b: 0.7, y: 0.12, n: 2.2 }, { z: 6.0, w: 0.7, t: 0.7, b: 0.72, y: 0.15, n: 2.4 },
    { z: 7.6, w: 0.82, t: 0.72, b: 0.68, y: 0.15, n: 2.8 }, { z: 9.6, w: 1.8, t: 0.72, b: 0.65, y: 0.1, n: 4, nb: 4 }, { z: 12.5, w: 1.95, t: 0.62, b: 0.6, y: 0.05, n: 4.2 },
    { z: 15.0, w: 1.72, t: 0.55, b: 0.55, y: 0.0, n: 3.6 }, { z: 17.0, w: 1.4, t: 0.52, b: 0.52, y: 0, n: 3.2 }, { z: 17.5, w: 1.36, t: 0.5, b: 0.5, y: 0, n: 3.2 },
  ]);
  b.duct([
    { z: 5.3, x: 1.3, y: -0.05, w: 0.52, t: 0.62, b: 0.55, n: 7 }, { z: 7.0, x: 1.32, y: -0.05, w: 0.56, t: 0.64, b: 0.58, n: 6 },
    { z: 9.0, x: 1.27, y: 0, w: 0.56, t: 0.63, b: 0.6, n: 5 }, { z: 10.8, x: 1.1, y: 0, w: 0.56, t: 0.6, b: 0.58, n: 4 },
  ], { slant: [0.15, -0.75, 1.4], lip: 0.08 });
  // tail booms
  b.part([{ z: 13.2, x: 1.55, y: 0.25, w: 0.05, t: 0.08, b: 0.08, n: 3 }, { z: 15.0, x: 1.6, y: 0.2, w: 0.2, t: 0.32, b: 0.25, n: 3 }, { z: 18.6, x: 1.6, y: 0.15, w: 0.17, t: 0.26, b: 0.2, n: 3 }, { z: 19.4, x: 1.6, y: 0.15, w: 0.06, t: 0.06, b: 0.06, n: 3 }]);
  b.canopy([
    { z: 3.6, w: 0.05, t: 0.02, b: 0.08, y: 0.68 }, { z: 4.3, w: 0.45, t: 0.38, b: 0.08, y: 0.68 }, { z: 5.6, w: 0.55, t: 0.62, b: 0.08, y: 0.7 },
    { z: 7.0, w: 0.5, t: 0.56, b: 0.08, y: 0.72 }, { z: 8.2, w: 0.32, t: 0.27, b: 0.08, y: 0.78 }, { z: 8.9, w: 0.08, t: 0.05, b: 0.08, y: 0.82 },
  ], false, [4.3, 4.9]);
  b.wing([{ x: 1.2, y: 0.28, z: 8.0, c: 7.6, t: 0.05 }, { x: 1.95, y: 0.28, z: 8.7, c: 6.8, t: 0.05 }, { x: 6.5, y: 0.2, z: 13.2, c: 1.75, t: 0.035 }],
    [{ x0: 2.05, x1: 4.2, f: 0.22, role: 'flap' }, { x0: 4.3, x1: 6.2, f: 0.25, role: 'ail' }]);
  b.stab([{ x: 1.62, y: 0.12, z: 16.4, c: 3.0, t: 0.04 }, { x: 4.3, y: 0.12, z: 18.3, c: 1.0, t: 0.03 }]);
  b.fin(1.6, 0.42, 2 * DEG, [{ x: 0, y: 0, z: 14.2, c: 3.7, t: 0.045 }, { x: 3.1, y: 0, z: 16.45, c: 1.4, t: 0.035 }], { x0: 0.15, x1: 1.6, f: 0.3 });
  b.nozzle(0.62, 0.0, 17.2, 19.1, 0.62, 0.5, { petals: 14 });
  b.pylon(3.3, 0.22, -0.18, 10.4, 12.6);
  b.gearLeg([0, -0.7, 4.3], 1.35, 0.3, 1);
  b.gearLeg([1.35, -0.55, 11.4], 1.5, 0.42, 1, { doorX: 0.35 });
  b.gearLeg([-1.35, -0.55, 11.4], 1.5, 0.42, 1, { doorX: -0.35 });
  b.pilot([0, 1.12, 5.6]);
  // stations: fuselage (AIM-7/120), wing center (AIM-120), wing rails (AIM-9)
  b.hp([0.95, -0.66, 9.8], 'fus'); b.hp([-0.95, -0.66, 9.8], 'fus'); b.hp([0.95, -0.66, 13.4], 'fus'); b.hp([-0.95, -0.66, 13.4], 'fus');
  b.hp([3.02, -0.26, 11.2], 'rail'); b.hp([-3.02, -0.26, 11.2], 'rail'); b.hp([3.58, -0.26, 11.2], 'rail'); b.hp([-3.58, -0.26, 11.2], 'rail');
  b.hp([3.3, -0.4, 11.3], 'pylon', { top: -0.18 }); b.hp([-3.3, -0.4, 11.3], 'pylon', { top: -0.18 });
  b.hp([0, -0.78, 11.6], 'center', { top: -0.76, pyl: [-0.45, -0.78, 10.5, 12.8] });
  b.finDecal(1.8, 0.4, 0.8, 'tail', 'BT|86-0156');
  b.sideInsignia(10.8, 0.45, 0.42);
  b.wingDecal(4.6, 11.6, 0.33, 0.55);
  return { eye: [0, 1.14, 5.6], gun: [1.5, 0.5, 8.4], len: 19.4 };
};

MODELS.f14 = (b) => {
  b.body([
    { z: 0, w: 0.01, t: 0.01, b: 0.01, y: 0 }, { z: 1.0, w: 0.36, t: 0.36, b: 0.36, y: 0 }, { z: 2.4, w: 0.6, t: 0.6, b: 0.6, y: 0 },
    { z: 3.8, w: 0.7, t: 0.68, b: 0.66, y: 0.02, n: 2.2 }, { z: 5.0, w: 0.74, t: 0.74, b: 0.7, y: 0.08, n: 2.4 }, { z: 7.0, w: 0.8, t: 0.8, b: 0.7, y: 0.1, n: 2.6 },
    { z: 8.6, w: 1.0, t: 0.74, b: 0.6, y: 0.12, n: 3 }, { z: 10.5, w: 1.3, t: 0.58, b: 0.36, y: 0.15, n: 4, nb: 5 }, { z: 14, w: 1.25, t: 0.44, b: 0.3, y: 0.1, n: 5 },
    { z: 17.0, w: 1.0, t: 0.3, b: 0.22, y: 0.05, n: 5 }, { z: 19.1, w: 0.62, t: 0.08, b: 0.08, y: 0.05, n: 6 },
  ]);
  b.duct([
    { z: 7.6, x: 1.55, y: -0.32, w: 0.45, t: 0.56, b: 0.5, n: 7 }, { z: 10, x: 1.56, y: -0.3, w: 0.56, t: 0.56, b: 0.56, n: 4 },
    { z: 14, x: 1.45, y: -0.25, w: 0.6, t: 0.6, b: 0.6, n: 2.6 }, { z: 17, x: 1.34, y: -0.2, w: 0.58, t: 0.58, b: 0.58, n: 2.2 }, { z: 17.6, x: 1.32, y: -0.2, w: 0.55, t: 0.55, b: 0.55, n: 2 },
  ], { slant: [0.3, -0.7, 1.4], lip: 0.08 });
  b.canopy([
    { z: 4.5, w: 0.05, t: 0.02, b: 0.08, y: 0.78 }, { z: 5.2, w: 0.48, t: 0.38, b: 0.08, y: 0.78 }, { z: 6.4, w: 0.56, t: 0.5, b: 0.08, y: 0.8 },
    { z: 8.0, w: 0.55, t: 0.48, b: 0.08, y: 0.82 }, { z: 9.1, w: 0.4, t: 0.3, b: 0.08, y: 0.84 }, { z: 9.8, w: 0.08, t: 0.05, b: 0.08, y: 0.86 },
  ], false, [5.2, 5.75, 7.15]);
  // glove (fixed)
  b.wing([{ x: 0.9, y: 0.08, z: 6.8, c: 7.6, t: 0.05 }, { x: 2.85, y: 0.12, z: 10.55, c: 4.0, t: 0.05 }], [], { noTip: true });
  // swing wings
  const P = new V3(2.75, 0.12, 11.9 - MK.ZC);
  const gR = new THREE.Group(), gL = new THREE.Group(); gR.position.copy(P); gL.position.set(-P.x, P.y, P.z); b.root.add(gR, gL);
  b.wing([{ x: 2.45, y: 0.12, z: 10.65, c: 3.75, t: 0.05 }, { x: 9.77, y: 0.22, z: 13.3, c: 1.5, t: 0.035 }],
    [{ x0: 3.2, x1: 7.2, f: 0.25, role: 'flap' }], { parent: [gR, gL] });
  b.sweep = { R: gR, L: gL };
  b.stab([{ x: 1.75, y: -0.15, z: 15.4, c: 3.7, t: 0.04 }, { x: 4.95, y: -0.2, z: 18.5, c: 0.9, t: 0.03 }]);
  b.fin(1.62, 0.3, 5 * DEG, [{ x: 0, y: 0, z: 13.5, c: 4.1, t: 0.045 }, { x: 3.0, y: 0, z: 16.4, c: 1.55, t: 0.035 }], { x0: 0.2, x1: 2.3, f: 0.28 });
  b.ventral(1.45, -0.72, 15 * DEG, [{ x: 0, y: 0, z: 15.4, c: 1.9, t: 0.05 }, { x: 0.7, y: 0, z: 16.3, c: 0.9, t: 0.04 }]);
  b.nozzle(1.32, -0.2, 17.4, 19.0, 0.55, 0.47, { petals: 12 });
  b.gearLeg([0, -0.62, 4.3], 1.3, 0.28, 2);
  b.gearLeg([2.4, -0.35, 11.6], 1.5, 0.45, 1, { doorX: 0.35 });
  b.gearLeg([-2.4, -0.35, 11.6], 1.5, 0.45, 1, { doorX: -0.35 });
  b.pilot([0, 1.05, 5.9]); b.pilot([0, 1.1, 7.6]);
  // stations: tunnel x4 (AIM-54/AIM-7), glove pylons x2 (AIM-54/AIM-7), shoulder rails x2 (AIM-9)
  b.pylon(0.42, -0.32, -0.5, 8.6, 10.2); b.pylon(0.42, -0.3, -0.5, 12.4, 14.0);
  b.hp([0.42, -0.72, 9.6], 'pylon'); b.hp([-0.42, -0.72, 9.6], 'pylon'); b.hp([0.42, -0.72, 13.4], 'pylon'); b.hp([-0.42, -0.72, 13.4], 'pylon');
  b.pylon(2.1, 0.0, -0.32, 8.8, 10.8);
  b.hp([2.1, -0.56, 9.9], 'pylon'); b.hp([-2.1, -0.56, 9.9], 'pylon');
  b.hp([2.5, -0.38, 9.4], 'rail'); b.hp([-2.5, -0.38, 9.4], 'rail');
  for (const x of [1.5, -1.5]) b.hp([x, -0.98, 11.6], 'pylon', { top: -0.96, pyl: [-0.78, -0.98, 10.6, 12.6] });
  b.finDecal(1.7, 0.4, 0.8, 'tail', 'BT|160 401');
  b.sideInsignia(11.2, 0.2, 0.42);
  b.wingDecal(2.0, 10.3, 0.26, 0.45);
  b.sensorBall(0, -0.62, 3.4, 0.14);
  return { eye: [0, 1.06, 5.9], gun: [-0.62, -0.2, 3.8], len: 19.1, eye2: [0, 1.1, 7.6] };
};

MODELS.f4 = (b) => {
  b.body([
    { z: 0, w: 0.01, t: 0.01, b: 0.01, y: -0.05 }, { z: 1.0, w: 0.28, t: 0.28, b: 0.28, y: -0.05 }, { z: 2.5, w: 0.5, t: 0.5, b: 0.52, y: -0.04 },
    { z: 3.6, w: 0.62, t: 0.6, b: 0.66, y: -0.02, n: 2.2 }, { z: 4.6, w: 0.68, t: 0.66, b: 0.7, y: 0.03, n: 2.4 }, { z: 6.0, w: 0.72, t: 0.72, b: 0.72, y: 0.06, n: 2.6 },
    { z: 8.0, w: 0.86, t: 0.8, b: 0.75, y: 0.08, n: 2.8 }, { z: 10, w: 1.22, t: 0.84, b: 0.75, y: 0.05, n: 3 }, { z: 13, w: 1.22, t: 0.72, b: 0.75, y: 0, n: 3 },
    { z: 15.0, w: 1.05, t: 0.64, b: 0.68, y: -0.05, n: 2.8 }, { z: 16.4, w: 0.62, t: 0.6, b: 0.28, y: 0.12, n: 2.4 }, { z: 18.6, w: 0.24, t: 0.34, b: 0.16, y: 0.38, n: 2.2 },
    { z: 19.2, w: 0.05, t: 0.06, b: 0.05, y: 0.45 },
  ]);
  b.duct([
    { z: 6.2, x: 1.07, y: -0.05, w: 0.32, t: 0.56, b: 0.56, n: 4 }, { z: 8.0, x: 1.12, y: -0.05, w: 0.38, t: 0.6, b: 0.58, n: 3.5 },
    { z: 10.5, x: 1.02, y: -0.05, w: 0.4, t: 0.6, b: 0.6, n: 3 }, { z: 12.5, x: 0.92, y: -0.05, w: 0.4, t: 0.55, b: 0.55, n: 3 },
  ], { slant: [0.0, -0.25, 1.0], lip: 0.07 });
  // splitter plates
  for (const s of [1, -1]) b.m(MK.boxAt(s * 0.76, -0.05, 5.7, 7.4, 0.03, 1.25), b.skin);
  b.canopy([
    { z: 4.0, w: 0.05, t: 0.02, b: 0.08, y: 0.62 }, { z: 4.6, w: 0.45, t: 0.3, b: 0.08, y: 0.64 }, { z: 5.6, w: 0.52, t: 0.44, b: 0.08, y: 0.66 },
    { z: 7.6, w: 0.52, t: 0.44, b: 0.08, y: 0.7 }, { z: 8.6, w: 0.46, t: 0.36, b: 0.08, y: 0.74 }, { z: 9.4, w: 0.25, t: 0.16, b: 0.08, y: 0.78 }, { z: 9.9, w: 0.06, t: 0.04, b: 0.08, y: 0.82 },
  ], false, [4.6, 5.3, 6.9, 7.3, 8.7], { frameR: 0.035 });
  b.wing([{ x: 0.9, y: -0.36, z: 8.5, c: 5.8, t: 0.06 }, { x: 4.2, y: -0.36, z: 11.6, c: 2.85, t: 0.05 }],
    [{ x0: 1.4, x1: 2.55, f: 0.25, role: 'flap' }, { x0: 2.6, x1: 4.1, f: 0.22, role: 'ail' }], { noTip: true });
  b.wing([{ x: 4.15, y: -0.36, z: 11.45, c: 3.05, t: 0.05 }, { x: 5.85, y: -0.0, z: 12.75, c: 1.75, t: 0.04 }], []);
  b.fin(0, 0.42, 0, [{ x: 0, y: 0, z: 13.2, c: 4.8, t: 0.045 }, { x: 2.8, y: 0, z: 17.0, c: 1.65, t: 0.035 }], { x0: 0.25, x1: 1.9, f: 0.28 }, { single: true });
  b.stab([{ x: 0.35, y: 0.28, z: 16.9, c: 2.3, t: 0.04 }, { x: 2.85, y: -0.78, z: 18.25, c: 0.95, t: 0.03 }]);
  b.nozzle(0.56, -0.32, 14.9, 16.2, 0.5, 0.46, { petals: 10 });
  b.pylon(2.6, -0.4, -0.6, 10.2, 12.0);
  b.gearLeg([0, -0.7, 5.1], 1.35, 0.3, 2);
  b.gearLeg([2.5, -0.5, 11.8], 1.4, 0.4, 1, { doorX: 0.35 });
  b.gearLeg([-2.5, -0.5, 11.8], 1.4, 0.4, 1, { doorX: -0.35 });
  b.pilot([0, 0.96, 5.3]); b.pilot([0, 1.02, 7.9]);
  // stations: 4 semi-recessed sparrows, 4 sidewinders on inner pylons, centerline
  b.hp([0.72, -0.74, 10.4], 'fus'); b.hp([-0.72, -0.74, 10.4], 'fus'); b.hp([0.72, -0.74, 13.7], 'fus'); b.hp([-0.72, -0.74, 13.7], 'fus');
  b.hp([2.33, -0.72, 11.0], 'rail'); b.hp([-2.33, -0.72, 11.0], 'rail'); b.hp([2.87, -0.72, 11.0], 'rail'); b.hp([-2.87, -0.72, 11.0], 'rail');
  b.hp([0, -1.05, 10.8], 'center', { top: -1.0 });
  for (const x of [3.6, -3.6]) b.hp([x, -0.62, 11.6], 'pylon', { top: -0.6, pyl: [-0.38, -0.62, 10.4, 12.6] });
  b.finDecal(1.5, 0.38, 0.85, 'tail', 'BT|68-0303');
  b.sideInsignia(11.6, 0.3, 0.42);
  b.wingDecal(4.9, 12.2, -0.18, 0.5);
  // nose gun fairing (F-4E)
  b.m(MK.loft([{ z: 1.2, x: 0, y: -0.42, w: 0.02, t: 0.02, b: 0.02 }, { z: 2.2, x: 0, y: -0.48, w: 0.14, t: 0.12, b: 0.12 }, { z: 4.2, x: 0, y: -0.58, w: 0.16, t: 0.14, b: 0.12 }, { z: 5.0, x: 0, y: -0.6, w: 0.05, t: 0.05, b: 0.05 }], { seg: 12, capStart: true, capEnd: true }), b.skin);
  return { eye: [0, 0.97, 5.35], gun: [0, -0.55, 1.2], len: 19.2, eye2: [0, 1.02, 7.9] };
};

MODELS.su57 = (b) => {
  b.body([
    { z: 0, w: 0.01, t: 0.01, b: 0.01, y: 0, n: 1.8, nb: 1.5 }, { z: 0.8, w: 0.28, t: 0.22, b: 0.2, y: 0, n: 1.8, nb: 1.5 }, { z: 2.2, w: 0.55, t: 0.42, b: 0.36, y: 0.02, n: 1.8, nb: 1.5 },
    { z: 3.6, w: 0.72, t: 0.55, b: 0.45, y: 0.05, n: 1.9, nb: 1.5 }, { z: 5.0, w: 0.82, t: 0.6, b: 0.48, y: 0.08, n: 2.0, nb: 1.6 }, { z: 6.5, w: 1.0, t: 0.6, b: 0.45, y: 0.08, n: 2.6, nb: 2.2 },
    { z: 8.0, w: 1.38, t: 0.55, b: 0.36, y: 0.05, n: 3.5, nb: 4 }, { z: 12, w: 1.45, t: 0.46, b: 0.3, y: 0.05, n: 4, nb: 5 }, { z: 16, w: 1.12, t: 0.36, b: 0.26, y: 0.05, n: 4 },
    { z: 18.8, w: 0.48, t: 0.25, b: 0.2, y: 0.05, n: 3 }, { z: 20.1, w: 0.14, t: 0.1, b: 0.1, y: 0.05 },
  ]);
  b.duct([
    { z: 6.7, x: 1.42, y: -0.48, w: 0.42, t: 0.44, b: 0.4, n: 6 }, { z: 9, x: 1.46, y: -0.36, w: 0.55, t: 0.5, b: 0.5, n: 4 },
    { z: 14, x: 1.45, y: -0.25, w: 0.6, t: 0.55, b: 0.55, n: 2.8 }, { z: 17.4, x: 1.42, y: -0.2, w: 0.55, t: 0.55, b: 0.55, n: 2.2 },
  ], { slant: [-0.25, 0.55, 1.2], lip: 0.07 });
  b.canopy([
    { z: 3.4, w: 0.05, t: 0.02, b: 0.08, y: 0.58 }, { z: 4.0, w: 0.42, t: 0.32, b: 0.08, y: 0.6 }, { z: 5.3, w: 0.52, t: 0.55, b: 0.08, y: 0.62 },
    { z: 6.6, w: 0.5, t: 0.5, b: 0.08, y: 0.62 }, { z: 7.6, w: 0.35, t: 0.26, b: 0.08, y: 0.62 }, { z: 8.2, w: 0.08, t: 0.04, b: 0.08, y: 0.6 },
  ], true, [6.2]);
  b.wing([{ x: 1.0, y: 0.12, z: 5.2, c: 11.8, t: 0.03 }, { x: 2.25, y: 0.12, z: 8.6, c: 8.4, t: 0.04 }, { x: 7.05, y: -0.02, z: 13.9, c: 1.55, t: 0.03 }],
    [{ x0: 2.4, x1: 4.7, f: 0.25, role: 'flaperon' }, { x0: 4.8, x1: 6.8, f: 0.27, role: 'ail' }]);
  b.stab([{ x: 2.0, y: -0.05, z: 15.9, c: 3.2, t: 0.04 }, { x: 4.6, y: -0.1, z: 18.35, c: 1.0, t: 0.03 }], 0.4);
  b.fin(1.65, 0.32, 26 * DEG, [{ x: 0, y: 0, z: 14.4, c: 3.5, t: 0.04 }, { x: 2.6, y: 0, z: 16.5, c: 1.35, t: 0.035 }], null, { allMoving: true });
  b.nozzle(1.42, -0.2, 17.3, 18.9, 0.56, 0.5, { petals: 16 });
  b.bayDoor('main', 0.05, 0.78, -0.33, 8.8, 14.0);
  b.bayDoor('side', 1.85, 2.35, -0.05, 6.8, 8.4);
  b.gearLeg([0, -0.4, 4.8], 1.55, 0.33, 2);
  b.gearLeg([1.45, -0.75, 11.8], 1.45, 0.43, 1, { doorX: 0.35 });
  b.gearLeg([-1.45, -0.75, 11.8], 1.45, 0.43, 1, { doorX: -0.35 });
  b.pilot([0, 0.95, 5.3]);
  b.hp([0.4, -0.2, 10.0], 'bay', { bay: 'main' }); b.hp([-0.4, -0.2, 10.0], 'bay', { bay: 'main' });
  b.hp([0.4, -0.2, 12.8], 'bay', { bay: 'main' }); b.hp([-0.4, -0.2, 12.8], 'bay', { bay: 'main' });
  b.hp([2.1, 0.0, 7.6], 'bay', { bay: 'side' }); b.hp([-2.1, 0.0, 7.6], 'bay', { bay: 'side' });
  b.pylon(3.7, 0.05, -0.2, 11.8, 13.6);
  b.hp([3.7, -0.38, 12.6], 'pylon', { top: -0.2 }); b.hp([-3.7, -0.38, 12.6], 'pylon', { top: -0.2 });
  b.sensorBall(0.22, 0.6, 3.25, 0.13);
  b.finDecal(1.3, 0.45, 0.75, 'star');
  b.sideNumber(4.0, -0.05, 0.32, String(50 + randi(1, 9)));
  b.wingDecal(4.8, 11.9, 0.2, 0.8);
  return { eye: [0, 0.97, 5.35], gun: [1.05, 0.32, 6.0], len: 20.1 };
};

MODELS.mig31 = (b) => {
  b.body([
    { z: 0, w: 0.01, t: 0.01, b: 0.01, y: 0 }, { z: 1.2, w: 0.42, t: 0.42, b: 0.42, y: 0 }, { z: 2.8, w: 0.7, t: 0.7, b: 0.7, y: 0 },
    { z: 4.4, w: 0.82, t: 0.8, b: 0.8, y: 0.02, n: 2.2 }, { z: 5.6, w: 0.86, t: 0.86, b: 0.82, y: 0.06, n: 2.4 }, { z: 8.0, w: 0.95, t: 0.9, b: 0.82, y: 0.08, n: 2.8 },
    { z: 10.4, w: 2.1, t: 0.92, b: 0.9, y: 0, n: 5, nb: 5 }, { z: 15, w: 2.05, t: 0.88, b: 0.88, y: 0, n: 5 }, { z: 19, w: 1.78, t: 0.8, b: 0.8, y: 0, n: 5 },
    { z: 21.0, w: 1.62, t: 0.76, b: 0.76, y: 0, n: 5 },
  ]);
  b.duct([
    { z: 7.4, x: 1.52, y: -0.08, w: 0.62, t: 0.85, b: 0.8, n: 9 }, { z: 9, x: 1.55, y: -0.05, w: 0.62, t: 0.88, b: 0.85, n: 8 },
    { z: 11, x: 1.5, y: 0, w: 0.6, t: 0.88, b: 0.88, n: 7 },
  ], { slant: [0, -0.95, 1.8], lip: 0.07 });
  b.canopy([
    { z: 4.9, w: 0.05, t: 0.02, b: 0.08, y: 0.78 }, { z: 5.5, w: 0.48, t: 0.3, b: 0.08, y: 0.8 }, { z: 6.7, w: 0.54, t: 0.42, b: 0.08, y: 0.82 },
    { z: 8.6, w: 0.52, t: 0.4, b: 0.08, y: 0.84 }, { z: 9.6, w: 0.38, t: 0.25, b: 0.08, y: 0.86 }, { z: 10.2, w: 0.08, t: 0.05, b: 0.08, y: 0.9 },
  ], false, [5.5, 6.0, 7.1, 7.45, 9.0], { frameR: 0.04 });
  b.wing([{ x: 1.6, y: 0.78, z: 11.3, c: 7.2, t: 0.04 }, { x: 2.1, y: 0.78, z: 11.6, c: 6.6, t: 0.04 }, { x: 6.73, y: 0.36, z: 15.6, c: 2.3, t: 0.03 }],
    [{ x0: 2.25, x1: 4.3, f: 0.25, role: 'flap' }, { x0: 4.4, x1: 6.4, f: 0.25, role: 'ail' }]);
  b.stab([{ x: 1.75, y: 0.0, z: 18.6, c: 3.6, t: 0.04 }, { x: 4.75, y: -0.15, z: 21.3, c: 1.4, t: 0.03 }]);
  b.fin(1.55, 0.82, 8 * DEG, [{ x: 0, y: 0, z: 15.2, c: 5.2, t: 0.04 }, { x: 3.5, y: 0, z: 19.6, c: 1.6, t: 0.035 }], { x0: 0.3, x1: 2.8, f: 0.25 });
  b.ventral(1.35, -0.82, 12 * DEG, [{ x: 0, y: 0, z: 17.5, c: 2.6, t: 0.05 }, { x: 1.0, y: 0, z: 18.8, c: 1.4, t: 0.04 }]);
  b.nozzle(0.86, 0.0, 20.8, 22.7, 0.72, 0.68, { petals: 16 });
  b.pylon(3.2, 0.62, 0.28, 13.2, 15.2); b.pylon(4.85, 0.48, 0.18, 14.6, 16.3);
  b.gearLeg([0, -0.8, 5.8], 1.55, 0.34, 2);
  b.gearLeg([1.95, -0.85, 13.6], 1.55, 0.44, 2, { doorX: 0.4, wide: 1.2 });
  b.gearLeg([-1.95, -0.85, 13.6], 1.55, 0.44, 2, { doorX: -0.4, wide: 1.2 });
  b.pilot([0, 1.12, 6.2]); b.pilot([0, 1.16, 8.4]);
  b.hp([0.72, -0.98, 12.4], 'fus'); b.hp([-0.72, -0.98, 12.4], 'fus'); b.hp([0.72, -0.98, 16.0], 'fus'); b.hp([-0.72, -0.98, 16.0], 'fus');
  b.hp([3.2, 0.06, 14.2], 'pylon', { top: 0.28 }); b.hp([-3.2, 0.06, 14.2], 'pylon', { top: 0.28 }); b.hp([4.85, -0.04, 15.4], 'pylon'); b.hp([-4.85, -0.04, 15.4], 'pylon');
  b.finDecal(1.9, 0.45, 0.8, 'star');
  b.sideNumber(3.6, 0.0, 0.42, String(randi(10, 99)));
  b.wingDecal(4.8, 16.4, 0.62, 0.8);
  return { eye: [0, 1.13, 6.2], gun: [1.72, -0.6, 12.2], len: 22.7, eye2: [0, 1.16, 8.4] };
};

MODELS.mig29 = (b) => {
  b.body([
    { z: 0, w: 0.01, t: 0.01, b: 0.01, y: -0.16 }, { z: 0.8, w: 0.25, t: 0.25, b: 0.25, y: -0.13 }, { z: 2.0, w: 0.42, t: 0.42, b: 0.42, y: -0.07 },
    { z: 3.2, w: 0.55, t: 0.55, b: 0.55, y: 0, n: 2.2 }, { z: 4.4, w: 0.62, t: 0.62, b: 0.58, y: 0.06, n: 2.4 }, { z: 6.0, w: 0.72, t: 0.66, b: 0.5, y: 0.1, n: 2.8 },
    { z: 7.6, w: 1.1, t: 0.6, b: 0.4, y: 0.1, n: 3.2, nb: 3.5 }, { z: 10, w: 1.2, t: 0.52, b: 0.35, y: 0.1, n: 3.5, nb: 4 }, { z: 13, w: 1.0, t: 0.42, b: 0.3, y: 0.05, n: 3.5 },
    { z: 15.5, w: 0.55, t: 0.3, b: 0.22, y: 0.02, n: 3 }, { z: 17.3, w: 0.15, t: 0.12, b: 0.1, y: 0.02 },
  ]);
  b.duct([
    { z: 6.0, x: 1.0, y: -0.6, w: 0.38, t: 0.36, b: 0.32, n: 7 }, { z: 7.5, x: 1.05, y: -0.55, w: 0.45, t: 0.42, b: 0.4, n: 5 },
    { z: 10, x: 1.1, y: -0.45, w: 0.52, t: 0.5, b: 0.48, n: 3.4 }, { z: 14, x: 1.05, y: -0.36, w: 0.52, t: 0.52, b: 0.5, n: 2.4 }, { z: 16.0, x: 1.0, y: -0.3, w: 0.5, t: 0.5, b: 0.5, n: 2.1 },
  ], { slant: [0, 0.75, 1.1], lip: 0.06 });
  b.part([{ z: 9.5, x: 1.62, y: 0.12, w: 0.06, t: 0.06, b: 0.06, n: 3 }, { z: 11.6, x: 1.62, y: 0.12, w: 0.17, t: 0.2, b: 0.18, n: 3 }, { z: 15.2, x: 1.62, y: 0.1, w: 0.14, t: 0.14, b: 0.12, n: 3 }, { z: 15.8, x: 1.62, y: 0.1, w: 0.04, t: 0.04, b: 0.04, n: 3 }]);
  b.canopy([
    { z: 3.6, w: 0.05, t: 0.02, b: 0.08, y: 0.6 }, { z: 4.2, w: 0.4, t: 0.3, b: 0.08, y: 0.62 }, { z: 5.2, w: 0.48, t: 0.48, b: 0.08, y: 0.64 },
    { z: 6.1, w: 0.42, t: 0.42, b: 0.08, y: 0.66 }, { z: 6.8, w: 0.25, t: 0.22, b: 0.08, y: 0.68 }, { z: 7.3, w: 0.07, t: 0.05, b: 0.08, y: 0.7 },
  ], false, [4.2, 4.65]);
  b.wing([{ x: 0.7, y: 0.12, z: 4.4, c: 10.6, t: 0.025 }, { x: 1.25, y: 0.12, z: 7.2, c: 7.4, t: 0.035 }, { x: 2.1, y: 0.1, z: 8.6, c: 5.6, t: 0.045 }, { x: 5.68, y: -0.06, z: 11.85, c: 1.3, t: 0.035 }],
    [{ x0: 2.25, x1: 3.75, f: 0.25, role: 'flap' }, { x0: 3.85, x1: 5.5, f: 0.27, role: 'ail' }]);
  b.stab([{ x: 1.58, y: -0.08, z: 14.0, c: 2.9, t: 0.04 }, { x: 3.95, y: -0.14, z: 16.2, c: 0.9, t: 0.03 }]);
  b.fin(1.62, 0.22, 6 * DEG, [{ x: 0, y: 0, z: 11.4, c: 3.3, t: 0.045 }, { x: 2.75, y: 0, z: 14.25, c: 1.2, t: 0.035 }], { x0: 0.25, x1: 2.25, f: 0.3 });
  b.nozzle(1.0, -0.3, 15.8, 17.2, 0.52, 0.47, { petals: 14 });
  b.pylon(2.55, 0.08, -0.2, 9.4, 11.2); b.pylon(3.5, 0.04, -0.2, 10.4, 12.0); b.pylon(4.4, 0.0, -0.2, 11.2, 12.6);
  b.gearLeg([0, -0.55, 4.2], 1.5, 0.3, 2);
  b.gearLeg([1.35, -0.55, 10.4], 1.5, 0.42, 1, { doorX: 0.35 });
  b.gearLeg([-1.35, -0.55, 10.4], 1.5, 0.42, 1, { doorX: -0.35 });
  b.pilot([0, 0.95, 4.9]);
  b.hp([2.55, -0.42, 10.4], 'pylon', { top: -0.2 }); b.hp([-2.55, -0.42, 10.4], 'pylon', { top: -0.2 });
  b.hp([3.5, -0.36, 11.2], 'pylon'); b.hp([-3.5, -0.36, 11.2], 'pylon');
  b.hp([4.4, -0.34, 11.9], 'pylon'); b.hp([-4.4, -0.34, 11.9], 'pylon');
  b.hp([0, -0.42, 10.6], 'center', { top: -0.4, pyl: [-0.22, -0.42, 9.4, 11.8] });
  b.sensorBall(0.18, 0.62, 3.45, 0.12);
  b.finDecal(1.35, 0.45, 0.75, 'star');
  b.sideNumber(3.4, -0.05, 0.36, String(randi(10, 99)));
  b.wingDecal(4.3, 11.6, 0.0, 0.65);
  return { eye: [0, 0.96, 4.95], gun: [-1.0, 0.25, 6.2], len: 17.3 };
};

MODELS.mig21 = (b) => {
  const secs = [
    { z: 0, x: 0, y: 0, w: 0.42, t: 0.42, b: 0.42 }, { z: 0.6, w: 0.48, t: 0.48, b: 0.48, y: 0, x: 0 }, { z: 2.0, w: 0.55, t: 0.56, b: 0.55, y: 0, x: 0 },
    { z: 3.4, w: 0.58, t: 0.6, b: 0.58, y: 0.02, x: 0 }, { z: 5.0, w: 0.62, t: 0.72, b: 0.6, y: 0.04, x: 0, n: 2.1 }, { z: 7.0, w: 0.64, t: 0.76, b: 0.62, y: 0.05, x: 0, n: 2.1 },
    { z: 9.5, w: 0.62, t: 0.66, b: 0.6, y: 0.03, x: 0 }, { z: 12, w: 0.56, t: 0.56, b: 0.56, y: 0, x: 0 }, { z: 13.6, w: 0.5, t: 0.5, b: 0.5, y: 0, x: 0 },
  ];
  b.duct(secs, { mirror: false, lip: 0.05, depth: 1.4, seg: 40 });
  b.dense = MK.densify(secs, 4);
  const coneMat = new THREE.MeshStandardMaterial({ color: 0x8e9a84, roughness: 0.5, metalness: 0.2 });
  b.m(MK.lathe([[-0.6, 0.01], [-0.25, 0.14], [0.2, 0.27], [0.7, 0.33], [1.0, 0.32]], 0, 0, 24, { capEnd: true }), coneMat);
  b.canopy([
    { z: 2.9, w: 0.05, t: 0.02, b: 0.08, y: 0.52 }, { z: 3.4, w: 0.35, t: 0.24, b: 0.08, y: 0.54 }, { z: 4.3, w: 0.4, t: 0.36, b: 0.08, y: 0.58 },
    { z: 5.3, w: 0.36, t: 0.3, b: 0.08, y: 0.63 }, { z: 5.9, w: 0.1, t: 0.07, b: 0.08, y: 0.68 },
  ], false, [3.4, 3.9, 5.25], { frameR: 0.04 });
  b.wing([{ x: 0.45, y: -0.15, z: 5.9, c: 5.8, t: 0.045 }, { x: 3.58, y: -0.25, z: 10.6, c: 0.85, t: 0.035 }],
    [{ x0: 0.75, x1: 1.9, f: 0.2, role: 'flap' }, { x0: 2.0, x1: 3.3, f: 0.22, role: 'ail' }]);
  // wing fences
  for (const s of [1, -1]) for (const fx of [1.55, 2.6]) { const st = MK.stationAt([{ x: 0.45, y: -0.15, z: 5.9, c: 5.8, t: 0.045 }, { x: 3.58, y: -0.25, z: 10.6, c: 0.85, t: 0.035 }], fx); b.m(MK.boxAt(s * fx, st.y + 0.08, st.z + 0.2, st.z + st.c * 0.85, 0.02, 0.12), b.skin, b.detail); }
  b.fin(0, 0.45, 0, [{ x: 0, y: 0, z: 9.0, c: 4.2, t: 0.045 }, { x: 2.35, y: 0, z: 12.55, c: 1.05, t: 0.035 }], { x0: 0.15, x1: 1.9, f: 0.28 }, { single: true });
  b.ventral(0, -0.52, 0, [{ x: 0, y: 0, z: 11.2, c: 1.9, t: 0.05 }, { x: 0.55, y: 0, z: 12.1, c: 1.0, t: 0.04 }], true);
  b.stab([{ x: 0.45, y: -0.08, z: 11.6, c: 2.0, t: 0.04 }, { x: 2.6, y: -0.14, z: 13.0, c: 0.8, t: 0.03 }], 0.4);
  b.nozzle(0, 0, 13.4, 14.5, 0.5, 0.46, { petals: 12, single: true });
  b.probe([0.16, 0.36, 0.4], [0.16, 0.4, -1.3], 0.03);
  b.pylon(1.45, -0.25, -0.42, 7.6, 9.2); b.pylon(2.35, -0.28, -0.45, 8.6, 10.0);
  b.gearLeg([0, -0.5, 2.8], 1.4, 0.28, 1);
  b.gearLeg([1.3, -0.4, 8.0], 1.4, 0.42, 1, { doorX: 0.3 });
  b.gearLeg([-1.3, -0.4, 8.0], 1.4, 0.42, 1, { doorX: -0.3 });
  b.pilot([0, 0.75, 4.25]);
  // gun gondola
  b.m(MK.loft([{ z: 5.4, x: 0, y: -0.6, w: 0.03, t: 0.03, b: 0.03 }, { z: 5.9, x: 0, y: -0.62, w: 0.14, t: 0.1, b: 0.12 }, { z: 7.2, x: 0, y: -0.62, w: 0.15, t: 0.1, b: 0.12 }, { z: 7.8, x: 0, y: -0.6, w: 0.04, t: 0.03, b: 0.03 }], { seg: 12, capStart: true, capEnd: true }), b.skin);
  b.hp([1.45, -0.6, 8.4], 'pylon'); b.hp([-1.45, -0.6, 8.4], 'pylon'); b.hp([2.35, -0.62, 9.3], 'pylon', { top: -0.45 }); b.hp([-2.35, -0.62, 9.3], 'pylon', { top: -0.45 });
  b.hp([0, -0.85, 7.4], 'center', { top: -0.8 });
  b.finDecal(1.0, 0.45, 0.7, 'star');
  b.sideNumber(2.0, 0.0, 0.34, String(randi(10, 99)));
  b.wingDecal(2.3, 9.4, -0.12, 0.55);
  return { eye: [0, 0.77, 4.25], gun: [0, -0.66, 5.4], len: 14.5 };
};

// Non-playable transport for escort objectives
MODELS.transport = (b) => {
  b.body([
    { z: 0, w: 0.1, t: 0.1, b: 0.1, y: 0 }, { z: 1.0, w: 1.0, t: 1.0, b: 0.9, y: 0 }, { z: 3.0, w: 1.8, t: 1.8, b: 1.7, y: 0.2 },
    { z: 6.0, w: 2.1, t: 2.1, b: 2.0, y: 0.25 }, { z: 20, w: 2.1, t: 2.1, b: 2.0, y: 0.25 }, { z: 26, w: 1.4, t: 1.5, b: 0.9, y: 0.9 }, { z: 30, w: 0.4, t: 0.5, b: 0.3, y: 1.8 },
  ]);
  b.canopy([{ z: 2.0, w: 0.1, t: 0.05, b: 0.1, y: 1.3 }, { z: 2.6, w: 1.0, t: 0.4, b: 0.1, y: 1.4 }, { z: 3.8, w: 1.2, t: 0.45, b: 0.1, y: 1.6 }, { z: 4.6, w: 0.3, t: 0.1, b: 0.1, y: 1.9 }], false, []);
  b.wing([{ x: 1.5, y: 2.1, z: 11, c: 5.2, t: 0.12 }, { x: 20, y: 1.6, z: 14.5, c: 2.2, t: 0.1 }], [{ x0: 13, x1: 18.5, f: 0.25, role: 'ail' }]);
  b.stab([{ x: 0.3, y: 7.2, z: 26.5, c: 3.0, t: 0.08 }, { x: 7, y: 7.2, z: 28.6, c: 1.4, t: 0.06 }]);
  b.fin(0, 1.8, 0, [{ x: 0, y: 0, z: 23, c: 6, t: 0.08 }, { x: 5.4, y: 0, z: 27.5, c: 2.8, t: 0.07 }], { x0: 0.5, x1: 5, f: 0.3 }, { single: true });
  for (const ex of [6.5, 11.5]) for (const s of [1, -1]) {
    b.m(MK.lathe([[9.2, 0.15], [9.6, 0.75], [10.4, 0.82], [13.5, 0.7], [14.5, 0.35]], s * ex, 0.8, 18, { capEnd: true }), b.C.metal);
    b.m(MK.boxAt(s * ex, 1.5, 11.2, 14.5, 0.2, 0.9), b.skin);
    b.nozzles.push({ pos: new V3(s * ex, 0.8, 14.5 - MK.ZC), r: 0.35, disc: null, rect: null });
  }
  b.finDecal(3.2, 0.45, 1.6, 'star');
  b.sideInsignia(17, 0.6, 1.2);
  return { eye: [0, 1.6, 3.2], gun: [0, 0, 0], len: 30 };
};

function buildAircraftModel(def, team) {
  const b = new ACB(def, team);
  const info = MODELS[def.model](b);
  b.finish();
  // FX attachment points
  b.info = info;
  // LOD: detail group visible near only
  return b;
}
