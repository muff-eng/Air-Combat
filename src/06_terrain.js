// ---------- Terrain: heightmap generation + GPU CDLOD rendering ----------
const TERRAIN_N = 1024, WORLD = 98304;
const DETAIL_N = 256;
const DETAIL_OCT = [[900, 1.0], [260, 0.42], [75, 0.16], [22, 0.05]];

class Terrain {
  constructor(mapDef) {
    this.def = mapDef; this.N = TERRAIN_N; this.W = WORLD;
    this.h = new Float32Array(this.N * this.N);
    this.amp = new Float32Array(this.N * this.N);
    this.veg = new Float32Array(this.N * this.N);
    this.misc = new Float32Array(this.N * this.N);
    this.bases = [];
  }
  static makeDetail() {
    if (Terrain.detail) return Terrain.detail;
    // tileable value-noise fbm, bicubic lattice
    const N = DETAIL_N, out = new Float32Array(N * N), r = mulberry32(1337);
    const layer = (P, amp) => {
      const g = new Float32Array(P * P); for (let i = 0; i < g.length; i++) g[i] = r();
      const L = (i, j) => g[((j % P + P) % P) * P + ((i % P + P) % P)];
      const cub = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const fx = (x / N) * P, fy = (y / N) * P, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
        const row = (j) => cub(L(ix - 1, j), L(ix, j), L(ix + 1, j), L(ix + 2, j), tx);
        out[y * N + x] += amp * cub(row(iy - 1), row(iy), row(iy + 1), row(iy + 2), ty);
      }
    };
    layer(8, 0.5); layer(16, 0.28); layer(32, 0.15); layer(64, 0.07);
    let mn = 1e9, mx = -1e9; for (const v of out) { mn = Math.min(mn, v); mx = Math.max(mx, v); }
    const u8 = new Uint8Array(N * N * 4);
    for (let i = 0; i < N * N; i++) { const v = Math.round(((out[i] - mn) / (mx - mn)) * 255); u8[i * 4] = v; u8[i * 4 + 1] = v; u8[i * 4 + 2] = v; u8[i * 4 + 3] = 255; }
    const vals = new Float32Array(N * N); for (let i = 0; i < N * N; i++) vals[i] = u8[i * 4] / 255;
    const tex = new THREE.DataTexture(u8, N, N, THREE.RGBAFormat);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.needsUpdate = true;
    return (Terrain.detail = { tex, vals });
  }
  static detailSample(x, z, scale) {
    const D = Terrain.detail.vals, N = DETAIL_N;
    const u = (x / scale) * N - 0.5, v = (z / scale) * N - 0.5;
    const i0 = Math.floor(u), j0 = Math.floor(v), fu = u - i0, fv = v - j0;
    const a = (i) => ((i % N) + N) % N;
    const i1 = a(i0 + 1), j1 = a(j0 + 1), ia = a(i0), ja = a(j0);
    return lerp(lerp(D[ja * N + ia], D[ja * N + i1], fu), lerp(D[j1 * N + ia], D[j1 * N + i1], fu), fv);
  }
  static detailHeight(x, z) {
    let s = 0;
    for (let k = 0; k < DETAIL_OCT.length; k++) { const [sc, a] = DETAIL_OCT[k]; s += (Terrain.detailSample(x + k * 1731, z - k * 977, sc) - 0.5) * a; }
    return s;
  }
  idx(i) { const N = this.N; i = ((i % (2 * N)) + 2 * N) % (2 * N); return i >= N ? 2 * N - 1 - i : i; }
  // bilinear over a channel (texel centers)
  bil(arr, x, z) {
    const N = this.N, u = ((x + this.W / 2) / this.W) * N - 0.5, v = ((z + this.W / 2) / this.W) * N - 0.5;
    const i0 = Math.floor(u), j0 = Math.floor(v), fu = u - i0, fv = v - j0;
    const a = this.idx(i0), b = this.idx(i0 + 1), c = this.idx(j0), d = this.idx(j0 + 1);
    return lerp(lerp(arr[c * N + a], arr[c * N + b], fu), lerp(arr[d * N + a], arr[d * N + b], fu), fv);
  }
  height(x, z) { return this.bil(this.h, x, z) + Terrain.detailHeight(x, z) * this.bil(this.amp, x, z); }
  normal(x, z, out = new V3()) {
    const e = 6, hL = this.height(x - e, z), hR = this.height(x + e, z), hD = this.height(x, z - e), hU = this.height(x, z + e);
    return out.set(hL - hR, 2 * e, hD - hU).normalize();
  }
  async generate(progress) {
    const N = this.N, W = this.W, def = this.def, nz = new Noise2D(def.seed), nz2 = new Noise2D(def.seed + 7);
    const t0 = performance.now();
    for (let j = 0; j < N; j++) {
      const z = (j + 0.5) / N * W - W / 2;
      for (let i = 0; i < N; i++) {
        const x = (i + 0.5) / N * W - W / 2, k = j * N + i;
        if (def.type === 'desert') this.genDesert(nz, nz2, x, z, k); else this.genMountain(nz, nz2, x, z, k);
      }
      if ((j & 31) === 0) { progress && progress(j / N); await sleep(0); }
    }
    this.postProcess();
    this.buildMinMax();
    this.buildTexture();
  }
  genDesert(n, n2, x, z, k) {
    const wx = x + 3500 * n.fbm(x / 21000, z / 21000, 3), wz = z + 3500 * n.fbm(x / 21000 + 9, z / 21000 + 4, 3);
    let h = 320 + 240 * n.fbm(wx / 17000, wz / 17000, 5);
    // dune fields
    const dm = smooth(0.05, 0.35, n2.fbm(x / 26000 + 5, z / 26000 - 2, 3));
    const dn = 1 - Math.abs(Math.sin((x * 0.83 + z * 0.56) / 780 + 2.4 * n2.fbm(x / 3200, z / 3200, 2)));
    h += dn * dn * 34 * dm;
    // mesas & buttes (terraced plateaus)
    const mp = n.fbm(x / 8500 + 11, z / 8500 - 3, 4);
    const mesa = smooth(0.12, 0.17, mp) * (170 + 130 * smooth(0.25, 0.45, mp));
    const ter = Math.floor(mesa / 55) * 55; h += lerp(mesa, ter, 0.35);
    // rocky ridgelines
    const rr = n2.ridged(wx / 13000 + 3, wz / 13000 + 1, 5);
    const rmask = smooth(0.0, 0.4, n.fbm(x / 30000 - 7, z / 30000 + 3, 2));
    h += Math.max(0, rr - 0.5) * 2200 * rmask;
    // massive mountains at the map rim
    const d = Math.max(Math.abs(x), Math.abs(z)) / (WORLD / 2);
    const em = smooth(0.55, 0.98, d + 0.12 * n.fbm(x / 9000, z / 9000, 2));
    h += em * (300 + n.ridged(wx / 11000 - 5, wz / 11000 + 2, 6) * 2900);
    // dry riverbeds
    const wv = Math.abs(n2.fbm(x / 14000 + 3, z / 14000 + 7, 4));
    const wadi = 1 - smooth(0.0, 0.035, wv);
    h -= wadi * 22 * (1 - em);
    this.h[k] = h;
    this.amp[k] = 8 + 18 * dm + 50 * smooth(0.05, 0.4, rr * rmask) + 110 * em;
    const salt = smooth(0.25, 0.45, n2.fbm(x / 18000 - 11, z / 18000 + 13, 3)) * (1 - em) * (1 - smooth(300, 380, h));
    this.veg[k] = salt; this.misc[k] = wadi;
  }
  genMountain(n, n2, x, z, k) {
    const wx = x + 5000 * n.fbm(x / 26000, z / 26000, 3), wz = z + 5000 * n.fbm(x / 26000 + 9, z / 26000 + 4, 3);
    const r = n.ridged(wx / 21000, wz / 21000, 8, 2.0, 0.52);
    const mass = smooth(-0.35, 0.45, n2.fbm(x / 42000 + 3, z / 42000 - 1, 3));
    const center = Math.max(Math.abs(x), Math.abs(z)) / (WORLD / 2);
    let h = 220 + mass * (Math.pow(r, 1.55) * 4300) + 260 * n2.fbm(x / 7000, z / 7000, 4) + 400 * mass;
    h += smooth(0.5, 1.0, center) * 900 * r;
    // broad valleys
    const vv = Math.abs(n2.fbm(x / 30000 - 5, z / 30000 + 2, 3));
    h = lerp(h, 260 + h * 0.08, (1 - smooth(0.0, 0.12, vv)) * 0.85);
    this.h[k] = h;
    this.amp[k] = 14 + 95 * smooth(0.25, 0.75, r) * mass;
    this.veg[k] = smooth(-0.15, 0.25, n.fbm(x / 6000 + 21, z / 6000 - 8, 4));
    this.misc[k] = 0;
  }
  postProcess() {
    const N = this.N, W = this.W, def = this.def, texel = W / N;
    // slope-based masks
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const k = j * N + i;
      const hx = this.h[j * N + Math.min(i + 1, N - 1)] - this.h[j * N + Math.max(i - 1, 0)];
      const hz = this.h[Math.min(j + 1, N - 1) * N + i] - this.h[Math.max(j - 1, 0) * N + i];
      const slope = Math.sqrt(hx * hx + hz * hz) / (2 * texel);
      if (def.type === 'mountains') {
        const h = this.h[k];
        this.veg[k] *= (1 - smooth(0.35, 0.7, slope)) * smooth(230, 400, h) * (1 - smooth(1500, 2000, h));
        this.misc[k] = slope;
      }
    }
    // airbases: flatten
    for (const b of def.bases) {
      let bx = b.x, bz = b.z;
      if (def.type === 'mountains') {
        // search the lowest flat spot near the requested location
        let best = 1e9;
        for (let a = 0; a < 140; a++) {
          const rr = 9000 * Math.sqrt(a / 140), an = a * 2.39996;
          const cx = b.x + Math.cos(an) * rr, cz = b.z + Math.sin(an) * rr;
          let s = 0; for (let q = -3; q <= 3; q++) s += this.bil(this.h, cx, cz + q * 600) + Math.abs(this.bil(this.h, cx, cz + q * 600) - this.bil(this.h, cx, cz));
          if (s < best) { best = s; bx = cx; bz = cz; }
        }
      }
      const elev = this.bil(this.h, bx, bz);
      const hw = 1500, hl = 3400;
      for (let j = 0; j < N; j++) {
        const z = (j + 0.5) / N * W - W / 2; if (Math.abs(z - bz) > hl + 3000) continue;
        for (let i = 0; i < N; i++) {
          const x = (i + 0.5) / N * W - W / 2; if (Math.abs(x - bx) > hw + 3000) continue;
          const dx = Math.max(0, Math.abs(x - bx) - hw), dz = Math.max(0, Math.abs(z - bz) - hl);
          const w = 1 - smooth(0, 2800, Math.sqrt(dx * dx + dz * dz));
          const k = j * N + i;
          this.h[k] = lerp(this.h[k], elev, w); this.amp[k] = lerp(this.amp[k], 0.0, w); this.veg[k] *= 1 - w;
          if (def.type === 'desert') this.misc[k] *= 1 - w;
        }
      }
      this.bases.push({ x: bx, z: bz, y: elev, team: b.team, heading: 0 });
    }
    let mn = 1e9, mx = -1e9; for (const v of this.h) { mn = Math.min(mn, v); mx = Math.max(mx, v); }
    this.minH = mn; this.maxH = mx;
  }
  buildMinMax() {
    const C = 64, N = this.N, step = N / C;
    this.mmC = C; this.mmMin = new Float32Array(C * C); this.mmMax = new Float32Array(C * C);
    for (let cj = 0; cj < C; cj++) for (let ci = 0; ci < C; ci++) {
      let mn = 1e9, mx = -1e9, am = 0;
      for (let j = cj * step - 1; j <= (cj + 1) * step; j++) for (let i = ci * step - 1; i <= (ci + 1) * step; i++) {
        const k = this.idx(j) * N + this.idx(i); mn = Math.min(mn, this.h[k]); mx = Math.max(mx, this.h[k]); am = Math.max(am, this.amp[k]);
      }
      this.mmMin[cj * C + ci] = mn - am * 0.9; this.mmMax[cj * C + ci] = mx + am * 0.9;
    }
  }
  rangeY(x0, z0, size) {
    const C = this.mmC, cs = this.W / C;
    const n = Math.ceil(size / cs) + 1;
    if (n > 24) return [this.minH - 150, this.maxH + 150];
    const ci0 = Math.floor((x0 + this.W / 2) / cs), cj0 = Math.floor((z0 + this.W / 2) / cs);
    let mn = 1e9, mx = -1e9;
    const wrap = (i) => { i = ((i % (2 * C)) + 2 * C) % (2 * C); return i >= C ? 2 * C - 1 - i : i; };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = wrap(cj0 + j) * C + wrap(ci0 + i); mn = Math.min(mn, this.mmMin[k]); mx = Math.max(mx, this.mmMax[k]); }
    return [mn, mx];
  }
  buildTexture() {
    const N = this.N, data = new Float32Array(N * N * 4);
    for (let i = 0; i < N * N; i++) { data[i * 4] = this.h[i]; data[i * 4 + 1] = this.amp[i]; data[i * 4 + 2] = this.veg[i]; data[i * 4 + 3] = this.misc[i]; }
    const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.FloatType);
    t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true;
    this.tex = t;
  }
  // thumbnail image (for map selection)
  thumbnail(canvas) {
    const g = canvas.getContext('2d'), w = canvas.width, h = canvas.height, img = g.createImageData(w, h);
    const sun = new V3(-0.6, 0.5, -0.4).normalize(), n = new V3();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const wx = (x / w - 0.5) * this.W, wz = (y / h - 0.5) * this.W;
      const H = this.bil(this.h, wx, wz), e = this.W / w;
      n.set(this.bil(this.h, wx - e, wz) - this.bil(this.h, wx + e, wz), 2 * e, this.bil(this.h, wx, wz - e) - this.bil(this.h, wx, wz + e)).normalize();
      const l = clamp(n.dot(sun) * 1.1 + 0.25, 0, 1.4);
      let c;
      if (this.def.type === 'desert') { const r = smooth(0.15, 0.5, 1 - n.y + 0.3 * smooth(800, 1600, H)); c = [lerp(205, 150, r), lerp(170, 105, r), lerp(120, 80, r)]; const s = this.bil(this.veg, wx, wz); c = c.map((v, i) => lerp(v, [225, 222, 210][i], s * 0.7)); }
      else { const sn = smooth(2100, 2600, H) * (n.y > 0.6 ? 1 : 0.3), v = this.bil(this.veg, wx, wz), r = smooth(0.2, 0.5, 1 - n.y); c = [lerp(lerp(85, 40, v), 120, r), lerp(lerp(105, 70, v), 115, r), lerp(lerp(60, 40, v), 110, r)]; c = c.map((q) => lerp(q, 240, sn)); if (H < this.def.water) c = [40, 70, 90]; }
      const k = (y * w + x) * 4; img.data[k] = c[0] * l; img.data[k + 1] = c[1] * l; img.data[k + 2] = c[2] * l; img.data[k + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    for (const b of this.bases) { g.fillStyle = b.team === 'blue' ? '#3f8cff' : '#ff4a3d'; g.fillRect((b.x / this.W + 0.5) * w - 3, (b.z / this.W + 0.5) * h - 8, 6, 16); }
  }
}

