// ---------- Visual effects: particles, ribbon trails, flames, tracers ----------
const FX = {};

FX.smokeTex = () => MAT.canvasTex(128, 128, (g) => {
  const r = mulberry32(21);
  for (let i = 0; i < 40; i++) {
    const a = r() * 6.28, d = r() * 26, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, rad = 18 + r() * 26;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(255,255,255,0.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }
}, 'smokeP');
FX.glowTex = () => MAT.canvasTex(64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
}, 'glowP');

class Particles {
  constructor(max, additive, tex, fogDef) {
    this.max = max; this.n = 0; this.additive = additive;
    const F = (k) => new Float32Array(max * k);
    this.p = F(3); this.v = F(3); this.life = F(1); this.ml = F(1); this.s0 = F(1); this.s1 = F(1); this.rot = F(1); this.rv = F(1);
    this.c0 = F(3); this.c1 = F(3); this.a0 = F(1); this.drag = F(1); this.grav = F(1);
    this.iPos = F(3); this.iDat = F(4); this.iCol = F(3);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.aPos = new THREE.InstancedBufferAttribute(this.iPos, 3).setUsage(THREE.DynamicDrawUsage);
    this.aDat = new THREE.InstancedBufferAttribute(this.iDat, 4).setUsage(THREE.DynamicDrawUsage);
    this.aCol = new THREE.InstancedBufferAttribute(this.iCol, 3).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', this.aPos); g.setAttribute('iDat', this.aDat); g.setAttribute('iCol', this.aCol); g.instanceCount = 0;
    this.uni = { uTex: { value: tex }, uFogA: { value: fogDef.fogA }, uFogB: { value: fogDef.fogB }, uFogCol: { value: new THREE.Color(fogDef.fogCol) }, uSun: { value: new V3(0, 1, 0) } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uni, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute vec3 iPos; attribute vec4 iDat; attribute vec3 iCol; varying vec2 vUv; varying vec4 vC; varying float vFog;
#include <common>
#include <logdepthbuf_pars_vertex>
${FOG_GLSL}
uniform float uFogA, uFogB;
void main(){ vec4 mv = viewMatrix * vec4(iPos, 1.0); float r = iDat.y; vec2 cs = vec2(cos(r), sin(r));
  vec2 p = vec2(position.x * cs.x - position.y * cs.y, position.x * cs.y + position.y * cs.x); mv.xy += p * iDat.x;
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
  vUv = position.xy + 0.5; vC = vec4(iCol, iDat.z); vFog = heightFogC(iPos, uFogA, uFogB) * ${additive ? '1.0' : '1.0'}; }`,
      fragmentShader: `uniform sampler2D uTex; uniform vec3 uFogCol; varying vec2 vUv; varying vec4 vC; varying float vFog;
#include <common>
#include <logdepthbuf_pars_fragment>
void main(){
  #include <logdepthbuf_fragment>
  vec4 t = texture2D(uTex, vUv); float a = t.r * vC.a;
  ${additive ? 'gl_FragColor = vec4(vC.rgb * a * (1.0 - vFog), 1.0);' : 'if (a < 0.004) discard; gl_FragColor = vec4(mix(vC.rgb, uFogCol, vFog), a);'}
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`,
    });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = additive ? 8 : 6;
    this.geo = g;
  }
  emit(o) {
    if (this.n >= this.max) return;
    const i = this.n++, i3 = i * 3;
    this.p[i3] = o.p.x; this.p[i3 + 1] = o.p.y; this.p[i3 + 2] = o.p.z;
    const v = o.v || _v4.set(0, 0, 0); this.v[i3] = v.x; this.v[i3 + 1] = v.y; this.v[i3 + 2] = v.z;
    this.life[i] = 0; this.ml[i] = o.life || 1; this.s0[i] = o.s0 || 1; this.s1[i] = o.s1 ?? this.s0[i];
    this.rot[i] = o.rot ?? Math.random() * 6.28; this.rv[i] = o.rv ?? (Math.random() - 0.5) * 0.6;
    const c0 = o.c0 || [1, 1, 1], c1 = o.c1 || c0;
    this.c0[i3] = c0[0]; this.c0[i3 + 1] = c0[1]; this.c0[i3 + 2] = c0[2]; this.c1[i3] = c1[0]; this.c1[i3 + 1] = c1[1]; this.c1[i3 + 2] = c1[2];
    this.a0[i] = o.a ?? 1; this.drag[i] = o.drag ?? 0; this.grav[i] = o.g ?? 0;
  }
  update(dt) {
    let w = 0;
    for (let i = 0; i < this.n; i++) {
      const l = this.life[i] + dt; if (l >= this.ml[i]) continue;
      const i3 = i * 3, dr = Math.exp(-this.drag[i] * dt);
      let vx = this.v[i3] * dr, vy = this.v[i3 + 1] * dr - this.grav[i] * dt, vz = this.v[i3 + 2] * dr;
      const px = this.p[i3] + vx * dt, py = this.p[i3 + 1] + vy * dt, pz = this.p[i3 + 2] + vz * dt;
      if (w !== i) this.copy(i, w);
      const w3 = w * 3;
      this.p[w3] = px; this.p[w3 + 1] = py; this.p[w3 + 2] = pz; this.v[w3] = vx; this.v[w3 + 1] = vy; this.v[w3 + 2] = vz;
      this.life[w] = l; this.rot[w] += this.rv[w] * dt;
      const t = l / this.ml[w];
      this.iPos[w3] = px; this.iPos[w3 + 1] = py; this.iPos[w3 + 2] = pz;
      this.iDat[w * 4] = lerp(this.s0[w], this.s1[w], Math.sqrt(t)); this.iDat[w * 4 + 1] = this.rot[w];
      this.iDat[w * 4 + 2] = this.a0[w] * (this.additive ? (1 - t) * (1 - t) : Math.min(1, t * 8) * (1 - t));
      this.iCol[w3] = lerp(this.c0[w3], this.c1[w3], t); this.iCol[w3 + 1] = lerp(this.c0[w3 + 1], this.c1[w3 + 1], t); this.iCol[w3 + 2] = lerp(this.c0[w3 + 2], this.c1[w3 + 2], t);
      w++;
    }
    this.n = w; this.geo.instanceCount = w;
    this.aPos.needsUpdate = this.aDat.needsUpdate = this.aCol.needsUpdate = true;
  }
  copy(a, b) {
    const a3 = a * 3, b3 = b * 3;
    for (const arr of [this.p, this.v, this.c0, this.c1]) { arr[b3] = arr[a3]; arr[b3 + 1] = arr[a3 + 1]; arr[b3 + 2] = arr[a3 + 2]; }
    for (const arr of [this.life, this.ml, this.s0, this.s1, this.rot, this.rv, this.a0, this.drag, this.grav]) arr[b] = arr[a];
  }
  clear() { this.n = 0; this.geo.instanceCount = 0; }
}

// Ribbon trail (camera-facing strip)
class Trail {
  constructor(sys, o) {
    this.sys = sys; this.max = o.max || 200; this.minDist = o.minDist || 8; this.life = o.life || 8;
    this.w0 = o.w0 || 1; this.grow = o.grow || 0.5; this.alpha = o.alpha ?? 0.5; this.col = o.col || [1, 1, 1];
    this.pts = []; this.emitting = true; this.dead = false; this.head = null;
    const N = this.max;
    this.aP = new Float32Array(N * 2 * 3); this.aT = new Float32Array(N * 2 * 3); this.aS = new Float32Array(N * 2 * 3);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.aP, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aTan', new THREE.BufferAttribute(this.aT, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aS', new THREE.BufferAttribute(this.aS, 3).setUsage(THREE.DynamicDrawUsage));
    const idx = []; for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    g.setIndex(idx); g.setDrawRange(0, 0);
    this.geo = g;
    this.mesh = new THREE.Mesh(g, sys.mat(o.additive)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 7;
    this.mesh.onBeforeRender = () => { this.mesh.material.uniforms.uCol.value.setRGB(...this.col); };
    this.mesh.material = this.mesh.material.clone(); this.mesh.material.uniforms.uCol = { value: new THREE.Color(...this.col) };
    sys.group.add(this.mesh);
  }
  push(p, t, a = 1) {
    const last = this.pts[this.pts.length - 1];
    if (!last || last.p.distanceToSquared(p) > this.minDist * this.minDist) {
      if (this.pts.length >= this.max) this.pts.shift();
      this.pts.push({ p: p.clone(), t, a });
    }
    this.head = { p: p.clone(), t, a };
  }
  stop() { this.emitting = false; this.head = null; }
  update(now) {
    while (this.pts.length && now - this.pts[0].t > this.life) this.pts.shift();
    const P = this.head && this.emitting ? [...this.pts, this.head] : this.pts;
    const n = Math.min(P.length, this.max);
    if (n < 2) { this.geo.setDrawRange(0, 0); if (!this.emitting) this.dead = true; return; }
    for (let i = 0; i < n; i++) {
      const a = P[Math.max(i - 1, 0)].p, b = P[Math.min(i + 1, n - 1)].p, pt = P[i];
      const age = (now - pt.t) / this.life;
      const w = this.w0 + this.grow * (now - pt.t);
      const al = this.alpha * pt.a * (1 - age) * (1 - age) * Math.min(1, i / 2 + 0.3) * (i === n - 1 ? 0.0 : 1);
      for (let s = 0; s < 2; s++) {
        const k = (i * 2 + s) * 3;
        this.aP[k] = pt.p.x; this.aP[k + 1] = pt.p.y; this.aP[k + 2] = pt.p.z;
        this.aT[k] = b.x - a.x; this.aT[k + 1] = b.y - a.y; this.aT[k + 2] = b.z - a.z;
        this.aS[k] = s ? 1 : -1; this.aS[k + 1] = w; this.aS[k + 2] = Math.max(al, 0);
      }
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.aTan.needsUpdate = this.geo.attributes.aS.needsUpdate = true;
    this.geo.setDrawRange(0, (n - 1) * 6);
  }
  dispose() { this.sys.group.remove(this.mesh); this.geo.dispose(); this.mesh.material.dispose(); }
}
class TrailSystem {
  constructor(scene, fogDef) {
    this.group = new THREE.Group(); scene.add(this.group); this.trails = [];
    this.uni = { uFogA: { value: fogDef.fogA }, uFogB: { value: fogDef.fogB }, uFogCol: { value: new THREE.Color(fogDef.fogCol) } };
    const mk = (add) => new THREE.ShaderMaterial({
      uniforms: { ...this.uni, uCol: { value: new THREE.Color(1, 1, 1) } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute vec3 aTan; attribute vec3 aS; varying float vA, vSide, vFog;
#include <common>
#include <logdepthbuf_pars_vertex>
${FOG_GLSL}
uniform float uFogA, uFogB;
void main(){ vec3 toCam = cameraPosition - position; vec3 side = normalize(cross(aTan + vec3(1e-5), toCam));
  vec3 p = position + side * aS.x * aS.y * 0.5; vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
  vA = aS.z * smoothstep(0.5, 6.0, length(toCam) / max(aS.y, 0.1)); vSide = aS.x; vFog = heightFogC(position, uFogA, uFogB); }`,
      fragmentShader: `uniform vec3 uCol, uFogCol; varying float vA, vSide, vFog;
#include <common>
#include <logdepthbuf_pars_fragment>
void main(){
  #include <logdepthbuf_fragment>
  float e = 1.0 - vSide * vSide; float a = vA * (e * e);
  ${'gl_FragColor = vec4(mix(uCol, uFogCol, vFog), a);'}
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`,
    });
    this.mats = { a: mk(false), b: mk(true) };
  }
  mat(add) { return add ? this.mats.b : this.mats.a; }
  make(o) { const t = new Trail(this, o); this.trails.push(t); return t; }
  update(now) {
    for (let i = this.trails.length - 1; i >= 0; i--) { const t = this.trails[i]; t.update(now); if (t.dead) { t.dispose(); this.trails.splice(i, 1); } }
  }
  clear() { for (const t of this.trails) t.dispose(); this.trails = []; }
}

