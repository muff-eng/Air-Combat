// ---------- World: maps, sky, atmosphere, clouds, props ----------
const MAPS = {
  desert: {
    id: 'desert', name: 'Desert', title: 'OPERATION SANDSTORM', type: 'desert', seed: 4242,
    desc: 'A vast, sun-baked desert of dune seas, terraced mesas and rocky ridgelines, ringed by towering mountain ranges. Wide open skies with scattered cumulus and high cirrus.',
    feat: ['Dune seas, mesas & salt flats', 'Rim mountains up to 3.5 km', 'Two airbases with runways', 'High-visibility atmosphere'],
    sun: { az: 215, el: 52 }, sunCol: 0xfff1dc, sunI: 1.35, hemiSky: 0xbcd3ee, hemiGround: 0x8a6e50, hemiI: 0.3,
    fogCol: 0xc7cdd2, fogA: 2.8e-5, fogB: 1 / 2600, zenith: 0x2f63b0, horizon: 0xc7cdd2, ground: 0x8c7258,
    bases: [{ x: 3000, z: 36000, team: 'blue' }, { x: -3000, z: -36000, team: 'red' }],
    clouds: { n: 38, alt: [3400, 5200], size: [500, 1400] }, cirrus: 0.75, exposure: 1.0,
  },
  mountains: {
    id: 'mountains', name: 'Mountains', title: 'OPERATION HIGH RIDGE', type: 'mountains', seed: 777, snow: 2300, water: 300,
    desc: 'A rugged alpine theatre of snow-capped peaks above 4 km, deep forested valleys and glacial lakes. Ridgelines mask low-flying aircraft and break radar lock.',
    feat: ['Snow-capped peaks over 4 km', 'Forested valleys & lakes', 'Terrain masking of radar', 'Dense cumulus around peaks'],
    sun: { az: 140, el: 34 }, sunCol: 0xfff4e6, sunI: 1.35, hemiSky: 0xb6cde8, hemiGround: 0x4c5a3c, hemiI: 0.32,
    fogCol: 0xafbfd0, fogA: 3.4e-5, fogB: 1 / 3200, zenith: 0x2a5aa8, horizon: 0xafbfd0, ground: 0x4f5a44,
    bases: [{ x: 0, z: 35000, team: 'blue' }, { x: 0, z: -35000, team: 'red' }],
    clouds: { n: 70, alt: [2800, 5600], size: [450, 1300] }, cirrus: 0.4, exposure: 1.0,
  },
};

// Global height fog (overrides three.js fog chunks): fogNear = density, fogFar = height falloff
THREE.ShaderChunk.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogWP;\n#endif';
THREE.ShaderChunk.fog_vertex = '#ifdef USE_FOG\nvFogWP = cameraPosition + transpose(mat3(viewMatrix)) * mvPosition.xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; varying vec3 vFogWP;
float heightFog(vec3 wp){ vec3 r = wp - cameraPosition; float d = length(r); float ry = r.y * fogFar;
  float f = fogNear * exp(-max(cameraPosition.y, 0.0) * fogFar) * d * (abs(ry) > 1e-4 ? (1.0 - exp(-ry)) / ry : 1.0);
  return 1.0 - exp(-max(f, 0.0)); }
#endif`;
THREE.ShaderChunk.fog_fragment = '#ifdef USE_FOG\ngl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, heightFog(vFogWP));\n#endif';
const FOG_GLSL = `
float heightFogC(vec3 wp, float A, float B){ vec3 r = wp - cameraPosition; float d = length(r); float ry = r.y * B;
  float f = A * exp(-max(cameraPosition.y, 0.0) * B) * d * (abs(ry) > 1e-4 ? (1.0 - exp(-ry)) / ry : 1.0);
  return 1.0 - exp(-max(f, 0.0)); }`;

function sunVector(def) { const az = def.sun.az * DEG, el = def.sun.el * DEG; return new V3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)).normalize(); }