// ---------- GPU terrain renderer ----------
const TGRID = 32, LEAF = 128, LODS = 11;
class TerrainRenderer {
  constructor(terrain, quality) {
    this.t = terrain; this.G = quality === 'low' ? 16 : TGRID;
    const G = this.G, pos = [], idx = [];
    for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) pos.push(i / G, 0, j / G);
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
      const a = j * (G + 1) + i, b = a + 1, c = a + G + 1, d = c + 1;
      if ((i + j) % 2 === 0) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b);
    }
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
    this.maxNodes = 1600;
    this.info = new Float32Array(this.maxNodes * 4);
    this.infoAttr = new THREE.InstancedBufferAttribute(this.info, 4); this.infoAttr.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('nodeInfo', this.infoAttr); geo.instanceCount = 0;
    geo.boundingSphere = new THREE.Sphere(new V3(), 1e9);
    this.geo = geo;
    this.ranges = []; for (let l = 0; l < LODS; l++) this.ranges.push(LEAF * 2.7 * Math.pow(2, l));
    const D = Terrain.makeDetail();
    this.mat = TerrainRenderer.material(terrain, D.tex, this.ranges, G);
    this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
    this.frustum = new THREE.Frustum(); this.box = new THREE.Box3(); this.pm = new THREE.Matrix4();
  }
  static material(t, dtex, ranges, G) {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.35 });
    const u = {
      hMap: { value: t.tex }, dTex: { value: dtex }, uW: { value: WORLD }, uN: { value: TERRAIN_N }, uG: { value: G },
      uRanges: { value: ranges }, uType: { value: t.def.type === 'desert' ? 0 : 1 }, uTime: { value: 0 },
      uSnow: { value: t.def.snow || 9999 }, uWater: { value: t.def.water || -999 },
    };
    m.userData.u = u;
    const HEIGHT_FN = `
uniform sampler2D hMap; uniform sampler2D dTex; uniform float uW, uN;
ivec2 mirrorIdx(ivec2 i){ int N = int(uN); ivec2 m = ivec2(((i.x % (2*N)) + 2*N) % (2*N), ((i.y % (2*N)) + 2*N) % (2*N));
  if (m.x >= N) m.x = 2*N - 1 - m.x; if (m.y >= N) m.y = 2*N - 1 - m.y; return m; }
vec4 hSample(vec2 p){ vec2 u = (p + uW * 0.5) / uW * uN - 0.5; vec2 i0 = floor(u); vec2 f = u - i0; ivec2 a = ivec2(i0);
  vec4 s00 = texelFetch(hMap, mirrorIdx(a), 0), s10 = texelFetch(hMap, mirrorIdx(a + ivec2(1,0)), 0), s01 = texelFetch(hMap, mirrorIdx(a + ivec2(0,1)), 0), s11 = texelFetch(hMap, mirrorIdx(a + ivec2(1,1)), 0);
  return mix(mix(s00, s10, f.x), mix(s01, s11, f.x), f.y); }
float dS(vec2 p, float sc){ return textureLod(dTex, p / sc, 0.0).r; }
float detailH(vec2 p){ return (dS(p, 900.0) - 0.5) * 1.0 + (dS(p + vec2(1731.0, -977.0), 260.0) - 0.5) * 0.42 + (dS(p + vec2(3462.0, -1954.0), 75.0) - 0.5) * 0.16 + (dS(p + vec2(5193.0, -2931.0), 22.0) - 0.5) * 0.05; }
float terrH(vec2 p){ vec4 s = hSample(p); return s.x + detailH(p) * s.y; }
`;
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
attribute vec4 nodeInfo; uniform float uG; uniform float uRanges[${LODS}];
varying vec3 vW; varying float vMorph;
${HEIGHT_FN}`)
        .replace('#include <begin_vertex>', `
