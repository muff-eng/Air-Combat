// ---------- Aircraft materials: procedural camouflage + panel lines shader ----------
const MAT = {};
const GLSL_NOISE = `
float hash13(vec3 p){ p = fract(p*0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hash13(i), hash13(i+vec3(1,0,0)), f.x), mix(hash13(i+vec3(0,1,0)), hash13(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i+vec3(0,0,1)), hash13(i+vec3(1,0,1)), f.x), mix(hash13(i+vec3(0,1,1)), hash13(i+vec3(1,1,1)), f.x), f.y), f.z); }
float fbm3(vec3 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
`;

MAT.skin = function (paint, isFin) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: paint.metal ?? 0.35, roughness: paint.rough ?? 0.55, envMapIntensity: 0.9 });
  const u = {
    uC1: { value: new THREE.Color(paint.c1) }, uC2: { value: new THREE.Color(paint.c2 ?? paint.c1) }, uC3: { value: new THREE.Color(paint.c3 ?? paint.c2 ?? paint.c1) },
    uBelly: { value: new THREE.Color(paint.belly ?? paint.c1) }, uBellyAmt: { value: paint.belly !== undefined ? 1 : 0 },
    uType: { value: paint.type || 0 }, uScale: { value: paint.scale || 0.25 }, uPanel: { value: paint.panel ?? 1 },
    uBurnZ: { value: paint.burnZ ?? 99 }, uRadomeZ: { value: paint.radomeZ ?? -99 }, uRadomeCol: { value: new THREE.Color(paint.radome ?? paint.c1) },
    uTeam: { value: new THREE.Color(paint.team || 0x3f8cff) }, uBand: { value: isFin ? 1 : 0 }, uBandY: { value: new THREE.Vector2(paint.bandY0 ?? 2, paint.bandY1 ?? 3) },
    uFinStripe: { value: paint.finStripe || 0 },
  };
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 apos; varying vec3 vApos; varying vec3 vAn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvApos = apos; vAn = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform vec3 uC1,uC2,uC3,uBelly,uRadomeCol,uTeam; uniform float uBellyAmt,uType,uScale,uPanel,uBurnZ,uRadomeZ,uBand,uFinStripe; uniform vec2 uBandY;
varying vec3 vApos; varying vec3 vAn;
${GLSL_NOISE}
float gline(float v, float w){ float fw = fwidth(v); float d = abs(fract(v + 0.5) - 0.5); return (1.0 - smoothstep(w - fw, w + fw, d)) * (1.0 - smoothstep(0.08, 0.25, fw)); }
`)
      .replace('#include <color_fragment>', `#include <color_fragment>
vec3 P = vApos; vec3 N = normalize(vAn);
vec3 col = uC1;
float n1 = fbm3(P * uScale + vec3(3.1, 7.7, 1.3));
float n2 = fbm3(P * uScale * 1.3 + vec3(11.0, 2.0, 5.0));
if (uType > 0.5 && uType < 1.5) { col = mix(uC1, uC2, smoothstep(0.47, 0.53, n1)); }
else if (uType > 1.5 && uType < 2.5) { col = mix(uC1, uC2, smoothstep(0.45, 0.5, n1)); col = mix(col, uC3, smoothstep(0.52, 0.57, n2)); }
else if (uType > 2.5 && uType < 3.5) { vec3 q = floor(P * 2.2) / 2.2; float a = fbm3(q * uScale * 2.0); float b = fbm3(q * uScale * 2.6 + 9.0);
  col = mix(uC1, uC2, step(0.5, a)); col = mix(col, uC3, step(0.56, b)); }
