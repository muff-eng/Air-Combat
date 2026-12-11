// ---------- Procedural geometry kit for aircraft modeling ----------
// Station convention: z measured from nose tip (+ toward tail). Converted to aircraft space with Z = z - MK.ZC
// Aircraft space: forward = -Z, up = +Y, right = +X
const MK = { ZC: 0 };

// Monotone cubic interpolation of section keys
MK.densify = function (secs, sub = 4) {
  const keys = ['x', 'y', 'w', 't', 'b', 'n', 'nb'];
  const S = secs.map((s) => ({ x: 0, y: 0, n: 2, ...s }));
  S.forEach((s) => { if (s.nb === undefined) s.nb = s.n; });
  const nS = S.length, tang = {};
  for (const k of keys) {
    const m = new Array(nS).fill(0);
    for (let i = 0; i < nS; i++) {
      if (i === 0 || i === nS - 1) { m[i] = 0; continue; }
      const d0 = (S[i][k] - S[i - 1][k]) / Math.max(S[i].z - S[i - 1].z, 1e-4);
      const d1 = (S[i + 1][k] - S[i][k]) / Math.max(S[i + 1].z - S[i].z, 1e-4);
      if (d0 * d1 <= 0) m[i] = 0; else { m[i] = (d0 + d1) / 2; const lim = 3 * Math.min(Math.abs(d0), Math.abs(d1)); m[i] = Math.sign(m[i]) * Math.min(Math.abs(m[i]), lim); }
    }
    // end tangents: secant
    if (nS > 1) { m[0] = (S[1][k] - S[0][k]) / Math.max(S[1].z - S[0].z, 1e-4); m[nS - 1] = (S[nS - 1][k] - S[nS - 2][k]) / Math.max(S[nS - 1].z - S[nS - 2].z, 1e-4); }
    tang[k] = m;
  }
  const out = [];
  for (let i = 0; i < nS - 1; i++) {
    const a = S[i], b = S[i + 1], h = b.z - a.z;
    const steps = a.sub !== undefined ? a.sub : sub;
    for (let s = 0; s < steps; s++) {
      const t = s / steps, t2 = t * t, t3 = t2 * t;
      const h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
      const o = { z: a.z + h * t };
      for (const k of keys) o[k] = h00 * a[k] + h10 * h * tang[k][i] + h01 * b[k] + h11 * h * tang[k][i + 1];
      o.w = Math.max(o.w, 0); o.t = Math.max(o.t, 0); o.b = Math.max(o.b, 0);
      out.push(o);
    }
  }
  out.push({ ...S[nS - 1] });
  return out;
};

MK.sp = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
// Superellipse ring point
MK.ringPt = function (s, th) {
  const c = Math.cos(th), sn = Math.sin(th);
  const n = sn >= 0 ? s.n : s.nb;
  const e = 2 / n;
  return [s.x + s.w * MK.sp(c, e), s.y + (sn >= 0 ? s.t : s.b) * MK.sp(sn, e)];
};
MK.sectionAt = function (dense, z) {
  if (z <= dense[0].z) return dense[0];
  for (let i = 0; i < dense.length - 1; i++) {
    const a = dense[i], b = dense[i + 1];
    if (z >= a.z && z <= b.z) { const t = (z - a.z) / Math.max(b.z - a.z, 1e-5); const o = { z }; for (const k of ['x', 'y', 'w', 't', 'b', 'n', 'nb']) o[k] = lerp(a[k], b[k], t); return o; }
  }
  return dense[dense.length - 1];
};