vec2 gp = position.xz;
vec2 wp = nodeInfo.xy + gp * nodeInfo.z;
int lod = int(floor(nodeInfo.w + 0.01)); bool quarter = fract(nodeInfo.w) > 0.25;
float hh = hSample(wp).x;
float dist = distance(vec3(wp.x, hh, wp.y), cameraPosition);
float r1 = uRanges[lod]; float r0 = lod > 0 ? uRanges[lod - 1] : 0.0;
float mStart = mix(r0, r1, 0.62);
float morph = clamp((dist - mStart) / (r1 - mStart), 0.0, 1.0);
float Ge = uG;
if (quarter) { vec2 f1 = fract(gp * uG * 0.5) * 2.0 / uG; gp -= f1; wp -= f1 * nodeInfo.z; Ge = uG * 0.5; }
vec2 fr = fract(gp * Ge * 0.5) * 2.0 / Ge;
wp -= fr * nodeInfo.z * morph;
vec3 transformed = vec3(wp.x, terrH(wp), wp.y);
vW = transformed; vMorph = morph;`)
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec3 vW; varying float vMorph; uniform float uType, uSnow, uWater, uTime;
${HEIGHT_FN}
${GLSL_NOISE}
`)
        .replace('#include <color_fragment>', `#include <color_fragment>
float camD = distance(vW, cameraPosition);
float e = clamp(camD * 0.0035, 3.0, 160.0);
float hC = terrH(vW.xz);
float hx = terrH(vW.xz + vec2(e, 0.0)) - terrH(vW.xz - vec2(e, 0.0));
float hz = terrH(vW.xz + vec2(0.0, e)) - terrH(vW.xz - vec2(0.0, e));
vec3 wN = normalize(vec3(-hx, 2.0 * e, -hz));
vec4 tinfo = hSample(vW.xz);
float slope = 1.0 - wN.y;
float n1 = dS(vW.xz, 5200.0), n2 = dS(vW.xz + 333.0, 1400.0), n3 = dS(vW.xz * 1.0 + 77.0, 210.0);
float nearF = 1.0 - smoothstep(600.0, 4000.0, camD);
float n4 = mix(0.5, dS(vW.xz, 31.0), nearF), n5 = mix(0.5, dS(vW.xz + 13.0, 6.7), 1.0 - smoothstep(80.0, 700.0, camD));
vec3 col;
if (uType < 0.5) {
  vec3 sandA = vec3(0.80, 0.66, 0.47), sandB = vec3(0.70, 0.53, 0.35), sandC = vec3(0.86, 0.74, 0.56);
  vec3 sand = mix(sandA, sandB, smoothstep(0.35, 0.7, n1));
  sand = mix(sand, sandC, smoothstep(0.5, 0.8, n2) * 0.6);
  float strata = sin(vW.y * 0.09 + n3 * 4.0) * 0.5 + 0.5;
  vec3 rockA = vec3(0.56, 0.38, 0.27), rockB = vec3(0.36, 0.26, 0.2), rockC = vec3(0.66, 0.5, 0.38);
  vec3 rock = mix(mix(rockA, rockB, strata * 0.7), rockC, smoothstep(0.55, 0.8, n3) * 0.5);
  float rf = smoothstep(0.18, 0.36, slope + (n3 - 0.5) * 0.18);
  col = mix(sand, rock, rf);
  col = mix(col, vec3(0.9, 0.88, 0.82), tinfo.z * smoothstep(0.3, 0.7, n2 + 0.2) * (1.0 - rf));
  col = mix(col, vec3(0.58, 0.47, 0.36), tinfo.w * 0.7 * (1.0 - rf));
  col *= 0.86 + 0.22 * n4 + 0.1 * (n5 - 0.5);
} else {
  vec3 grass = mix(vec3(0.26, 0.33, 0.15), vec3(0.36, 0.38, 0.2), smoothstep(0.3, 0.7, n2));
  grass = mix(grass, vec3(0.42, 0.4, 0.26), smoothstep(0.6, 0.85, n1) * 0.5);
  vec3 forest = mix(vec3(0.15, 0.22, 0.11), vec3(0.19, 0.27, 0.13), n3);
  vec3 rock = mix(vec3(0.38, 0.37, 0.36), vec3(0.5, 0.48, 0.45), smoothstep(0.3, 0.8, n3));
  rock = mix(rock, vec3(0.3, 0.28, 0.27), smoothstep(0.6, 0.9, n2) * 0.5);
  float fo = smoothstep(0.3, 0.7, tinfo.z + (n3 - 0.5) * 0.5) * 0.85;
  col = mix(grass, forest, fo);
  float alp = smoothstep(1400.0, 2100.0, vW.y + (n2 - 0.5) * 400.0);
  col = mix(col, mix(vec3(0.36, 0.36, 0.28), rock, 0.6), alp);
  float rf = smoothstep(0.28, 0.48, slope + (n3 - 0.5) * 0.2);
  col = mix(col, rock, rf);
  float sn = smoothstep(uSnow - 250.0, uSnow + 150.0, vW.y + (n2 - 0.5) * 700.0 + (n4 - 0.5) * 120.0) * (1.0 - smoothstep(0.45, 0.75, slope));
  col = mix(col, vec3(0.93, 0.95, 0.98), sn);
  float shore = 1.0 - smoothstep(uWater, uWater + 14.0, vW.y);
  col = mix(col, vec3(0.46, 0.43, 0.35), shore);
  col *= 0.84 + 0.25 * n4 + 0.1 * (n5 - 0.5);
}
diffuseColor.rgb *= pow(col, vec3(2.2));
`)
        .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