else if (uType > 3.5) { col = mix(uC1, uC2, step(0.5, n1)); col = mix(col, uC3, step(0.58, n2)); }
// light underside
col = mix(col, uBelly, uBellyAmt * smoothstep(-0.05, -0.45, N.y));
// radome
float rad = step(P.z, uRadomeZ); col = mix(col, uRadomeCol, rad);
// team band on fin tips
float band = uBand * smoothstep(uBandY.x - 0.02, uBandY.x + 0.02, P.y) * (1.0 - smoothstep(uBandY.y - 0.02, uBandY.y + 0.02, P.y));
col = mix(col, uTeam, band);
float stripe = uFinStripe * uBand * (smoothstep(uBandY.x - 0.36, uBandY.x - 0.32, P.y) * (1.0 - smoothstep(uBandY.x - 0.26, uBandY.x - 0.22, P.y)));
col = mix(col, vec3(0.95), stripe);
// panel lines (staggered grid, triplanar by normal)
float zc = P.z / 1.15; float cell = floor(zc);
float off = hash12(vec2(cell, 3.0));
float lz = gline(zc + 0.0, 0.012);
float side = abs(N.x) > abs(N.y) ? 1.0 : 0.0;
float tv = mix(P.x / 0.85 + off * 0.5, P.y / 0.62 + off * 0.5, side);
float lt = gline(tv, 0.015);
vec2 pcell = vec2(cell, floor(tv));
float h = hash12(pcell * 1.7 + 4.0);
float pl = max(lz, lt);
// access hatches
vec2 pf = vec2(fract(zc), fract(tv));
float hatch = step(0.86, h) * max(gline(pf.x * 2.6 - 0.32, 0.04 ) * step(0.22, pf.y) * step(pf.y, 0.78), gline(pf.y * 2.6 - 0.32, 0.04) * step(0.22, pf.x) * step(pf.x, 0.78));
// rivets
float rv = 0.0; { float fw = fwidth(P.z * 9.0); if (fw < 0.3) { float rd = length(vec2(fract(tv * 6.0) - 0.5, (fract(zc + 0.5) - 0.5) * 6.6)); rv = (1.0 - smoothstep(0.08, 0.14, rd)) * 0.5 * (1.0 - smoothstep(0.1, 0.3, fw)); } }
float pan = clamp(pl + hatch * 0.8, 0.0, 1.0) * uPanel;
col *= (0.92 + 0.08 * h) * (1.0 - 0.28 * pan) * (1.0 - 0.12 * rv * uPanel);
// weathering & streaks
float grime = vnoise(P * vec3(2.0, 2.0, 0.35) + 5.0);
col *= 0.94 + 0.08 * grime;
float burn = smoothstep(uBurnZ, uBurnZ + 1.6, P.z);
col = mix(col, vec3(0.16, 0.14, 0.13), burn * 0.65);
diffuseColor.rgb *= col;
`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor + pan * 0.12 + (grime - 0.5) * 0.12 - rad * 0.15, 0.05, 1.0);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
metalnessFactor = clamp(metalnessFactor + burn * 0.35 - rad * 0.2, 0.0, 1.0);`);
  };
  m.customProgramCacheKey = () => 'acskin';
  return m;
};

MAT.common = null;
MAT.getCommon = function () {
  if (MAT.common) return MAT.common;
  const C = {};
  C.dark = new THREE.MeshStandardMaterial({ color: 0x0b0c0d, roughness: 0.9, metalness: 0.0 });
  C.intake = new THREE.MeshStandardMaterial({ color: 0x2a2c2e, roughness: 0.8, metalness: 0.1, side: THREE.DoubleSide });
  C.metal = new THREE.MeshStandardMaterial({ color: 0x6b6762, roughness: 0.38, metalness: 0.85 });
  C.nozzle = new THREE.MeshStandardMaterial({ color: 0x5a524a, roughness: 0.42, metalness: 0.85 });
  C.nozzleIn = new THREE.MeshStandardMaterial({ color: 0x1a1512, roughness: 0.8, metalness: 0.3, side: THREE.BackSide });
  C.glow = new THREE.MeshBasicMaterial({ color: 0xff7a2a, toneMapped: false });
  C.gear = new THREE.MeshStandardMaterial({ color: 0xd8d8d4, roughness: 0.45, metalness: 0.4 });
  C.chrome = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.15, metalness: 1.0 });
  C.tire = new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.9 });
  C.door = new THREE.MeshStandardMaterial({ color: 0xbfc2c2, roughness: 0.5, metalness: 0.3 });
  C.seat = new THREE.MeshStandardMaterial({ color: 0x1d1f1c, roughness: 0.85 });
  C.helmet = new THREE.MeshStandardMaterial({ color: 0x4a5238, roughness: 0.6 });
  C.visor = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.05, metalness: 0.9 });
  C.frame = new THREE.MeshStandardMaterial({ color: 0x2c2f31, roughness: 0.5, metalness: 0.5 });
  C.pylon = null; // per aircraft skin
  C.glass = new THREE.MeshStandardMaterial({ color: 0x9fb8c8, roughness: 0.02, metalness: 0.6, transparent: true, opacity: 0.32, envMapIntensity: 2.2, depthWrite: false });
  C.glassGold = new THREE.MeshStandardMaterial({ color: 0xd9a548, roughness: 0.03, metalness: 0.95, transparent: true, opacity: 0.55, envMapIntensity: 2.5, depthWrite: false });
  C.lightR = new THREE.MeshBasicMaterial({ color: 0xff2020, toneMapped: false });
  C.lightG = new THREE.MeshBasicMaterial({ color: 0x20ff40, toneMapped: false });
  C.lightW = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  C.tank = new THREE.MeshStandardMaterial({ color: 0x9a9e9f, roughness: 0.5, metalness: 0.3 });
  C.sensor = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.1, metalness: 0.8 });
  C.bayIn = new THREE.MeshStandardMaterial({ color: 0xc8cac4, roughness: 0.6, metalness: 0.2 });
  return (MAT.common = C);
};