// Build geometry from rings: rings = array of arrays of [x,y,z] (aircraft space). Closed around.
MK.fromRings = function (rings, opts = {}) {
  const N = rings[0].length, M = rings.length;
  const pos = [], idx = [];
  for (const r of rings) for (const p of r) pos.push(p[0], p[1], p[2]);
  for (let i = 0; i < M - 1; i++) {
    for (let j = 0; j < N; j++) {
      if (opts.open && j === N - 1) continue;
      const j2 = (j + 1) % N;
      const a = i * N + j, c = i * N + j2, b = (i + 1) * N + j, d = (i + 1) * N + j2;
      idx.push(a, c, b, c, d, b);
    }
  }
  const capRing = (ring, back) => {
    const base = pos.length / 3; let cx = 0, cy = 0, cz = 0;
    for (const p of ring) { cx += p[0]; cy += p[1]; cz += p[2]; pos.push(p[0], p[1], p[2]); }
    pos.push(cx / N, cy / N, cz / N); const ci = base + N;
    for (let j = 0; j < N; j++) { const j2 = (j + 1) % N; if (back) idx.push(ci, base + j, base + j2); else idx.push(ci, base + j2, base + j); }
  };
  if (opts.capStart) capRing(rings[0], false);
  if (opts.capEnd) capRing(rings[M - 1], true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  MK.fixWinding(g);
  g.computeVertexNormals();
  return g;
};
// Ensure outward-facing triangles (positive signed volume)
MK.fixWinding = function (g) {
  const p = g.attributes.position.array, id = g.index.array; let vol = 0;
  for (let i = 0; i < id.length; i += 3) {
    const a = id[i] * 3, b = id[i + 1] * 3, c = id[i + 2] * 3;
    vol += p[a] * (p[b + 1] * p[c + 2] - p[b + 2] * p[c + 1]) - p[a + 1] * (p[b] * p[c + 2] - p[b + 2] * p[c]) + p[a + 2] * (p[b] * p[c + 1] - p[b + 1] * p[c]);
  }
  // signed volume relative to origin is only meaningful for closed-ish shapes: compute around centroid instead
  if (vol < 0) { for (let i = 0; i < id.length; i += 3) { const t = id[i + 1]; id[i + 1] = id[i + 2]; id[i + 2] = t; } }
};
MK.centerVolumeFix = function (g) {
  // recompute signed volume relative to bbox center for robustness
  g.computeBoundingBox(); const c = new V3(); g.boundingBox.getCenter(c);
  const p = g.attributes.position.array, id = g.index.array; let vol = 0;
  for (let i = 0; i < id.length; i += 3) {
    const a = id[i] * 3, b = id[i + 1] * 3, cc = id[i + 2] * 3;
    const ax = p[a] - c.x, ay = p[a + 1] - c.y, az = p[a + 2] - c.z, bx = p[b] - c.x, by = p[b + 1] - c.y, bz = p[b + 2] - c.z, cx = p[cc] - c.x, cy = p[cc + 1] - c.y, cz = p[cc + 2] - c.z;
    vol += ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx);
  }
  if (vol < 0) { for (let i = 0; i < id.length; i += 3) { const t = id[i + 1]; id[i + 1] = id[i + 2]; id[i + 2] = t; } g.computeVertexNormals(); }
  return g;
};

// Superellipse loft. secs: [{z,w,t,b,y,x,n,nb}]
MK.loft = function (secs, opts = {}) {
  const N = opts.seg || 32, dense = MK.densify(secs, opts.sub || 4);
  const rings = dense.map((s) => {
    const r = [];
    for (let j = 0; j < N; j++) { const th = -Math.PI / 2 + (j / N) * Math.PI * 2; const [x, y] = MK.ringPt(s, th); r.push([x, y, s.z - MK.ZC]); }
    return r;
  });
  const g = MK.fromRings(rings, opts);
  MK.centerVolumeFix(g);
  g.userData.dense = dense;
  return g;
};
// mirror a geometry across X=0 (returns new geometry with fixed winding)
MK.mirrorX = function (g) {
  const m = g.clone(); const p = m.attributes.position.array;
  for (let i = 0; i < p.length; i += 3) p[i] = -p[i];
  const id = m.index.array; for (let i = 0; i < id.length; i += 3) { const t = id[i + 1]; id[i + 1] = id[i + 2]; id[i + 2] = t; }
  m.attributes.position.needsUpdate = true; m.computeVertexNormals();
  return m;
};