class Sky {
  constructor(def, env) {
    const sun = sunVector(def);
    this.uniforms = {
      uSun: { value: sun }, uZen: { value: new THREE.Color(def.zenith) }, uHor: { value: new THREE.Color(def.horizon) }, uGround: { value: new THREE.Color(def.ground) },
      uSunCol: { value: new THREE.Color(def.sunCol) }, uEnv: { value: env ? 1 : 0 }, uAlt: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, depthWrite: false, depthTest: false, side: THREE.BackSide,
      vertexShader: `varying vec3 vDir;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){ vDir = normalize(position); vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
#include <logdepthbuf_vertex>
}`,
      fragmentShader: `varying vec3 vDir; uniform vec3 uSun, uZen, uHor, uGround, uSunCol; uniform float uEnv, uAlt;
#include <common>
#include <logdepthbuf_pars_fragment>
void main(){
#include <logdepthbuf_fragment>
  vec3 d = normalize(vDir); float h = d.y;
  float altK = clamp(uAlt / 14000.0, 0.0, 1.0);
  vec3 zen = mix(uZen, uZen * vec3(0.55, 0.62, 0.85), altK);
  float horizonDip = -0.02 - altK * 0.06;
  float t = pow(clamp((h - horizonDip) / (1.0 - horizonDip), 0.0, 1.0), mix(0.42, 0.3, altK));
  vec3 col = mix(uHor, zen, t);
  float sd = max(dot(d, uSun), 0.0);
  col += uSunCol * (pow(sd, 6.0) * 0.22 + pow(sd, 48.0) * 0.35) * (1.0 - t * 0.5);
  col += uSunCol * smoothstep(0.99955, 0.9998, sd) * 18.0 * (1.0 - uEnv * 0.8);
  if (h < horizonDip) { float g = smoothstep(horizonDip, horizonDip - 0.25, h); col = mix(uHor, mix(uHor * 0.85, uGround, uEnv), g); }
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(env ? 100 : 8000, 48, 24), mat);
    this.mesh.renderOrder = -100; this.mesh.frustumCulled = false;
  }
}

// ---------- Clouds (instanced billboards, wrapped around camera) ----------
class Clouds {
  constructor(def, quality, sun) {
    const cd = def.clouds, tile = 140000, r = mulberry32(def.seed + 99);
    const count = Math.round(cd.n * (quality === 'low' ? 0.5 : quality === 'med' ? 0.8 : 1));
    const puffs = [];
    this.clusters = [];
    for (let c = 0; c < count; c++) {
      const cx = (r() - 0.5) * tile, cz = (r() - 0.5) * tile, cy = lerp(cd.alt[0], cd.alt[1], r());
      const sz = lerp(cd.size[0], cd.size[1], r()), rx = sz * (1.6 + r() * 1.6), rz = sz * (1.2 + r() * 1.4), ry = sz * (0.55 + r() * 0.5);
      this.clusters.push({ x: cx, y: cy, z: cz, rx, ry, rz });
      const np = Math.round(16 + r() * 26);
      for (let i = 0; i < np; i++) {
        let px, py, pz; do { px = r() * 2 - 1; py = r(); pz = r() * 2 - 1; } while (px * px + py * py + pz * pz > 1);
        const s = sz * (0.55 + r() * 0.7) * (1 - py * 0.35);
        const od = new V3(px, py * 0.8, pz).normalize();
        const shade = clamp(0.3 + 0.5 * py + 0.35 * od.dot(sun), 0, 1);
        puffs.push([cx + px * rx, cy + py * ry, cz + pz * rz, s, r() * 6.28, shade, 0.6 + r() * 0.35]);
      }
    }
    this.n = puffs.length; this.tile = tile;
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.pos = new Float32Array(this.n * 3); this.dat = new Float32Array(this.n * 4);
    puffs.forEach((p, i) => { this.pos.set(p.slice(0, 3), i * 3); this.dat.set(p.slice(3, 7), i * 4); });
    this.src = puffs;
    this.aPos = new THREE.InstancedBufferAttribute(this.pos, 3); this.aDat = new THREE.InstancedBufferAttribute(this.dat, 4);
    this.aPos.setUsage(THREE.DynamicDrawUsage); this.aDat.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iPos', this.aPos); g.setAttribute('iDat', this.aDat); g.instanceCount = this.n;
    const tex = MAT.canvasTex(256, 256, (ctx) => {
      const rr = mulberry32(5);
      for (let i = 0; i < 140; i++) {
        const a = rr() * 6.28, d = Math.pow(rr(), 0.8) * 78, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d * 0.85, rad = (1 - d / 110) * (14 + rr() * 34);
        const gr = ctx.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, `rgba(255,255,255,${0.16 + rr() * 0.16})`); gr.addColorStop(0.6, 'rgba(255,255,255,0.08)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gr; ctx.fillRect(0, 0, 256, 256);
      }
      const id = ctx.getImageData(0, 0, 256, 256), nz = new Noise2D(9);
      for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const k = (y * 256 + x) * 4; const n = 0.75 + 0.5 * nz.fbm(x / 22, y / 22, 4); const dx = (x - 128) / 128, dy = (y - 128) / 128; const fall = clamp(1.25 - Math.sqrt(dx * dx + dy * dy) * 1.25, 0, 1); id.data[k] = id.data[k + 1] = id.data[k + 2] = clamp(id.data[k] * n * fall * 1.3, 0, 255); }
      ctx.putImageData(id, 0, 0);
    }, 'cloudpuff');
    tex.encoding = THREE.LinearEncoding;
    this.uniforms = { uTex: { value: tex }, uSun: { value: sun }, uTile: { value: tile }, uOff: { value: new THREE.Vector2() }, uFogA: { value: def.fogA }, uFogB: { value: def.fogB }, uFogCol: { value: new THREE.Color(def.fogCol) }, uSunCol: { value: new THREE.Color(def.sunCol) } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false,
      vertexShader: `attribute vec3 iPos; attribute vec4 iDat; uniform float uTile; uniform vec2 uOff; uniform vec3 uSun;
varying vec2 vUv; varying float vShade, vAlpha, vFog, vFwd; varying vec3 vWP;
#include <common>
#include <logdepthbuf_pars_vertex>
${FOG_GLSL}
uniform float uFogA, uFogB;
void main(){
  vec3 c = iPos; c.xz += uOff; c.xz = mod(c.xz - cameraPosition.xz + uTile * 0.5, uTile) - uTile * 0.5 + cameraPosition.xz;
  vec4 mv = viewMatrix * vec4(c, 1.0);
  float s = iDat.x, r = iDat.y; vec2 cs = vec2(cos(r), sin(r));
  vec2 p = vec2(position.x * cs.x - position.y * cs.y, position.x * cs.y + position.y * cs.x);
  mv.xy += p * s * 2.0;
  gl_Position = projectionMatrix * mv;
  #include <logdepthbuf_vertex>
  vUv = position.xy + 0.5;
  float dist = length(c - cameraPosition);
  vec3 toC = normalize(c - cameraPosition);
  vFwd = pow(max(dot(toC, uSun), 0.0), 6.0);
  vShade = iDat.z * 0.7 + 0.3 * (0.5 + 0.5 * uSun.y);
  vAlpha = iDat.w * smoothstep(s * 0.35, s * 1.4, dist) * (1.0 - smoothstep(60000.0, 70000.0, dist));
  vFog = heightFogC(c, uFogA, uFogB);
}`,
      fragmentShader: `uniform sampler2D uTex; uniform vec3 uFogCol, uSunCol; varying vec2 vUv; varying float vShade, vAlpha, vFog, vFwd;
#include <common>
#include <logdepthbuf_pars_fragment>
void main(){
  #include <logdepthbuf_fragment>
  float a = texture2D(uTex, vUv).r * vAlpha;
  if (a < 0.01) discard;
  vec3 lit = uSunCol * 1.08, shad = vec3(0.56, 0.6, 0.68);
  vec3 col = mix(shad, lit, clamp(vShade, 0.0, 1.0));
  col += uSunCol * vFwd * 0.35;
  col = mix(col, uFogCol, vFog);
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <encodings_fragment>
}`,
    });
    this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
    this.wind = new THREE.Vector2(6, 2.5); this.off = new THREE.Vector2(); this.sortT = 0;
    this.order = new Int32Array(this.n); for (let i = 0; i < this.n; i++) this.order[i] = i;
    this.dists = new Float32Array(this.n);
  }
  update(dt, cam) {
    this.off.addScaledVector(this.wind, dt); this.uniforms.uOff.value.copy(this.off);
    this.sortT -= dt; if (this.sortT > 0) return; this.sortT = 0.2;
    const T = this.tile, cx = cam.position.x, cz = cam.position.z, cy = cam.position.y, src = this.src, d = this.dists;
    for (let i = 0; i < this.n; i++) {
      const p = src[i];
      let x = p[0] + this.off.x - cx, z = p[2] + this.off.y - cz; x = ((x + T / 2) % T + T) % T - T / 2; z = ((z + T / 2) % T + T) % T - T / 2;
      const y = p[1] - cy; d[i] = x * x + y * y + z * z;
    }
    const ord = Array.from(this.order).sort((a, b) => d[b] - d[a]);
    for (let k = 0; k < this.n; k++) { const p = src[ord[k]]; this.pos[k * 3] = p[0]; this.pos[k * 3 + 1] = p[1]; this.pos[k * 3 + 2] = p[2]; this.dat[k * 4] = p[3]; this.dat[k * 4 + 1] = p[4]; this.dat[k * 4 + 2] = p[5]; this.dat[k * 4 + 3] = p[6]; }
    this.aPos.needsUpdate = true; this.aDat.needsUpdate = true;
  }
  // 0..1 how deep inside a cloud the point is
  density(p) {
    const T = this.tile; let best = 0;
    for (const c of this.clusters) {
      let x = c.x + this.off.x - p.x, z = c.z + this.off.y - p.z; x = ((x + T / 2) % T + T) % T - T / 2; z = ((z + T / 2) % T + T) % T - T / 2;
      const y = (c.y + c.ry * 0.4) - p.y;
      const q = (x * x) / (c.rx * c.rx) + (y * y) / (c.ry * c.ry * 0.6) + (z * z) / (c.rz * c.rz);
      if (q < 1) best = Math.max(best, 1 - q);
    }
    return best;
  }
}

// ---------- Ground props ----------
const PROPS = {};
PROPS.runwayTex = () => MAT.canvasTex(256, 4096, (g, w, h) => {
  g.fillStyle = '#3b3c3d'; g.fillRect(0, 0, w, h);
  const r = mulberry32(3);
  for (let i = 0; i < 9000; i++) { const v = 45 + r() * 30; g.fillStyle = `rgba(${v},${v},${v},0.35)`; g.fillRect(r() * w, r() * h, 2 + r() * 6, 2 + r() * 12); }
  for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(20,20,20,0.25)'; g.fillRect(w / 2 - 30 + r() * 60, r() * h, 8 + r() * 12, 60 + r() * 200); } // tire marks
  g.fillStyle = '#e8e8e2';
  g.fillRect(6, 0, 4, h); g.fillRect(w - 10, 0, 4, h);
  for (let y = 300; y < h - 300; y += 80) g.fillRect(w / 2 - 2, y, 4, 40);
  for (const end of [0, 1]) {
    const y0 = end ? h - 70 : 20;
    for (let i = 0; i < 8; i++) { g.fillRect(24 + i * 13, y0, 7, 50); g.fillRect(w - 31 - i * 13, y0, 7, 50); }
    g.save(); g.translate(w / 2, end ? h - 130 : 130); if (end) g.rotate(Math.PI);
    g.font = 'bold 54px Arial'; g.textAlign = 'center'; g.fillText(end ? '36' : '18', 0, 20); g.restore();
    for (let k = 0; k < 3; k++) { const yy = end ? h - 380 - k * 120 : 380 + k * 120; g.fillRect(60, yy, 22, 60); g.fillRect(w - 82, yy, 22, 60); }
  }
}, 'runway');
PROPS.concreteMat = null;
PROPS.mats = () => {
  if (PROPS._m) return PROPS._m;
  const M = {
    concrete: new THREE.MeshStandardMaterial({ color: 0x9a9890, roughness: 0.9 }),
    hangar: new THREE.MeshStandardMaterial({ color: 0x8d8f84, roughness: 0.8, metalness: 0.2 }),
    hangarSand: new THREE.MeshStandardMaterial({ color: 0xb5a27e, roughness: 0.85 }),
    building: new THREE.MeshStandardMaterial({ color: 0xd8d0c0, roughness: 0.85 }),
    roof: new THREE.MeshStandardMaterial({ color: 0x6b4a3a, roughness: 0.8 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x2a2c2e, roughness: 0.7 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x334455, roughness: 0.1, metalness: 0.8 }),
    tank: new THREE.MeshStandardMaterial({ color: 0xd8d8d2, roughness: 0.5, metalness: 0.3 }),
    olive: new THREE.MeshStandardMaterial({ color: 0x59603f, roughness: 0.8 }),
    red: new THREE.MeshStandardMaterial({ color: 0xb03228, roughness: 0.7 }),
    radome: new THREE.MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.6 }),
  };
  return (PROPS._m = M);
};

function buildAirbase(world, base) {
  const M = PROPS.mats(), grp = new THREE.Group(), T = world.terrain;
  const y = base.y + 0.15, dir = base.team === 'blue' ? 1 : -1;
  grp.position.set(base.x, y, base.z);
  const rw = new THREE.Mesh(new THREE.PlaneGeometry(60, 3000), new THREE.MeshStandardMaterial({ map: PROPS.runwayTex(), roughness: 0.9 }));
  rw.rotation.x = -Math.PI / 2; rw.receiveShadow = true; grp.add(rw);
  const tw = new THREE.Mesh(new THREE.PlaneGeometry(24, 2700), M.concrete); tw.rotation.x = -Math.PI / 2; tw.position.set(220, 0.05, 0); tw.receiveShadow = true; grp.add(tw);
  for (const zz of [-1250, 0, 1250]) { const c = new THREE.Mesh(new THREE.PlaneGeometry(220, 20), M.concrete); c.rotation.x = -Math.PI / 2; c.position.set(110, 0.04, zz); grp.add(c); }
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(260, 700), M.concrete); apron.rotation.x = -Math.PI / 2; apron.position.set(370, 0.06, 0); apron.receiveShadow = true; grp.add(apron);
  // hardened aircraft shelters
  const shGeo = new THREE.CylinderGeometry(14, 14, 34, 20, 1, false, 0, Math.PI); shGeo.rotateZ(Math.PI / 2); shGeo.rotateY(Math.PI / 2);
  const hm = world.def.type === 'desert' ? M.hangarSand : M.hangar;
  for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(shGeo, hm); s.rotation.y = Math.PI / 2; s.position.set(560, 0, -300 + i * 120); s.castShadow = s.receiveShadow = true; grp.add(s); const d = new THREE.Mesh(new THREE.CircleGeometry(13.5, 16, 0, Math.PI), M.dark); d.position.set(543, 0, -300 + i * 120); d.rotation.y = -Math.PI / 2; grp.add(d); }
  // large hangars
  for (let i = 0; i < 2; i++) { const h = new THREE.Mesh(new THREE.BoxGeometry(70, 22, 60), hm); h.position.set(420, 11, 450 + i * 80); h.castShadow = h.receiveShadow = true; grp.add(h); const rf = new THREE.Mesh(new THREE.CylinderGeometry(35, 35, 60, 18, 1, false, 0, Math.PI), hm); rf.rotation.z = Math.PI / 2; rf.rotation.y = Math.PI / 2; rf.scale.set(1, 1, 0.25); rf.position.set(420, 22, 450 + i * 80); grp.add(rf); }
  // tower
  const tower = new THREE.Mesh(new THREE.BoxGeometry(8, 28, 8), M.building); tower.position.set(330, 14, -480); tower.castShadow = true; grp.add(tower);
  const cab = new THREE.Mesh(new THREE.CylinderGeometry(8, 7, 6, 8), M.glass); cab.position.set(330, 31, -480); grp.add(cab);
  const cabTop = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 1, 8), M.dark); cabTop.position.set(330, 34.5, -480); grp.add(cabTop);
  // buildings
  const bg = new THREE.BoxGeometry(1, 1, 1); const r = mulberry32(base.x | 0);
  const bi = new THREE.InstancedMesh(bg, M.building, 40); const m4 = new THREE.Matrix4();
  for (let i = 0; i < 40; i++) { const w = 15 + r() * 30, h = 5 + r() * 9, d = 12 + r() * 25; m4.compose(new V3(650 + r() * 300, h / 2, -650 + r() * 1300), new QT(), new V3(w, h, d)); bi.setMatrixAt(i, m4); }
  bi.castShadow = bi.receiveShadow = true; grp.add(bi);
  // fuel tanks
  for (let i = 0; i < 5; i++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 12, 20), M.tank); t.position.set(800, 6, 700 + i * 30); t.castShadow = true; grp.add(t); }
  // radar dome
  const rd = new THREE.Mesh(new THREE.SphereGeometry(9, 20, 14), M.radome); rd.position.set(-300, 18, 900); grp.add(rd);
  const rdb = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 12, 12), M.building); rdb.position.set(-300, 6, 900); grp.add(rdb);
  // SAM sites
  for (const sp of [[-500, -900], [-500, 1100]]) for (let k = 0; k < 4; k++) {
    const a = (k / 4) * 6.28, l = new THREE.Mesh(new THREE.BoxGeometry(3, 2.4, 8), M.olive); l.position.set(sp[0] + Math.cos(a) * 30, 1.6, sp[1] + Math.sin(a) * 30); l.rotation.y = a; l.rotation.x = -0.5; grp.add(l);
  }
  // parked aircraft
  const roster = base.team === 'blue' ? BLUE_ROSTER : RED_ROSTER;
  for (let i = 0; i < 4; i++) {
    const def = AIRCRAFT[roster[i]], b = buildAircraftModel(def, base.team);
    b.root.position.set(380, def.len * 0 + 1.55, -200 + i * 40); b.root.rotation.y = Math.PI / 2 * (base.team === 'blue' ? 1 : 1);
    b.root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    for (const n of b.nozzles) if (n.disc) n.disc.material.color.setRGB(0.05, 0.03, 0.02);
    grp.add(b.root);
  }
  grp.rotation.y = base.team === 'blue' ? 0 : Math.PI;
  return grp;
}

function buildTrees() {
  // stylized conifer: stacked cones + trunk with vertex colors
  const parts = [];
  const add = (g, col) => { const c = new Float32Array(g.attributes.position.count * 3); const cc = new THREE.Color(col); for (let i = 0; i < c.length; i += 3) { c[i] = cc.r; c[i + 1] = cc.g; c[i + 2] = cc.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); parts.push(g.index ? g.toNonIndexed() : g); };
  const tr = new THREE.CylinderGeometry(0.25, 0.35, 3, 5); tr.translate(0, 1.5, 0); add(tr, 0x3b2a1e);
  for (let i = 0; i < 3; i++) { const c = new THREE.ConeGeometry(2.6 - i * 0.6, 4.2, 7); c.translate(0, 3.2 + i * 2.2, 0); add(c, i === 2 ? 0x2c4a26 : 0x223b1f); }
  let n = 0; for (const p of parts) n += p.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3); let o = 0;
  for (const p of parts) { p.computeVertexNormals(); pos.set(p.attributes.position.array, o * 3); nor.set(p.attributes.normal.array, o * 3); col.set(p.attributes.color.array, o * 3); o += p.attributes.position.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

class World {
  constructor(renderer, scene, mapId, quality) {
    this.renderer = renderer; this.scene = scene; this.def = MAPS[mapId]; this.quality = quality;
    this.group = new THREE.Group(); scene.add(this.group);
  }
  async build(progress) {
    const def = this.def;
    if (!World.cache[def.id]) { const t = new Terrain(def); await t.generate((f) => progress && progress(f * 0.85)); World.cache[def.id] = t; }
    this.terrain = World.cache[def.id];
    progress && progress(0.88);
    this.sunDir = sunVector(def);
    // fog
    this.scene.fog = new THREE.Fog(def.fogCol, def.fogA, def.fogB);
    this.scene.background = new THREE.Color(def.horizon);
    // lights
    this.sun = new THREE.DirectionalLight(def.sunCol, def.sunI);
    this.sun.castShadow = this.quality !== 'low';
    const sm = this.quality === 'high' ? 2048 : 1024;
    this.sun.shadow.mapSize.set(sm, sm);
    const sc = this.sun.shadow.camera; sc.left = -90; sc.right = 90; sc.top = 90; sc.bottom = -90; sc.near = 10; sc.far = 3000;
    this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.05;
    this.group.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(def.hemiSky, def.hemiGround, def.hemiI); this.group.add(this.hemi);
    // sky + env
    this.sky = new Sky(def, false); this.group.add(this.sky.mesh);
    const envScene = new THREE.Scene(); const envSky = new Sky(def, true); envScene.add(envSky.mesh);
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.env = pm.fromScene(envScene, 0.02).texture; pm.dispose();
    this.scene.environment = this.env;
    // terrain
    this.tr = new TerrainRenderer(this.terrain, this.quality); this.group.add(this.tr.mesh);
    // water
    if (def.water) {
      const wm = new THREE.MeshStandardMaterial({ color: 0x1d3a4a, roughness: 0.06, metalness: 0.2, envMapIntensity: 1.2 });
      this.water = new THREE.Mesh(new THREE.PlaneGeometry(300000, 300000), wm); this.water.rotation.x = -Math.PI / 2; this.water.position.y = def.water; this.water.receiveShadow = true;
      this.group.add(this.water);
    }
    // clouds
    this.clouds = new Clouds(def, this.quality, this.sunDir); this.group.add(this.clouds.mesh);
    if (def.cirrus) {
      const ct = MAT.canvasTex(512, 512, (g) => {
        const r = mulberry32(77); g.clearRect(0, 0, 512, 512);
        for (let i = 0; i < 220; i++) { const x = r() * 512, y = r() * 512, l = 60 + r() * 160, a = 0.03 + r() * 0.06, lw = 3 + r() * 12, c1 = (r() - 0.5) * 40, c2 = (r() - 0.5) * 30;
          for (const ox of [-512, 0, 512]) for (const oy of [-512, 0, 512]) { g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + l * 0.5, y + oy + c1, x + ox + l, y + oy + c2); g.stroke(); } }
      }, 'cirrus');
      ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(6, 6);
      const cm = new THREE.MeshBasicMaterial({ map: ct, transparent: true, opacity: def.cirrus * 0.6, depthWrite: false, fog: true, color: 0xffffff, side: THREE.DoubleSide });
      this.cirrus = new THREE.Mesh(new THREE.PlaneGeometry(160000, 160000), cm); this.cirrus.rotation.x = Math.PI / 2; this.cirrus.position.y = 10800; this.cirrus.renderOrder = 4;
      this.group.add(this.cirrus);
    }
    progress && progress(0.92);
    // airbases + installations
    for (const b of this.terrain.bases) this.group.add(buildAirbase(this, b));
    this.buildInstallations();
    // trees (mountains)
    if (def.type === 'mountains' && this.quality !== 'low') {
      const tg = buildTrees(); const tm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
      this.treeMax = this.quality === 'high' ? 9000 : 5000;
      this.trees = new THREE.InstancedMesh(tg, tm, this.treeMax); this.trees.count = 0; this.trees.frustumCulled = false; this.trees.receiveShadow = true;
      this.group.add(this.trees); this.treeCell = null;
    }
    progress && progress(1);
  }
  buildInstallations() {
    const M = PROPS.mats(), r = mulberry32(this.def.seed + 5), T = this.terrain, desert = this.def.type === 'desert';
    const houseGeo = new THREE.BoxGeometry(1, 1, 1);
    const roofGeo = new THREE.ConeGeometry(0.75, 0.5, 4); roofGeo.rotateY(Math.PI / 4);
    const total = 900, houses = new THREE.InstancedMesh(houseGeo, M.building, total), roofs = desert ? null : new THREE.InstancedMesh(roofGeo, M.roof, total);
    let n = 0; const m4 = new THREE.Matrix4(), q = new QT();
    for (let v = 0; v < 26 && n < total; v++) {
      // find a fairly flat, low location
      let x, z, tries = 0, ok = false;
      while (tries++ < 30) { x = (r() - 0.5) * WORLD * 0.8; z = (r() - 0.5) * WORLD * 0.8; const nn = T.normal(x, z); const h = T.height(x, z); if (nn.y > 0.97 && (desert || (h > (this.def.water || 0) + 20 && h < 1200))) { ok = true; break; } }
      if (!ok) continue;
      const cnt = 15 + Math.floor(r() * 30);
      for (let i = 0; i < cnt && n < total; i++) {
        const a = r() * 6.28, d = Math.sqrt(r()) * 380, hx = x + Math.cos(a) * d, hz = z + Math.sin(a) * d, hy = T.height(hx, hz);
        const w = 7 + r() * 10, dd = 7 + r() * 10, hh = desert ? 3 + r() * 4 : 4 + r() * 3;
        q.setFromAxisAngle(UP, r() * 6.28);
        m4.compose(new V3(hx, hy + hh / 2 - 0.5, hz), q, new V3(w, hh, dd)); houses.setMatrixAt(n, m4);
        if (roofs) { m4.compose(new V3(hx, hy + hh - 0.5 + 1.8, hz), q, new V3(w * 1.15, 7, dd * 1.15)); roofs.setMatrixAt(n, m4); }
        n++;
      }
    }
    houses.count = n; houses.receiveShadow = true; this.group.add(houses);
    if (roofs) { roofs.count = n; this.group.add(roofs); }
    // radar stations / comm towers on ridges
    for (let i = 0; i < 10; i++) {
      const x = (r() - 0.5) * WORLD * 0.7, z = (r() - 0.5) * WORLD * 0.7, y = T.height(x, z);
      const g = new THREE.Group(); g.position.set(x, y, z);
      const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.6, 60, 4), M.red); tw.position.y = 30; g.add(tw);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 16, 12), M.radome); dome.position.set(25, 10, 0); g.add(dome);
      const bl = new THREE.Mesh(new THREE.BoxGeometry(20, 6, 12), M.building); bl.position.set(-20, 3, 0); g.add(bl);
      this.group.add(g);
    }
  }
  updateTrees(cam) {
    if (!this.trees) return;
    const C = 250, R = 12, cx = Math.floor(cam.position.x / C), cz = Math.floor(cam.position.z / C);
    const key = cx + ',' + cz;
    if (this.treeCell === key) return; this.treeCell = key;
    if (cam.position.y - this.terrain.height(cam.position.x, cam.position.z) > 6000) { this.trees.count = 0; return; }
    const T = this.terrain, m4 = new THREE.Matrix4(), q = new QT(), s = new V3(), p = new V3();
    let n = 0;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      if (i * i + j * j > R * R) continue;
      const gx = cx + i, gz = cz + j; const rr = mulberry32((gx * 73856093) ^ (gz * 19349663));
      const veg = T.bil(T.veg, gx * C + C / 2, gz * C + C / 2);
      const cnt = Math.floor(veg * 16);
      for (let k = 0; k < cnt && n < this.treeMax; k++) {
        const x = (gx + rr()) * C, z = (gz + rr()) * C;
        const h = T.height(x, z); if (h < (this.def.water || 0) + 3) continue;
        const sc = 0.8 + rr() * 0.9; q.setFromAxisAngle(UP, rr() * 6.28);
        m4.compose(p.set(x, h - 0.5, z), q, s.set(sc, sc * (0.9 + rr() * 0.5), sc)); this.trees.setMatrixAt(n++, m4);
      }
    }
    this.trees.count = n; this.trees.instanceMatrix.needsUpdate = true;
  }
  update(dt, cam, focus) {
    this.sky.mesh.position.copy(cam.position);
    this.sky.uniforms.uAlt.value = cam.position.y;
    this.tr.update(cam);
    this.clouds.update(dt, cam);
    if (this.water) { this.water.position.x = cam.position.x; this.water.position.z = cam.position.z; }
    if (this.cirrus) { this.cirrus.position.x = cam.position.x; this.cirrus.position.z = cam.position.z; this.cirrus.material.map.offset.set(cam.position.x / 160000 * 6, -cam.position.z / 160000 * 6); }
    const f = focus || cam.position;
    this.sun.position.copy(f).addScaledVector(this.sunDir, 1500); this.sun.target.position.copy(f); this.sun.target.updateMatrixWorld();
    this.updateTrees(cam);
  }
  dispose() {
    this.scene.remove(this.group);
    this.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    if (this.env) this.env.dispose();
  }
}
World.cache = {};