normal = normalize((viewMatrix * vec4(wN, 0.0)).xyz);`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = uType < 0.5 ? 0.92 : 0.88;`);
    };
    m.customProgramCacheKey = () => 'terrain';
    return m;
  }
  update(camera) {
    const cp = camera.position, t = this.t;
    this.pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); this.frustum.setFromProjectionMatrix(this.pm);
    let n = 0;
    const info = this.info, ranges = this.ranges, G = this.G, box = this.box, fr = this.frustum, maxN = this.maxNodes;
    const rootSize = LEAF * Math.pow(2, LODS - 1);
    const distBox = (x0, z0, s, y0, y1) => {
      const dx = Math.max(x0 - cp.x, 0, cp.x - (x0 + s)), dz = Math.max(z0 - cp.z, 0, cp.z - (z0 + s)), dy = Math.max(y0 - cp.y, 0, cp.y - y1);
      return Math.sqrt(dx * dx + dy * dy + dz * dz);
    };
    const add = (x0, z0, s, l) => { if (n >= maxN) return; info[n * 4] = x0; info[n * 4 + 1] = z0; info[n * 4 + 2] = s; info[n * 4 + 3] = l; n++; };
    const select = (x0, z0, s, l) => {
      const [y0, y1] = t.rangeY(x0, z0, s);
      if (distBox(x0, z0, s, y0, y1) > ranges[l]) return false;
      box.min.set(x0, y0, z0); box.max.set(x0 + s, y1, z0 + s);
      if (!fr.intersectsBox(box)) return true; // in range but culled
      if (l === 0) { add(x0, z0, s, l); return true; }
      if (distBox(x0, z0, s, y0, y1) > ranges[l - 1]) { add(x0, z0, s, l); return true; }
      const h = s / 2;
      for (let q = 0; q < 4; q++) {
        const cx = x0 + (q & 1) * h, cz = z0 + (q >> 1) * h;
        if (!select(cx, cz, h, l - 1)) add(cx, cz, h, l + 0.5);
      }
      return true;
    };
    const rx = Math.floor(cp.x / rootSize) * rootSize, rz = Math.floor(cp.z / rootSize) * rootSize;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) select(rx + i * rootSize, rz + j * rootSize, rootSize, LODS - 1);
    this.geo.instanceCount = n; this.infoAttr.needsUpdate = true;
    this.nodeCount = n;
  }
}