// ---------- Airfoils ----------
MK.foilPts = function (type, n = 9) {
  // returns [[xc, yUpperFactor]] where y is half-thickness normalized by max (t*c/2 -> scaled later)
  const pts = [];
  for (let i = 0; i < n; i++) {
    const b = i / (n - 1), x = 0.5 * (1 - Math.cos(b * Math.PI));
    let y;
    if (type === 'naca') y = 5 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1036 * x * x * x * x) / 0.5; // normalized ~1 at max
    else if (type === 'wedge') y = (x < 0.08 ? Math.sqrt(x / 0.08) : 1) * (1 - x) / 0.92;
    else y = 4 * x * (1 - x); // biconvex (sharp LE)
    pts.push([x, Math.max(y, 0)]);
  }
  return pts;
};
MK.stationAt = function (st, x) {
  if (x <= st[0].x) return { ...st[0] };
  for (let i = 0; i < st.length - 1; i++) {
    const a = st[i], b = st[i + 1];
    if (x >= a.x && x <= b.x) { const t = (x - a.x) / Math.max(b.x - a.x, 1e-6); return { x, y: lerp(a.y, b.y, t), z: lerp(a.z, b.z, t), c: lerp(a.c, b.c, t), t: lerp(a.t, b.t, t) }; }
  }
  return { ...st[st.length - 1] };
};
// airfoil ring for one station: chord from zle to zle+c; half thickness = t*c/2; offsetFrac trims chord start (for surfaces)
MK.foilRing = function (s, foil, map, chordFrom = 0, chordTo = 1, thickOverride) {
  const fp = MK.foilPts(foil), ring = [];
  const c = s.c * (chordTo - chordFrom), z0 = s.z + s.c * chordFrom;
  const ht = thickOverride !== undefined ? thickOverride : s.t * s.c * 0.5;
  // upper: TE -> LE, lower: LE -> TE (skip duplicates)
  for (let i = fp.length - 1; i >= 0; i--) ring.push(map(s.x, s.y + fp[i][1] * ht, z0 + fp[i][0] * c));
  for (let i = 1; i < fp.length - 1; i++) ring.push(map(s.x, s.y - fp[i][1] * ht, z0 + fp[i][0] * c));
  return ring;
};
MK.mapWing = (side) => (x, y, z) => [x * side, y, z - MK.ZC];
MK.mapFin = (rx, ry, cant, side) => {
  const sc = Math.sin(cant), cc = Math.cos(cant);
  // local x = height along fin, local y = thickness offset
  return (h, th, z) => [rx + side * (h * sc) + th * cc * side, ry + h * cc - th * sc, z - MK.ZC];
};

// Wing panel with control surfaces cut from trailing edge.
// st: [{x,y,z,c,t}] (x span local, z = LE station). surf: [{x0,x1,f,role,name}]
MK.wing = function (st, opts = {}) {
  const map = opts.map || MK.mapWing(1), foil = opts.foil || 'naca', surf = opts.surf || [];
  const xs = new Set(st.map((s) => s.x)); surf.forEach((s) => { xs.add(s.x0); xs.add(s.x1); });
  const X = [...xs].sort((a, b) => a - b);
  const cfAt = (xm) => { for (const s of surf) if (xm > s.x0 && xm < s.x1) return s.f; return 0; };
  const rings = [];
  for (let i = 0; i < X.length; i++) {
    const s = MK.stationAt(st, X[i]);
    const left = i > 0 ? cfAt((X[i - 1] + X[i]) / 2) : null, right = i < X.length - 1 ? cfAt((X[i] + X[i + 1]) / 2) : null;
    const cfs = [];
    if (left !== null) cfs.push(left);
    if (right !== null && right !== left) cfs.push(right);
    if (!cfs.length) cfs.push(0);
    for (const cf of cfs) {
      const s2 = { ...s, c: s.c * (1 - cf) };
      const fp = MK.foilPts(foil), ht0 = s.t * s.c * 0.5;
      // keep original thickness distribution scaled by original chord
      const ring = [];
      for (let k = fp.length - 1; k >= 0; k--) { const xc = fp[k][0] * (1 - cf); ring.push(map(s.x, s.y + MK.thickAt(foil, xc) * ht0, s.z + xc * s.c)); }
      for (let k = 1; k < fp.length - 1; k++) { const xc = fp[k][0] * (1 - cf); ring.push(map(s.x, s.y - MK.thickAt(foil, xc) * ht0, s.z + xc * s.c)); }
      rings.push(ring);
    }
  }
  const geo = MK.fromRings(rings, { capStart: !!opts.capRoot, capEnd: opts.capTip !== false });
  MK.centerVolumeFix(geo);
  const surfaces = surf.map((sf) => {
    const ss = [MK.stationAt(st, sf.x0), ...st.filter((s) => s.x > sf.x0 && s.x < sf.x1), MK.stationAt(st, sf.x1)];
    const rs = ss.map((s) => { const ht = MK.thickAt(foil, 1 - sf.f) * s.t * s.c * 0.5 * 0.96; return MK.foilRing({ ...s, x: s.x }, 'wedge', map, 1 - sf.f + 0.006, 1, ht); });
    const g = MK.fromRings(rs, { capStart: true, capEnd: true }); MK.centerVolumeFix(g);
    const a = ss[0], b = ss[ss.length - 1];
    const A = new V3(...map(a.x, a.y, a.z + a.c * (1 - sf.f))), B = new V3(...map(b.x, b.y, b.z + b.c * (1 - sf.f)));
    return { geo: g, A, B, role: sf.role, name: sf.name, f: sf.f };
  });
  return { geo, surfaces };
};
MK.thickAt = function (foil, x) {
  x = clamp(x, 0, 1);
  if (foil === 'naca') return 5 * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1036 * x * x * x * x) / 0.5;
  if (foil === 'wedge') return (x < 0.08 ? Math.sqrt(x / 0.08) : 1) * (1 - x) / 0.92;
  return 4 * x * (1 - x);
};