// Afterburner flame (nested cones with shock diamonds)
FX.flameMat = null;
FX.makeFlame = function (r, rect) {
  if (!FX.flameMat) {
    FX.flameMat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv;
#include <logdepthbuf_vertex>
}`,
      fragmentShader: `uniform float uT; uniform vec3 uCol; uniform float uAB, uInner, uThr; varying vec3 vP; varying vec3 vN; varying vec3 vV;
#include <common>
#include <logdepthbuf_pars_fragment>
void main(){
  #include <logdepthbuf_fragment>
  float z = clamp(vP.z, 0.0, 1.0);
  float rim = pow(abs(dot(vN, vV)), 1.2);
  float diamonds = 0.65 + 0.35 * cos(z * 6.2832 * 4.5 - uT * 0.0) * uAB;
  float flick = 0.85 + 0.15 * sin(uT * 60.0 + z * 20.0);
  float a = (1.0 - z) * (1.0 - z) * rim * diamonds * flick;
  vec3 hot = mix(vec3(1.0, 0.55, 0.25), vec3(0.65, 0.75, 1.0), uInner);
  vec3 col = mix(hot, vec3(1.0, 0.35, 0.1), z) * (0.6 + uAB * 1.4) * (uThr);
  gl_FragColor = vec4(col * a, 1.0);
}`,
    });
    FX.flameMat.uniforms.uCol = { value: new THREE.Color() };
  }
  const g = new THREE.Group();
  const layers = [];
  for (const [k, inner] of [[1.0, 0], [0.6, 1]]) {
    const geo = rect ? new THREE.CylinderGeometry(0.15, 0.5, 1, 4, 6, true) : new THREE.CylinderGeometry(0.1, 0.5, 1, 18, 8, true);
    geo.rotateX(Math.PI / 2); geo.translate(0, 0, 0.5);
    // map z to 0..1 along flame (position.z used in shader)
    const m = FX.flameMat.clone(); m.uniforms = { uT: FX.flameMat.uniforms.uT, uAB: { value: 0 }, uInner: { value: inner }, uThr: { value: 0 }, uCol: { value: new THREE.Color() } };
    const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = 9;
    if (rect) mesh.rotation.z = Math.PI / 4;
    mesh.userData.k = k; g.add(mesh); layers.push(mesh);
  }
  g.userData = { r, rect, layers };
  return g;
};
FX.setFlame = function (g, thr, ab, t) {
  const { r, rect, layers } = g.userData;
  const len = r * (1.2 + thr * 1.5) + ab * r * 9;
  g.visible = thr > 0.05 || ab > 0;
  for (const m of layers) {
    const k = m.userData.k, w = rect ? [rect[0] * 0.55, rect[1] * 0.55] : [r * 1.8, r * 1.8];
    m.scale.set(w[0] * k * (rect ? 1.4 : 1), w[1] * k * (rect ? 1.4 : 1), len * (k === 1 ? 1 : 0.7));
    m.material.uniforms.uAB.value = ab; m.material.uniforms.uThr.value = 0.25 + thr * 0.4 + ab * 0.6;
  }
};

// Tracers: instanced camera-facing streaks
class Tracers {
  constructor(max) {
    this.max = max;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = new Float32Array(max * 3); this.b = new Float32Array(max * 3); this.c = new Float32Array(max * 4);
    this.aA = new THREE.InstancedBufferAttribute(this.a, 3).setUsage(THREE.DynamicDrawUsage); this.aB = new THREE.InstancedBufferAttribute(this.b, 3).setUsage(THREE.DynamicDrawUsage); this.aC = new THREE.InstancedBufferAttribute(this.c, 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iA', this.aA); g.setAttribute('iB', this.aB); g.setAttribute('iC', this.aC); g.instanceCount = 0;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 iA; attribute vec3 iB; attribute vec4 iC; varying vec4 vC; varying vec2 vUv;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){ vec3 d = iB - iA; vec3 p = mix(iA, iB, position.x); vec3 side = normalize(cross(d + 1e-5, cameraPosition - p));
  float dist = length(cameraPosition - p); float w = iC.w * max(1.0, dist * 0.0016);
  p += side * position.y * w; vec4 mv = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
  vC = iC; vUv = position.xy; }`,
      fragmentShader: `varying vec4 vC; varying vec2 vUv;
#include <common>
#include <logdepthbuf_pars_fragment>
void main(){
  #include <logdepthbuf_fragment>
  float a = (1.0 - abs(vUv.y)) * smoothstep(0.0, 0.3, vUv.x); gl_FragColor = vec4(vC.rgb * a * 2.2, 1.0); }`,
    });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 9; this.geo = g; this.n = 0;
  }
  begin() { this.n = 0; }
  add(p, v, col, w) {
    if (this.n >= this.max) return; const i = this.n++, k = i * 3;
    this.a[k] = p.x - v.x * 0.028; this.a[k + 1] = p.y - v.y * 0.028; this.a[k + 2] = p.z - v.z * 0.028;
    this.b[k] = p.x; this.b[k + 1] = p.y; this.b[k + 2] = p.z;
    this.c[i * 4] = col[0]; this.c[i * 4 + 1] = col[1]; this.c[i * 4 + 2] = col[2]; this.c[i * 4 + 3] = w;
  }
  end() { this.geo.instanceCount = this.n; this.aA.needsUpdate = this.aB.needsUpdate = this.aC.needsUpdate = true; }
}