// ---------- Decal textures ----------
MAT.texCache = {};
MAT.canvasTex = function (w, h, draw, key) {
  if (key && MAT.texCache[key]) return MAT.texCache[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
  if (key) MAT.texCache[key] = t;
  return t;
};
function drawStar(g, cx, cy, R, r, pts = 5, rot = -Math.PI / 2) {
  g.beginPath();
  for (let i = 0; i < pts * 2; i++) { const a = rot + (i * Math.PI) / pts; const rr = i % 2 ? r : R; g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  g.closePath();
}
MAT.decal = function (kind, text, color) {
  const key = kind + '|' + (text || '') + '|' + (color || '');
  if (kind === 'usstar') return MAT.canvasTex(512, 256, (g, w, h) => {
    // star-and-bar insignia (blue team)
    const cx = 256, cy = 128, R = 96;
    g.fillStyle = '#2a3f78'; g.fillRect(cx - 230, cy - 42, 460, 84);
    g.fillStyle = '#f2f2f2'; g.fillRect(cx - 214, cy - 30, 428, 60);
    g.fillStyle = '#2f6ee8'; g.fillRect(cx - 214, cy - 12, 428, 24);
    g.beginPath(); g.arc(cx, cy, R + 10, 0, 7); g.fillStyle = '#2a3f78'; g.fill();
    g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fillStyle = '#2f6ee8'; g.fill();
    drawStar(g, cx, cy, R * 0.98, R * 0.38); g.fillStyle = '#f2f2f2'; g.fill();
  }, key);
  if (kind === 'redstar') return MAT.canvasTex(256, 256, (g) => {
    drawStar(g, 128, 132, 124, 50); g.fillStyle = '#ffffff'; g.fill();
    drawStar(g, 128, 132, 110, 44); g.fillStyle = '#c8102e'; g.fill();
    drawStar(g, 128, 132, 92, 37); g.fillStyle = '#e8222c'; g.fill();
  }, key);
  if (kind === 'num') return MAT.canvasTex(256, 128, (g, w, h) => {
    g.font = 'bold 96px Arial Black, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 12; g.strokeStyle = '#f2f2f2'; g.strokeText(text, w / 2, h / 2 + 4);
    g.fillStyle = color || '#d01a22'; g.fillText(text, w / 2, h / 2 + 4);
  }, key);
  if (kind === 'tail') return MAT.canvasTex(256, 256, (g, w, h) => {
    g.textAlign = 'center'; g.fillStyle = color || '#2b2f33';
    g.font = 'bold 92px Arial'; g.fillText(text.split('|')[0], w / 2, 108);
    g.font = 'bold 36px Arial'; g.fillText(text.split('|')[1] || '', w / 2, 168);
    g.fillStyle = '#2f6ee8'; g.fillRect(28, 196, 200, 22);
  }, key);
  if (kind === 'warn') return MAT.canvasTex(128, 128, (g) => {
    g.strokeStyle = '#c21d1d'; g.lineWidth = 8; g.beginPath(); g.moveTo(64, 10); g.lineTo(118, 112); g.lineTo(10, 112); g.closePath(); g.stroke();
    g.fillStyle = '#c21d1d'; g.font = 'bold 22px Arial'; g.textAlign = 'center'; g.fillText('RESCUE', 64, 98);
  }, key);
};
MAT.decalMat = function (tex, opacity = 0.95) {
  return new THREE.MeshStandardMaterial({ map: tex, transparent: true, opacity, roughness: 0.6, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -4, depthWrite: false });
};
// Create a decal plane positioned at p (aircraft station coords) with normal n, up vector, size
MAT.decalMesh = function (mat, p, n, up, w, h) {
  const g = new THREE.PlaneGeometry(w, h);
  const m = new THREE.Mesh(g, mat);
  const N = new V3(...n).normalize(), U = new V3(...up).normalize();
  const R = new V3().crossVectors(U, N).normalize(); U.crossVectors(N, R);
  const mat4 = new THREE.Matrix4().makeBasis(R, U, N);
  m.quaternion.setFromRotationMatrix(mat4);
  m.position.set(p[0], p[1], p[2] - MK.ZC).addScaledVector(N, 0.02);
  m.renderOrder = 2;
  return m;
};