// A movable surface pivot: geometry in aircraft coords; hinge A->B
MK.pivot = function (geo, A, B, mat, parentOffset) {
  const axis = new V3().subVectors(B, A).normalize();
  const q = new QT().setFromUnitVectors(new V3(1, 0, 0), axis);
  const qi = q.clone().invert();
  MK.addApos(geo);
  geo.translate(-A.x, -A.y, -A.z);
  geo.applyQuaternion(qi);
  geo.computeVertexNormals();
  const pv = new THREE.Object3D();
  pv.position.copy(A); if (parentOffset) pv.position.sub(parentOffset);
  pv.quaternion.copy(q);
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true;
  pv.add(mesh);
  // centroid test for sign
  geo.computeBoundingBox(); const cen = new V3(); geo.boundingBox.getCenter(cen);
  const p0 = cen.clone().applyQuaternion(q);
  const p1 = cen.clone().applyQuaternion(new QT().setFromAxisAngle(new V3(1, 0, 0), 0.1)).applyQuaternion(q);
  pv.userData = { baseQ: q.clone(), d: p1.sub(p0) };
  return pv;
};
MK.addApos = function (g) {
  if (!g.attributes.apos) g.setAttribute('apos', g.attributes.position.clone());
  return g;
};

// Revolved shape (for nozzles, missiles, cones): profile [[z, r]] along Z axis around center (cx, cy); z station coords
MK.lathe = function (profile, cx, cy, seg = 24, opts = {}) {
  const rings = profile.map(([z, r, ry]) => {
    const ring = [];
    for (let j = 0; j < seg; j++) {
      const th = (j / seg) * Math.PI * 2;
      const mod = opts.petals ? 1 + opts.petals[1] * Math.cos(th * opts.petals[0]) : 1;
      ring.push([cx + Math.cos(th) * r * mod, cy + Math.sin(th) * (ry !== undefined ? ry : r) * mod, z - MK.ZC]);
    }
    return ring;
  });
  const g = MK.fromRings(rings, opts);
  if (opts.inward) { const id = g.index.array; for (let i = 0; i < id.length; i += 3) { const t = id[i + 1]; id[i + 1] = id[i + 2]; id[i + 2] = t; } g.computeVertexNormals(); }
  else MK.centerVolumeFix(g);
  return g;
};