// Effects manager
class Effects {
  constructor(scene, def) {
    this.scene = scene; this.group = new THREE.Group(); scene.add(this.group);
    this.smoke = new Particles(7000, false, FX.smokeTex(), def);
    this.fire = new Particles(3500, true, FX.glowTex(), def);
    this.group.add(this.smoke.mesh, this.fire.mesh);
    this.trails = new TrailSystem(this.group, def);
    this.tracers = new Tracers(1500); this.group.add(this.tracers.mesh);
    this.flashes = [];
  }
  explosion(p, size = 1, vel) {
    const v0 = vel ? vel.clone().multiplyScalar(0.3) : new V3();
    this.fire.emit({ p, s0: 30 * size, s1: 60 * size, life: 0.18, c0: [1, 0.9, 0.7], a: 1.5 });
    for (let i = 0; i < 26 * size; i++) {
      const d = new V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(rand(5, 38) * size).add(v0);
      this.fire.emit({ p, v: d, s0: rand(5, 10) * size, s1: rand(14, 28) * size, life: rand(0.5, 1.3), c0: [1, 0.72, 0.32], c1: [0.9, 0.25, 0.05], drag: 2.2, a: 1.1 });
    }
    for (let i = 0; i < 26 * size; i++) {
      const d = new V3(rand(-1, 1), rand(-0.5, 1), rand(-1, 1)).normalize().multiplyScalar(rand(3, 22) * size).add(v0);
      const gr = rand(0.06, 0.18);
      this.smoke.emit({ p: p.clone().addScaledVector(d, 0.2), v: d, s0: 8 * size, s1: rand(30, 55) * size, life: rand(3.5, 7.5), c0: [gr, gr * 0.95, gr * 0.9], c1: [0.32, 0.31, 0.3], drag: 1.2, g: -1.5, a: 0.85 });
    }
    for (let i = 0; i < 30 * size; i++) {
      const d = new V3(rand(-1, 1), rand(-0.6, 1), rand(-1, 1)).normalize().multiplyScalar(rand(40, 140)).add(v0);
      this.fire.emit({ p, v: d, s0: rand(0.8, 2.2), s1: 0.3, life: rand(0.6, 1.8), c0: [1, 0.8, 0.4], c1: [1, 0.3, 0.05], drag: 0.6, g: 9.8, a: 1.2 });
    }
  }
  airburst(p, size = 1) { this.explosion(p, size * 0.7); }
  sparks(p, v, n = 6) {
    for (let i = 0; i < n; i++) this.fire.emit({ p, v: new V3(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(rand(20, 70)).addScaledVector(v, 0.5), s0: rand(0.5, 1.4), s1: 0.2, life: rand(0.2, 0.5), c0: [1, 0.85, 0.5], c1: [1, 0.4, 0.1], drag: 1, g: 9.8 });
    this.smoke.emit({ p, v: v.clone().multiplyScalar(0.6), s0: 1.5, s1: 6, life: 1.2, c0: [0.25, 0.25, 0.25], a: 0.5, drag: 1.5 });
  }
  groundImpact(p, big) {
    for (let i = 0; i < (big ? 30 : 4); i++) this.smoke.emit({ p, v: new V3(rand(-1, 1) * 8, rand(4, 25), rand(-1, 1) * 8), s0: big ? 15 : 2, s1: big ? 60 : 8, life: rand(2, big ? 9 : 2), c0: [0.45, 0.38, 0.3], c1: [0.55, 0.5, 0.45], drag: 1, g: 2, a: 0.7 });
  }
  update(dt, now) {
    this.smoke.update(dt); this.fire.update(dt); this.trails.update(now);
  }
  clear() { this.smoke.clear(); this.fire.clear(); this.trails.clear(); }
}