// Intake/duct: outer skin loft + inner dark lining + lip. secs superellipse with x offset.
MK.duct = function (secs, opts = {}) {
  const N = opts.seg || 24;
  const outer = MK.loft(secs, { seg: N, sub: 3, capEnd: true });
  const s0 = secs[0], k = opts.lip || 0.1, depth = opts.depth || 1.6;
  const inSecs = [
    { ...s0, w: Math.max(s0.w - k, 0.02), t: Math.max(s0.t - k, 0.02), b: Math.max(s0.b - k, 0.02), z: s0.z + 0.04 },
    { ...s0, w: Math.max(s0.w - k * 1.4, 0.02), t: Math.max(s0.t - k * 1.4, 0.02), b: Math.max(s0.b - k * 1.4, 0.02), z: s0.z + depth },
  ];
  const ringsIn = inSecs.map((s) => { const r = []; for (let j = 0; j < N; j++) { const th = -Math.PI / 2 + (j / N) * Math.PI * 2; const [x, y] = MK.ringPt({ n: 2, nb: s.n || 2, x: 0, y: 0, ...s }, th); r.push([x, y, s.z - MK.ZC]); } return r; });
  const inner = MK.fromRings(ringsIn, { capEnd: true });
  // flip to face inward
  { const id = inner.index.array; for (let i = 0; i < id.length; i += 3) { const t = id[i + 1]; id[i + 1] = id[i + 2]; id[i + 2] = t; } inner.computeVertexNormals(); }
  const ringOut = []; for (let j = 0; j < N; j++) { const th = -Math.PI / 2 + (j / N) * Math.PI * 2; const [x, y] = MK.ringPt({ x: 0, y: 0, n: 2, ...s0, nb: s0.nb || s0.n || 2 }, th); ringOut.push([x, y, s0.z - MK.ZC]); }
  const lip = MK.fromRings([ringOut, ringsIn[0]], {});
  // lip faces forward (-Z)
  lip.computeBoundingBox();
  { const p = lip.attributes.position.array, id = lip.index.array; const a = id[0] * 3, b = id[1] * 3, c = id[2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const nz = ux * vy - uy * vx; if (nz > 0) { for (let i = 0; i < id.length; i += 3) { const t = id[i + 1]; id[i + 1] = id[i + 2]; id[i + 2] = t; } } lip.computeVertexNormals(); }
  return { outer, inner, lip };
};

// Tube along points (frames, struts)
MK.tube = function (pts, r, seg = 6, closed = false) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new V3(p[0], p[1], p[2] - MK.ZC)), closed);
  return new THREE.TubeGeometry(curve, Math.max(pts.length * 4, 8), r, seg, closed);
};
MK.cyl = function (a, b, r0, r1, seg = 10) {
  const A = new V3(a[0], a[1], a[2] - MK.ZC), B = new V3(b[0], b[1], b[2] - MK.ZC);
  const len = A.distanceTo(B);
  const g = new THREE.CylinderGeometry(r1 === undefined ? r0 : r1, r0, len, seg);
  const q = new QT().setFromUnitVectors(new V3(0, 1, 0), B.clone().sub(A).normalize());
  g.applyQuaternion(q); const m = A.clone().add(B).multiplyScalar(0.5); g.translate(m.x, m.y, m.z);
  return g;
};
MK.boxAt = function (cx, cy, z0, z1, w, h, taper = 1) {
  const g = new THREE.BoxGeometry(w, h, z1 - z0);
  if (taper !== 1) { const p = g.attributes.position.array; for (let i = 0; i < p.length; i += 3) if (p[i + 2] < 0) { p[i] *= taper; p[i + 1] *= taper; } }
  g.translate(cx, cy, (z0 + z1) / 2 - MK.ZC);
  g.computeVertexNormals();
  return g;
};

// ---------- Missile model ----------
MK.missileCache = {};
MK.missileGeos = function (key) {
  if (MK.missileCache[key]) return MK.missileCache[key];
  const sp = MISSILE_MODELS[key], L = sp.L, r = sp.d / 2;
  const save = MK.ZC; MK.ZC = L / 2;
  const noseL = sp.nose === 'dome' ? r * 1.3 : L * 0.16;
  const prof = [];
  const nN = 7;
  for (let i = 0; i <= nN; i++) { const t = i / nN; const z = noseL * t; const rr = sp.nose === 'dome' ? r * Math.sqrt(Math.max(0, 1 - (1 - t) * (1 - t))) : r * Math.pow(t, 0.62); prof.push([z, Math.max(rr, 0.004)]); }
  prof.push([L * 0.97, r], [L, r * 0.82]);
  const body = MK.lathe(prof, 0, 0, 14, { capEnd: true });
  const fins = [];
  const addFins = (f, rot45) => {
    const zc = L * f.at;
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2 + (rot45 ? Math.PI / 4 : 0);
      if (f.grid) {
        const g = new THREE.BoxGeometry(f.span, 0.012, f.ch); // lattice fins edge-on look
        const g2 = new THREE.BoxGeometry(0.012, f.span * 0.25, f.ch);
        g.translate(r + f.span / 2, 0, zc - MK.ZC); g2.translate(r + f.span * 0.98, 0, zc - MK.ZC);
        const m = new THREE.Matrix4().makeRotationZ(a); g.applyMatrix4(m); g2.applyMatrix4(m); fins.push(g, g2);
      } else {
        const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(f.span, f.ch * 0.45); sh.lineTo(f.span, f.ch * 0.85); sh.lineTo(0, f.ch); sh.lineTo(0, 0);
        const g = new THREE.ExtrudeGeometry(sh, { depth: 0.008, bevelEnabled: false });
        g.translate(r * 0.95, 0, -0.004);
        // shape XY -> fin plane: x radial, y along z
        const m = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1);
        g.applyMatrix4(m); g.translate(0, 0, zc - f.ch / 2 - MK.ZC);
        g.applyMatrix4(new THREE.Matrix4().makeRotationZ(a));
        fins.push(g);
      }
    }
  };
  sp.fins.forEach((f, i) => addFins(f, false));
  if (sp.canard) addFins(sp.canard, false);
  const finGeo = THREE.BufferGeometryUtils ? null : null;
  const merged = MK.merge(fins);
  const band = MK.lathe([[L * 0.2, r * 1.004], [L * 0.24, r * 1.004]], 0, 0, 14, { open: false });
  MK.ZC = save;
  return (MK.missileCache[key] = { body, fins: merged, band, L, r });
};
MK.missileMats = null;
MK.missileMesh = function (key) {
  if (!MK.missileMats) {
    MK.missileMats = {
      body: new THREE.MeshStandardMaterial({ color: 0xdfe1dc, roughness: 0.45, metalness: 0.1 }),
      fin: new THREE.MeshStandardMaterial({ color: 0xc9ccc7, roughness: 0.5, metalness: 0.15 }),
      band: new THREE.MeshStandardMaterial({ color: 0x8a6a2a, roughness: 0.6 }),
    };
  }
  const gm = MK.missileGeos(key), sp = MISSILE_MODELS[key];
  const g = new THREE.Group();
  let bm = MK.missileMats.body; if (sp.col !== 0xdfe1dc) { bm = MK.missileMats['b' + sp.col] || (MK.missileMats['b' + sp.col] = new THREE.MeshStandardMaterial({ color: sp.col, roughness: 0.42, metalness: 0.1 })); }
  const b = new THREE.Mesh(gm.body, bm), f = new THREE.Mesh(gm.fins, MK.missileMats.fin), bd = new THREE.Mesh(gm.band, MK.missileMats.band);
  b.castShadow = f.castShadow = true;
  g.add(b, f, bd);
  return g;
};

// Merge simple geometries (position/normal only, indexed or not)
MK.merge = function (geos) {
  let total = 0; const parts = [];
  for (let g of geos) { if (g.index) g = g.toNonIndexed(); if (!g.attributes.normal) g.computeVertexNormals(); parts.push(g); total += g.attributes.position.count; }
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3); let o = 0;
  const hasApos = parts.every((g) => g.attributes.apos);
  const ap = hasApos ? new Float32Array(total * 3) : null;
  for (const g of parts) { pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); if (ap) ap.set(g.attributes.apos.array, o * 3); o += g.attributes.position.count; }
  const m = new THREE.BufferGeometry();
  m.setAttribute('position', new THREE.BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  if (ap) m.setAttribute('apos', new THREE.BufferAttribute(ap, 3));
  return m;
};

// Landing gear leg: top attach point, length, wheel radius, nWheels, side tilt
MK.gearLeg = function (top, len, wr, nW, mats, opts = {}) {
  const grp = new THREE.Group();
  const T = new V3(top[0], top[1], top[2] - MK.ZC);
  grp.position.copy(T);
  const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06 * (opts.thick || 1), 0.07 * (opts.thick || 1), len, 8), mats.gear);
  strut.position.y = -len / 2; grp.add(strut);
  const oleo = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, len * 0.35, 8), mats.chrome); oleo.position.y = -len * 0.82; grp.add(oleo);
  const wg = new THREE.CylinderGeometry(wr, wr, 0.18 * (opts.wide || 1), 18); wg.rotateZ(Math.PI / 2);
  const hub = new THREE.CylinderGeometry(wr * 0.55, wr * 0.55, 0.2 * (opts.wide || 1), 12); hub.rotateZ(Math.PI / 2);
  for (let i = 0; i < nW; i++) {
    const off = nW === 1 ? 0 : (i - 0.5) * 0.26 * (opts.wide || 1);
    const w = new THREE.Mesh(wg, mats.tire); w.position.set(off + (opts.wheelOff || 0), -len, 0); grp.add(w);
    const h = new THREE.Mesh(hub, mats.gear); h.position.copy(w.position); grp.add(h);
  }
  // door panel
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.03, len * 0.8, opts.door || 0.9), mats.door); door.position.set(opts.doorX || 0.3, -len * 0.4, 0); grp.add(door);
  grp.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  grp.userData.retract = opts.retract || [1, 0, 0]; // axis
  grp.userData.dir = opts.dir || 1;
  return grp;
};

// Drop tank / gun pod meshes (axis along -Z, top of store at y = 0)
MK.storeCache = {};
MK.storeMesh = function (w) {
  let c = MK.storeCache[w.id];
  if (!c) {
    const L = w.L, r = w.d / 2, pts = [];
    if (w.pod) {
      pts.push([0.01, L / 2 - 0.02], [r * 0.82, L / 2 - 0.02], [r * 0.96, L / 2 - 0.08], [r, L / 2 - 0.2], [r, -L / 2 + 0.3], [r * 0.86, -L / 2 + 0.05], [r * 0.4, -L / 2], [0.01, -L / 2]);
    } else if (w.type === 'gunpod') {
      pts.push([0.02, L / 2 + 0.25], [0.05, L / 2 + 0.25], [0.06, L / 2 - 0.02], [r * 0.7, L / 2 - 0.1], [r, L / 2 - 0.5], [r, -L / 2 + 0.3], [r * 0.7, -L / 2], [0.01, -L / 2]);
    } else {
      const N = 9; for (let i = 0; i <= N; i++) { const t = i / N; pts.push([Math.max(0.01, r * Math.sqrt(1 - Math.pow(1 - t, 2.2))), L / 2 - t * L * 0.32]); }
      pts.push([r, -L / 2 + L * 0.3]); pts.push([r * 0.72, -L / 2 + L * 0.1]); pts.push([r * 0.28, -L / 2]); pts.push([0.01, -L / 2]);
    }
    const geo = new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 20); geo.rotateX(-Math.PI / 2);
    const fins = [];
    if (w.fins) for (let i = 0; i < w.fins; i++) { const f = new THREE.BoxGeometry(0.02, r * 0.9, L * 0.14); f.translate(0, r * 0.95, L / 2 - L * 0.1); f.rotateZ(Math.PI + (i - 1) * (Math.PI * 2 / 3)); fins.push(f); }
    const mat = new THREE.MeshStandardMaterial({ color: w.pod ? (w.id === 'LAU-61' ? 0x5a6248 : 0x8a9086) : w.type === 'gunpod' ? 0x6b7064 : w.col, roughness: 0.55, metalness: 0.25 });
    let face = null;
    if (w.pod) { face = new THREE.CircleGeometry(r * 0.8, 18); face.rotateY(Math.PI); face.translate(0, 0, -L / 2 + 0.017); }
    c = MK.storeCache[w.id] = { geo, fin: fins.length ? MK.merge(fins) : null, mat, face };
  }
  const g = new THREE.Group(), m = new THREE.Mesh(c.geo, c.mat); m.position.y = -w.d / 2; m.castShadow = true; g.add(m);
  if (c.fin) { const f = new THREE.Mesh(c.fin, c.mat); f.position.y = -w.d / 2; f.castShadow = true; g.add(f); }
  if (c.face) { const f = new THREE.Mesh(c.face, MK.podFaceMat || (MK.podFaceMat = new THREE.MeshStandardMaterial({ color: 0x1a1c18, roughness: 0.9 }))); f.position.y = -w.d / 2; g.add(f); }
  return g;
};
