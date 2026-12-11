// ---------- First-person cockpits: a unique panel layout and 3D fit for every aircraft ----------
// Canvas panel 1024x512 (outline cut by alpha), redrawn ~12 Hz. 3D: tub, consoles, coaming, HUD/sight, hoods, stick, throttle, seat handles.
const CK_CFG = {
  f22:   { W: 0.88, top: -0.19, z: -0.74, tilt: 0.34, tub: 0.44, glare: 0.24, hud: 'wide', stick: 'side', thr: 2, grip: 'us', console: '#262b2f', 
    shape: [[0, 46], [70, 0], [954, 0], [1024, 46], [1024, 512], [0, 512]] },
  f15:   { W: 0.82, top: -0.18, z: -0.72, tilt: 0.3, tub: 0.42, glare: 0.22, hud: 'std', stick: 'center', thr: 2, grip: 'us', console: '#2b3236', ufc: 'ufc',
    shape: [[0, 0], [1024, 0], [1024, 512], [600, 512], [600, 462], [424, 462], [424, 512], [0, 512]] },
  f14:   { W: 0.84, top: -0.17, z: -0.73, tilt: 0.28, tub: 0.43, glare: 0.24, hud: 'std', stick: 'center', thr: 2, grip: 'us', console: '#34393c',
    shape: [[0, 34], [330, 34], [350, 0], [674, 0], [694, 34], [1024, 34], [1024, 512], [0, 512]] },
  f4:    { W: 0.76, top: -0.16, z: -0.7, tilt: 0.24, tub: 0.4, glare: 0.2, hud: 'sight', stick: 'center', thr: 2, grip: 'us', console: '#2e3133', hood: [512, 150, 112, 0.07],
    shape: [[0, 92], [330, 92], [350, 0], [674, 0], [694, 92], [1024, 92], [1024, 440], [640, 440], [640, 512], [384, 512], [384, 440], [0, 440]] },
  su57:  { W: 0.9, top: -0.19, z: -0.75, tilt: 0.33, tub: 0.45, glare: 0.25, hud: 'wide', stick: 'center', thr: 2, grip: 'ru', console: '#2b3338',
    shape: [[40, 0], [984, 0], [1024, 40], [1024, 512], [0, 512], [0, 40]] },
  mig31: { W: 0.82, top: -0.17, z: -0.72, tilt: 0.28, tub: 0.42, glare: 0.24, hud: 'std', stick: 'center', thr: 2, grip: 'ru', console: '#3b5658', hood: [515, 122, 124, 0.05],
    shape: [[0, 40], [370, 40], [384, 0], [646, 0], [660, 40], [1024, 40], [1024, 512], [0, 512]] },
  mig29: { W: 0.78, top: -0.17, z: -0.7, tilt: 0.27, tub: 0.4, glare: 0.21, hud: 'std', stick: 'center', thr: 2, grip: 'ru', console: '#41615f',
    shape: [[24, 0], [1000, 0], [1024, 60], [1024, 512], [0, 512], [0, 60]] },
  mig21: { W: 0.7, top: -0.15, z: -0.66, tilt: 0.22, tub: 0.36, glare: 0.17, hud: 'asp', stick: 'center', thr: 1, grip: 'ru', console: '#3a5551', hood: [512, 135, 100, 0.08],
    shape: [[140, 80], [372, 80], [392, 0], [632, 0], [652, 80], [884, 80], [884, 512], [140, 512]] },
};
function shade(hex, f) { const c = new THREE.Color(hex); if (f < 0) c.multiplyScalar(1 + f); else c.lerp(new THREE.Color(1, 1, 1), f); return '#' + c.getHexString(); }

class Cockpit {
  constructor(ac) {
    this.ac = ac; const def = ac.def, ck = def.cockpit; this.ck = ck; this.cfg = CK_CFG[def.id] || CK_CFG.f15; this.ru = !!ck.ru;
    const C = this.cfg, eye = ac.model.info.eye; this.eye = new V3(eye[0], eye[1], eye[2] - def.zc);
    const g = this.group = new THREE.Group(); g.position.copy(this.eye); g.visible = false; ac.model.root.add(g);
    const pc = new THREE.Color(ck.panel), M = (c, r = 0.85, m = 0.1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
    const tubM = M(pc.clone().multiplyScalar(0.6)), darkM = M(0x15181a, 0.9), coamM = M(0x101214, 0.95), metalM = M(0x3a3d40, 0.5, 0.6), gripM = M(0x1d1d1d, 0.6);
    this.mats = [tubM, darkM];
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, par = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); par.add(m); return m; };
    const W = C.W, H = W * 0.5, T = C.tilt, tw = C.tub;
    this.panelW = W; this.panelH = H;
    const top = new V3(0, C.top, C.z), down = new V3(0, -Math.cos(T), Math.sin(T)), nrm = new V3(0, Math.sin(T), Math.cos(T));
    const pp = (px, py) => top.clone().add(new V3((px / 1024 - 0.5) * W, 0, 0)).addScaledVector(down, (py / 512) * H);
    // tub walls, canopy sill rails, floor
    for (const s of [-1, 1]) {
      add(new THREE.BoxGeometry(0.04, 0.5, 1.7), tubM, s * tw, -0.44, 0.0);
      add(new THREE.BoxGeometry(0.07, 0.035, 1.7), metalM, s * (tw - 0.01), -0.19, 0.0);
      add(new THREE.BoxGeometry(0.03, 0.34, 0.42), tubM, s * (W / 2 + 0.02), C.top - 0.17, C.z + 0.14);
    }
    add(new THREE.BoxGeometry(tw * 2, 0.04, 1.7), darkM, 0, -0.98, 0.0);
    // side consoles
    const conM = new THREE.MeshStandardMaterial({ map: this.consoleTex(), roughness: 0.8 }), cw = tw - 0.13;
    for (const s of [-1, 1]) { add(new THREE.BoxGeometry(cw, 0.04, 0.78), conM, s * (tw - cw * 0.5 - 0.02), -0.5, 0.06); add(new THREE.BoxGeometry(cw, 0.12, 0.78), tubM, s * (tw - cw * 0.5 - 0.02), -0.58, 0.06); }
    this.conX = tw - cw * 0.5 - 0.02;
    // main instrument panel (shaped canvas)
    this.cv = document.createElement('canvas'); this.cv.width = 1024; this.cv.height = 512; this.cx = this.cv.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.encoding = THREE.sRGBEncoding; this.tex.anisotropy = 4;
    const pm = new THREE.MeshBasicMaterial({ map: this.tex, color: 0xd4d4d4, alphaTest: 0.5, side: THREE.DoubleSide });
    const pc0 = pp(512, 256); add(new THREE.PlaneGeometry(W, H), pm, pc0.x, pc0.y, pc0.z, -T);
    const recM = M(pc.clone().multiplyScalar(0.42), 0.9), back = add(new THREE.BoxGeometry(W, H, 0.02), recM, pc0.x, pc0.y, pc0.z, -T); back.position.addScaledVector(nrm, -0.07);
    const pb = pp(512, 512), bh = pb.y + 0.98; add(new THREE.BoxGeometry(W + 0.04, bh, 0.04), recM, 0, -0.98 + bh / 2, pb.z - 0.06);
    // glareshield / coaming with rounded lip
    const gs = new THREE.Shape(), gw = W / 2 + 0.03, gd = C.glare;
    gs.moveTo(-gw, 0); gs.lineTo(gw, 0); gs.lineTo(gw * 0.9, gd * 0.7); gs.quadraticCurveTo(0, gd * 1.2, -gw * 0.9, gd * 0.7); gs.closePath();
    const gGeo = new THREE.ExtrudeGeometry(gs, { depth: 0.02, bevelEnabled: false }); gGeo.rotateX(-Math.PI / 2);
    add(gGeo, coamM, 0, C.top, C.z + 0.035);
    add(new THREE.CylinderGeometry(0.014, 0.014, W + 0.06, 10), M(0x0c0d0e, 0.7), 0, C.top + 0.012, C.z + 0.012, 0, 0, Math.PI / 2);
    // HUD / gunsight
    const glassM = new THREE.MeshStandardMaterial({ color: 0xa8e0d0, transparent: true, opacity: 0.17, roughness: 0.05, metalness: 0.6, depthWrite: false, side: THREE.DoubleSide });
    const hz = C.z - 0.06, hy = C.top + 0.03;
    if (C.hud === 'wide' || C.hud === 'std') {
      const w = C.hud === 'wide' ? 0.22 : 0.17, h = C.hud === 'wide' ? 0.17 : 0.15;
      add(new THREE.BoxGeometry(w + 0.04, 0.07, 0.15), darkM, 0, hy, hz);
      add(new THREE.PlaneGeometry(w, h), glassM, 0, hy + 0.035 + h / 2, hz - 0.02, -0.18);
      if (C.hud === 'std') add(new THREE.PlaneGeometry(w * 0.9, h * 0.8), glassM, 0, hy + 0.03 + h * 0.4, hz + 0.03, -0.32);
      for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.012, h + 0.02, 0.02), metalM, s * (w / 2 + 0.006), hy + 0.035 + h / 2, hz - 0.02, -0.18);
      if (C.hud === 'wide') add(new THREE.BoxGeometry(w + 0.02, 0.012, 0.02), metalM, 0, hy + 0.045 + h, hz - 0.05, -0.18);
    } else if (C.hud === 'sight') { // F-4 lead-computing optical sight
      add(new THREE.BoxGeometry(0.13, 0.11, 0.16), darkM, 0, hy + 0.02, hz + 0.01);
      add(new THREE.PlaneGeometry(0.11, 0.1), glassM, 0, hy + 0.12, hz - 0.03, -0.5);
      add(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 10), metalM, 0.05, hy + 0.09, hz + 0.05, Math.PI / 2);
    } else { // MiG-21 ASP-PF gyro gunsight with angled reflector
      add(new THREE.BoxGeometry(0.15, 0.12, 0.2), M(0x2a2e2c, 0.6, 0.3), 0, hy + 0.03, hz);
      add(new THREE.BoxGeometry(0.1, 0.05, 0.08), darkM, 0, hy + 0.11, hz + 0.04);
      add(new THREE.PlaneGeometry(0.13, 0.1), glassM, 0, hy + 0.16, hz - 0.02, -0.75);
      add(new THREE.BoxGeometry(0.03, 0.06, 0.06), M(0x6b1d1a, 0.6), -0.09, hy + 0.04, hz + 0.05);
    }
    // up-front control panel under the HUD
    if (C.ufc) add(new THREE.BoxGeometry(0.17, 0.05, 0.04), new THREE.MeshStandardMaterial({ map: this.ufcTex(), roughness: 0.7 }), 0, C.top + 0.0, C.z + 0.05, -0.6);
    // SPO-15 RWR head on Russian 4th/5th gen coamings
    if (this.ru && def.id !== 'mig21') add(new THREE.BoxGeometry(0.1, 0.045, 0.05), new THREE.MeshStandardMaterial({ map: this.spoTex(), roughness: 0.6 }), W * 0.33, C.top + 0.045, C.z - 0.02, -0.5);
    // radar / CRT sun hood
    if (C.hood) {
      const [px, py, pr, len] = C.hood, r = pr / 1024 * W * 1.04, c = pp(px, py).addScaledVector(nrm, len / 2);
      const hood = add(new THREE.CylinderGeometry(r * 1.04, r, len, 24, 1, true, Math.PI * 0.32, Math.PI * 1.36), M(0x0e0f10, 0.95), c.x, c.y, c.z);
      hood.material.side = THREE.DoubleSide; hood.quaternion.setFromUnitVectors(new V3(0, 1, 0), nrm);
    }
    // stick
    this.stick = new THREE.Group();
    if (C.stick === 'side') this.stick.position.set(this.conX, -0.48, 0.0); else this.stick.position.set(0, -0.93, -0.28);
    const sl = C.stick === 'side' ? 0.1 : 0.52;
    add(new THREE.CylinderGeometry(0.013, 0.017, sl, 10), metalM, 0, sl / 2, 0, 0, 0, 0, this.stick);
    const grip = new THREE.Group(); grip.position.y = sl; grip.rotation.x = 0.22; this.stick.add(grip);
    add(new THREE.CylinderGeometry(0.021, 0.025, 0.12, 10), gripM, 0, 0.06, 0, 0, 0, 0, grip);
    add(new THREE.SphereGeometry(0.024, 10, 8), gripM, 0, 0.125, 0.005, 0, 0, 0, grip);
    add(new THREE.BoxGeometry(0.008, 0.03, 0.02), M(0x8a1a12, 0.6), 0, 0.07, -0.028, 0, 0, 0, grip);
    add(new THREE.CylinderGeometry(0.006, 0.006, 0.012, 6), M(0x888888, 0.4, 0.6), 0.008, 0.14, 0, 0, 0, 0, grip);
    if (C.grip === 'ru') add(new THREE.TorusGeometry(0.03, 0.004, 6, 14, Math.PI), metalM, 0, 0.05, -0.03, 0, Math.PI / 2, 0, grip);
    if (C.stick !== 'side') add(new THREE.SphereGeometry(0.06, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), M(0x1a1a18, 1), 0, 0, 0, 0, 0, 0, this.stick);
    g.add(this.stick);
    // throttle quadrant
    this.thr = new THREE.Group(); this.thr.position.set(-this.conX, -0.48, 0.06);
    add(new THREE.BoxGeometry(0.05, 0.012, 0.26), metalM, 0, -0.005, 0.02, 0, 0, 0, this.thr);
    for (let i = 0; i < C.thr; i++) add(new THREE.BoxGeometry(0.014, 0.1, 0.02), darkM, C.thr > 1 ? (i - 0.5) * 0.034 : 0, 0.05, 0, 0, 0, 0, this.thr);
    add(new THREE.BoxGeometry(C.thr > 1 ? 0.085 : 0.055, 0.05, 0.065), gripM, 0, 0.115, 0, 0, 0, 0, this.thr);
    g.add(this.thr);
    // ejection handles (US: centre loop between knees, RU: twin side handles)
    const hm = new THREE.MeshStandardMaterial({ map: this.stripeTex(), roughness: 0.7 });
    if (this.ru) { for (const s of [-1, 1]) add(new THREE.TorusGeometry(0.035, 0.008, 6, 12, Math.PI), hm, s * 0.2, -0.78, 0.18, 0, Math.PI / 2, 0); }
    else add(new THREE.TorusGeometry(0.045, 0.009, 6, 14, Math.PI), hm, 0, -0.82, 0.12, -0.4, 0, 0);
    // pilot legs + kneeboard
    const legM = M(def.team === 'red' ? 0x4e5a3f : 0x5b5f45, 0.9);
    for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(0.068, 0.062, 0.52, 10), legM, s * 0.12, -0.84, -0.22, 1.28, 0, 0); add(new THREE.SphereGeometry(0.07, 10, 8), legM, s * 0.12, -0.8, -0.46); }
    add(new THREE.BoxGeometry(0.13, 0.008, 0.18), new THREE.MeshStandardMaterial({ map: this.kneeTex(), roughness: 0.9 }), 0.13, -0.73, -0.3, 0.3, 0, 0);
    // windscreen frame posts for framed canopies
    if (def.id === 'mig21' || def.id === 'f4' || def.id === 'mig31') {
      const fM = M(0x24282a, 0.7), fr = def.id === 'mig21' ? 0.02 : 0.016;
      for (const s of [-1, 1]) add(new THREE.CylinderGeometry(fr, fr, 0.5, 6), fM, s * (W * 0.36), 0.04, C.z + 0.05, 0.5, 0, s * 0.4);
    }
    if (def.id === 'mig21') add(new THREE.BoxGeometry(0.05, 0.03, 0.12), M(0x5a6a6a, 0.2, 0.8), 0, 0.2, -0.34, 0.25); // periscope mirror
    g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; o.frustumCulled = false; } });
    this.t = 0; this.draw();
  }
  // ---------- static textures ----------
  consoleTex() {
    const C = this.cfg, ru = this.ru;
    return MAT.canvasTex(256, 512, (g) => {
      g.fillStyle = C.console; g.fillRect(0, 0, 256, 512);
      const r = mulberry32(C.console.charCodeAt(2) * 31 + (ru ? 5 : 9)); let y = 6;
      while (y < 470) {
        const h = 40 + Math.floor(r() * 3) * 18;
        g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(6, y, 244, h); g.strokeStyle = 'rgba(255,255,255,.14)'; g.strokeRect(6, y, 244, h);
        for (const [sx, sy] of [[10, y + 4], [242, y + 4], [10, y + h - 6], [242, y + h - 6]]) { g.fillStyle = '#777'; g.fillRect(sx, sy, 3, 3); }
        const n = 3 + Math.floor(r() * 3);
        for (let k = 0; k < n; k++) {
          const x = 28 + k * (200 / (n - 1)), yy = y + h / 2 + 4, t = r();
          if (t < 0.4) { g.fillStyle = '#0d0d0d'; g.beginPath(); g.arc(x, yy, 10, 0, 7); g.fill(); g.fillStyle = '#9a9a9a'; g.fillRect(x - 1.5, yy - 10, 3, 9); }
          else if (t < 0.75) { g.fillStyle = '#d8d8d8'; g.fillRect(x - 3, yy - 11, 6, 22); g.fillStyle = '#555'; g.fillRect(x - 6, yy - 2, 12, 4); }
          else { g.fillStyle = ru ? '#b33' : '#c9a227'; g.fillRect(x - 8, yy - 8, 16, 16); g.fillStyle = '#111'; g.fillRect(x - 5, yy - 5, 10, 10); }
          g.fillStyle = 'rgba(235,235,235,.7)'; g.font = '9px sans-serif'; g.textAlign = 'center';
          g.fillText(ru ? ['ВКЛ', 'ОТКЛ', 'РЛС', 'АП', 'СВЕТ', 'НАВ'][k % 6] : ['ON', 'OFF', 'NAV', 'RDR', 'LTS', 'COMM'][k % 6], x, y + 12);
        }
        y += h + 6;
      }
    }, 'ckcon_' + this.ac.def.id);
  }
  ufcTex() {
    const icp = this.cfg.ufc === 'icp';
    return MAT.canvasTex(256, 96, (g) => {
      g.fillStyle = '#1c1f21'; g.fillRect(0, 0, 256, 96); g.fillStyle = '#071007'; g.fillRect(14, 8, 228, 24);
      g.fillStyle = '#4cff7c'; g.font = 'bold 14px monospace'; g.fillText(icp ? 'COM1 251.0  NAV 2' : 'UHF 243.0  TCN 61X', 20, 25);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) { g.fillStyle = '#3b4044'; g.fillRect(16 + c * 38, 40 + r * 18, 32, 14); g.fillStyle = '#d6d6d6'; g.font = '10px sans-serif'; g.fillText('123456789*0#ABCDEF'[r * 6 + c], 28 + c * 38, 51 + r * 18); }
    }, 'ckufc_' + this.cfg.ufc);
  }
  spoTex() { return MAT.canvasTex(128, 64, (g) => { g.fillStyle = '#1b1e1d'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#5a1d14'; for (let i = 0; i < 10; i++) g.fillRect(8 + i * 11, 8, 8, 8); g.fillStyle = '#5a4a14'; g.beginPath(); g.moveTo(64, 26); g.lineTo(44, 54); g.lineTo(84, 54); g.fill(); }, 'ckspo'); }
  stripeTex() { return MAT.canvasTex(64, 16, (g) => { g.fillStyle = '#e8c21a'; g.fillRect(0, 0, 64, 16); g.fillStyle = '#111'; for (let x = -16; x < 64; x += 12) { g.beginPath(); g.moveTo(x, 16); g.lineTo(x + 6, 16); g.lineTo(x + 22, 0); g.lineTo(x + 16, 0); g.fill(); } }, 'ckstripe'); }
  kneeTex() {
    const ru = this.ru;
    return MAT.canvasTex(128, 176, (g) => {
      g.fillStyle = '#e9e4d6'; g.fillRect(0, 0, 128, 176); g.fillStyle = '#333'; g.fillRect(0, 0, 128, 14); g.fillStyle = '#222'; g.font = 'bold 10px sans-serif';
      (ru ? ['ПОЛЁТНОЕ ЗАДАНИЕ', 'КУРС 270', 'H 9000', 'ОСТАТОК 1200'] : ['MISSION CARD', 'BULLS 270/40', 'ANGELS 30', 'BINGO 4.0']).forEach((t, i) => g.fillText(t, 8, 34 + i * 18));
      g.strokeStyle = '#999'; for (let y = 110; y < 170; y += 12) { g.beginPath(); g.moveTo(8, y); g.lineTo(120, y); g.stroke(); }
    }, 'ckknee' + (ru ? 'r' : 'u'));
  }
  setVisible(on) {
    this.group.visible = on;
    this.ac.model.root.traverse((o) => { if (o.isMesh && o.userData.cockpitHide && !o.userData.cockpitKeep) o.visible = !on; });
    for (const f of this.ac.flames) f.visible = true;
  }
  update(dt) {
    const c = this.ac.ctl;
    this.stick.rotation.x = -c.pitch * 0.26; this.stick.rotation.z = -c.roll * 0.28;
    this.thr.position.z = 0.12 - c.thr * 0.17;
    this.t -= dt; if (this.t <= 0) { this.t = 1 / 12; this.draw(); }
  }
  // ---------- panel drawing ----------
  draw() {
    const g = this.cx, C = this.cfg, s = C.shape;
    g.save(); g.clearRect(0, 0, 1024, 512);
    g.beginPath(); g.moveTo(s[0][0], s[0][1]); for (let i = 1; i < s.length; i++) g.lineTo(s[i][0], s[i][1]); g.closePath(); g.clip();
    const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, shade(this.ck.panel, 0.06)); gr.addColorStop(1, shade(this.ck.panel, -0.3)); g.fillStyle = gr; g.fillRect(0, 0, 1024, 512);
    g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 8; g.stroke(); g.lineWidth = 1;
    (Cockpit.LAYOUT[this.ac.def.id] || Cockpit.LAYOUT.f15).call(this, g);
    g.restore(); g.textAlign = 'left';
    this.tex.needsUpdate = true;
  }
  // ---------- instrument helpers ----------
  plate(g, x, y, w, h) { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x, y, w, h); g.strokeStyle = 'rgba(255,255,255,.1)'; g.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1); for (const [sx, sy] of [[x + 4, y + 4], [x + w - 7, y + 4], [x + 4, y + h - 7], [x + w - 7, y + h - 7]]) { g.fillStyle = 'rgba(200,200,200,.5)'; g.fillRect(sx, sy, 3, 3); } }
  label(g, t, x, y, size = 11, col = 'rgba(240,240,240,.85)') { g.fillStyle = col; g.font = `bold ${size}px sans-serif`; g.textAlign = 'center'; g.fillText(t, x, y); g.textAlign = 'left'; }
  mfdFrame(g, x, y, w, h, title, col = '#3cff8a', ru) {
    g.fillStyle = '#0b0d0e'; g.fillRect(x - 16, y - 16, w + 32, h + 32);
    g.fillStyle = '#1a1d1f'; g.fillRect(x - 13, y - 13, w + 26, h + 26);
    const nb = Math.max(4, Math.round(w / 52)), nv = Math.max(3, Math.round(h / 52));
    for (let i = 0; i < nb; i++) { const bx = x + 6 + i * (w - 12) / nb, bw = (w - 12) / nb - 6; g.fillStyle = '#2c3135'; g.fillRect(bx, y - 12, bw, 8); g.fillRect(bx, y + h + 4, bw, 8); }
    for (let i = 0; i < nv; i++) { const by = y + 10 + i * (h - 20) / nv; g.fillStyle = '#2c3135'; g.fillRect(x - 12, by, 8, 18); g.fillRect(x + w + 4, by, 8, 18); }
    g.fillStyle = ru ? '#040a12' : '#020604'; g.fillRect(x, y, w, h);
    g.font = 'bold 13px monospace'; g.fillStyle = col; g.textAlign = 'left'; if (title) g.fillText(title, x + 6, y + 15);
  }
  crt(g, x, y, w, h, round) {
    g.fillStyle = '#0a0a0a'; g.beginPath(); if (round) g.arc(x + w / 2, y + h / 2, w / 2 + 12, 0, 7); else g.rect(x - 12, y - 12, w + 24, h + 24); g.fill();
    g.fillStyle = '#021006'; g.beginPath(); if (round) g.arc(x + w / 2, y + h / 2, w / 2, 0, 7); else g.rect(x, y, w, h); g.fill();
  }
  bezel(g, cx, cy, r) { g.fillStyle = '#090909'; g.beginPath(); g.arc(cx, cy, r + 7, 0, 7); g.fill(); for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2; g.fillStyle = '#555'; g.beginPath(); g.arc(cx + Math.cos(a) * (r + 11), cy + Math.sin(a) * (r + 11), 2.5, 0, 7); g.fill(); } }
  dial(g, cx, cy, r, v, max, label, opts = {}) {
    this.bezel(g, cx, cy, r);
    g.fillStyle = '#151515'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
    const a0 = opts.a0 ?? -Math.PI * 0.75, span = opts.span ?? Math.PI * 1.5, n = opts.ticks || 10, full = span > Math.PI * 1.99;
    if (opts.red !== undefined) { g.strokeStyle = '#d02818'; g.lineWidth = r * 0.07; g.beginPath(); g.arc(cx, cy, r * 0.88, a0 - Math.PI / 2 + span * opts.red, a0 - Math.PI / 2 + span); g.stroke(); }
    g.strokeStyle = '#e8e8e8'; g.fillStyle = '#e8e8e8'; g.font = `${Math.round(r * 0.2)}px sans-serif`; g.textAlign = 'center';
    for (let i = 0; i <= n * 2; i++) {
      const a = a0 + span * i / (n * 2), big = i % 2 === 0; g.lineWidth = big ? 2 : 1;
      g.beginPath(); g.moveTo(cx + Math.sin(a) * r * 0.93, cy - Math.cos(a) * r * 0.93); g.lineTo(cx + Math.sin(a) * r * (big ? 0.78 : 0.86), cy - Math.cos(a) * r * (big ? 0.78 : 0.86)); g.stroke();
      if (big && opts.labels !== false && !(full && i === n * 2)) g.fillText(opts.lab ? opts.lab(i / 2) : Math.round(max * i / (n * 2)), cx + Math.sin(a) * r * 0.62, cy - Math.cos(a) * r * 0.62 + r * 0.07);
    }
    g.font = `bold ${Math.round(r * 0.16)}px sans-serif`; g.fillStyle = '#b8b8b8'; g.fillText(label, cx, cy + r * 0.42);
    if (opts.digits !== undefined) { g.fillStyle = '#000'; g.fillRect(cx - r * 0.42, cy + r * 0.12, r * 0.84, r * 0.2); g.fillStyle = '#fff'; g.font = `bold ${Math.round(r * 0.17)}px monospace`; g.fillText(opts.digits, cx, cy + r * 0.28); }
    const vs = Array.isArray(v) ? v : [v];
    vs.forEach((vv, k) => { const a = a0 + span * clamp(vv / max, 0, opts.wrap ? 1e9 : 1), L = k ? 0.55 : 0.84; g.strokeStyle = k ? '#d0d0d0' : (opts.needle || '#fff'); g.lineWidth = k ? 5 : 3; g.beginPath(); g.moveTo(cx - Math.sin(a) * r * 0.12, cy + Math.cos(a) * r * 0.12); g.lineTo(cx + Math.sin(a) * r * L, cy - Math.cos(a) * r * L); g.stroke(); });
    g.fillStyle = '#2a2a2a'; g.beginPath(); g.arc(cx, cy, r * 0.08, 0, 7); g.fill(); g.textAlign = 'left'; g.lineWidth = 1;
    const gl = g.createLinearGradient(cx - r, cy - r, cx + r, cy + r); gl.addColorStop(0, 'rgba(255,255,255,.09)'); gl.addColorStop(0.5, 'rgba(255,255,255,0)'); g.fillStyle = gl; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
  }
  att() { const a = this.ac, up = _v2.set(0, 1, 0).applyQuaternion(a.quat), rt = _v3.set(1, 0, 0).applyQuaternion(a.quat); return { pitch: Math.asin(clamp(a.fwd.y, -1, 1)), bank: Math.atan2(-rt.y, up.y) }; }
  adi(g, cx, cy, r, opts = {}) {
    const { pitch, bank } = this.att();
    this.bezel(g, cx, cy, r);
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip(); g.translate(cx, cy); g.rotate(bank);
    const off = pitch / DEG * r / 30;
    g.fillStyle = opts.sky || '#3a7bd0'; g.fillRect(-r * 2, -r * 3 + off, r * 4, r * 3); g.fillStyle = opts.gnd || '#6b4a2a'; g.fillRect(-r * 2, off, r * 4, r * 3);
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(-r * 2, off); g.lineTo(r * 2, off); g.stroke(); g.lineWidth = 1;
    g.fillStyle = '#fff'; g.font = `${Math.round(r * 0.13)}px sans-serif`; g.textAlign = 'center';
    for (let k = -60; k <= 60; k += 10) { if (!k) continue; const yy = off - k * r / 30, w = k % 20 ? 0.18 : 0.32; g.beginPath(); g.moveTo(-r * w, yy); g.lineTo(r * w, yy); g.stroke(); if (!(k % 20)) g.fillText(Math.abs(k), r * 0.45, yy + 4); }
    g.restore();
    g.strokeStyle = '#ddd'; g.lineWidth = 2; for (const b of [-60, -45, -30, -20, -10, 0, 10, 20, 30, 45, 60]) { const aa = (b - 90) * DEG, o = b % 30 ? 0.94 : 0.99; g.beginPath(); g.moveTo(cx + Math.cos(aa) * r * 0.86, cy + Math.sin(aa) * r * 0.86); g.lineTo(cx + Math.cos(aa) * r * o, cy + Math.sin(aa) * r * o); g.stroke(); }
    const ba = -Math.PI / 2 + bank, wc = opts.wing || '#ffcc00'; g.fillStyle = wc; g.beginPath(); g.moveTo(cx + Math.cos(ba) * r * 0.84, cy + Math.sin(ba) * r * 0.84); g.lineTo(cx + Math.cos(ba + 0.06) * r * 0.72, cy + Math.sin(ba + 0.06) * r * 0.72); g.lineTo(cx + Math.cos(ba - 0.06) * r * 0.72, cy + Math.sin(ba - 0.06) * r * 0.72); g.fill();
    g.strokeStyle = wc; g.lineWidth = 3.5; g.beginPath(); g.moveTo(cx - r * 0.58, cy); g.lineTo(cx - r * 0.2, cy); g.lineTo(cx - r * 0.1, cy + r * 0.09); g.moveTo(cx + r * 0.58, cy); g.lineTo(cx + r * 0.2, cy); g.lineTo(cx + r * 0.1, cy + r * 0.09); g.stroke();
    g.beginPath(); g.arc(cx, cy, 3, 0, 7); g.fill(); g.lineWidth = 1;
    if (opts.label) this.label(g, opts.label, cx, cy + r + 26, 11);
  }
  hsi(g, cx, cy, r) {
    const a = this.ac, hd = a.heading, ru = this.ru;
    this.bezel(g, cx, cy, r); g.fillStyle = '#121212'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
    g.save(); g.translate(cx, cy); g.rotate(-hd); g.strokeStyle = '#eee'; g.fillStyle = '#eee'; g.textAlign = 'center'; g.font = `bold ${Math.round(r * 0.16)}px sans-serif`;
    const L = ru ? ['С', '3', '6', 'В', '12', '15', 'Ю', '21', '24', 'З', '30', '33'] : ['N', '3', '6', 'E', '12', '15', 'S', '21', '24', 'W', '30', '33'];
    for (let k = 0; k < 72; k++) { const aa = k * 5 * DEG, big = k % 6 === 0; g.lineWidth = big ? 2 : 1; g.beginPath(); g.moveTo(Math.sin(aa) * r * 0.94, -Math.cos(aa) * r * 0.94); g.lineTo(Math.sin(aa) * r * (big ? 0.8 : 0.87), -Math.cos(aa) * r * (big ? 0.8 : 0.87)); g.stroke();
      if (big) { g.save(); g.rotate(aa); g.fillText(L[k / 6], 0, -r * 0.62); g.restore(); } }
    const G = a.game, o = G.objectives && G.objectives.find((q) => !q.done);
    if (o) { g.rotate(Math.atan2(o.pos.x - a.pos.x, -(o.pos.z - a.pos.z))); g.strokeStyle = '#ffcc33'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -r * 0.7); g.lineTo(0, r * 0.76); g.stroke(); g.fillStyle = '#ffcc33'; g.beginPath(); g.moveTo(0, -r * 0.8); g.lineTo(-7, -r * 0.64); g.lineTo(7, -r * 0.64); g.fill(); }
    g.restore();
    g.fillStyle = '#ffcc00'; g.beginPath(); g.moveTo(cx, cy - 10); g.lineTo(cx - 8, cy + 8); g.lineTo(cx + 8, cy + 8); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx, cy - r + 1); g.lineTo(cx - 6, cy - r - 9); g.lineTo(cx + 6, cy - r - 9); g.fill();
    g.lineWidth = 1; g.textAlign = 'left';
  }
  tapeV(g, x, y, w, h, v, max, label, col = '#3cff8a') {
    g.fillStyle = '#080808'; g.fillRect(x, y, w, h); g.strokeStyle = '#444'; g.strokeRect(x, y, w, h);
    const f = clamp(v / max, 0, 1); g.fillStyle = col; g.fillRect(x + 4, y + h - 4 - (h - 8) * f, w - 8, (h - 8) * f);
    g.strokeStyle = 'rgba(255,255,255,.35)'; for (let k = 1; k < 10; k++) { const yy = y + h - 4 - (h - 8) * k / 10; g.beginPath(); g.moveTo(x, yy); g.lineTo(x + (k % 5 ? 5 : 9), yy); g.stroke(); }
    this.label(g, label, x + w / 2, y + h + 13, 10);
  }
  lampGrid(g, x, y, cols, cw, ch, items) {
    items.forEach(([t, on, c], i) => { const xx = x + (i % cols) * (cw + 4), yy = y + Math.floor(i / cols) * (ch + 4); g.fillStyle = on ? c : '#232323'; g.fillRect(xx, yy, cw, ch); g.strokeStyle = '#000'; g.strokeRect(xx, yy, cw, ch); g.fillStyle = on ? '#000' : '#5a5a5a'; g.font = `bold ${Math.min(12, Math.round(ch * 0.5))}px sans-serif`; g.textAlign = 'center'; g.fillText(t, xx + cw / 2, yy + ch / 2 + 4); });
    g.textAlign = 'left';
  }
  warnItems() {
    const a = this.ac, bl = (a.game.time % 0.6) < 0.35, low = a.def.fuel && a.fuelTotal < a.def.fuel * 0.2, s = [a.warn.missile && bl, a.warn.lock, a.hp / a.maxHp < 0.3, a.gearA > 0.5, a.ab > 0.3, a.stalled, low, a.comp.eng < 0.3, a.G > a.def.fm.gLim * 0.95];
    const t = this.ru ? ['РАКЕТА', 'ОБЛУЧ', 'ПОЖАР', 'ШАССИ', 'ФОРСАЖ', 'СРЫВ', 'ОСТАТОК', 'ДВИГ', 'ПЕРЕГР'] : ['MSL', 'LOCK', 'FIRE', 'GEAR', 'AB', 'STALL', 'BINGO', 'ENG', 'OVER G'];
    const c = ['#ff2a1a', '#ffa020', '#ff2a1a', '#3cff6a', '#ffa020', '#ffa020', '#ffa020', '#ff2a1a', '#ffa020'];
    return t.map((x, i) => [x, !!s[i], c[i]]);
  }
  rwrScope(g, cx, cy, r) {
    const a = this.ac, hd = a.heading;
    this.bezel(g, cx, cy, r); g.fillStyle = '#020a04'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
    g.strokeStyle = 'rgba(60,255,120,.35)'; g.beginPath(); g.arc(cx, cy, r * 0.5, 0, 7); g.stroke(); g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx + r, cy); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r); g.stroke();
    const sym = { f22: '22', f15: '15', f14: '14', f4: 'F4', su57: '57', mig31: '31', mig29: '29', mig21: '21' };
    g.font = `bold ${Math.max(10, Math.round(r * 0.2))}px monospace`; g.textAlign = 'center';
    for (const e of [...a.warn.searchers, ...a.warn.lockers]) {
      const lk = a.warn.lockers.includes(e), b = Math.atan2(e.pos.x - a.pos.x, -(e.pos.z - a.pos.z)) - hd, rr = r * (lk ? 0.42 : 0.76);
      const x = cx + Math.sin(b) * rr, y = cy - Math.cos(b) * rr; g.fillStyle = lk ? '#ff5030' : e.isGround ? '#ffd070' : '#4cff7c'; g.fillText(sym[e.def.id] || e.def.rwr || 'U', x, y + 5);
      if (lk) { g.strokeStyle = '#ff5030'; g.beginPath(); g.arc(x, y, r * 0.18, 0, 7); g.stroke(); }
    }
    for (const m of a.warn.missiles) { const b = Math.atan2(m.pos.x - a.pos.x, -(m.pos.z - a.pos.z)) - hd; g.fillStyle = '#ff2a1a'; g.fillText('M', cx + Math.sin(b) * r * 0.25, cy - Math.cos(b) * r * 0.25 + 5); }
    g.textAlign = 'left'; this.label(g, this.ru ? 'СПО' : 'RWR', cx, cy + r + 24, 11);
  }
  spo15(g, x, y, w, h) { // "Beryoza" sector lights, power bar, type lamps
    const a = this.ac, hd = a.heading, sec = [0, 0, 0, 0, 0, 0, 0, 0]; let maxP = 0;
    for (const e of [...a.warn.searchers, ...a.warn.lockers]) { const b = wrapPi(Math.atan2(e.pos.x - a.pos.x, -(e.pos.z - a.pos.z)) - hd), i = clamp(Math.floor((b + Math.PI) / (Math.PI / 4)), 0, 7); sec[i] = a.warn.lockers.includes(e) ? 2 : Math.max(sec[i], 1); maxP = Math.max(maxP, clamp(1 - a.pos.distanceTo(e.pos) / 60000, 0.1, 1)); }
    g.fillStyle = '#141716'; g.fillRect(x, y, w, h); g.strokeStyle = '#000'; g.lineWidth = 3; g.strokeRect(x, y, w, h); g.lineWidth = 1;
    const cx = x + w / 2 + 12, cy = y + h * 0.6, R = h * 0.3, bl = (a.game.time % 0.5) < 0.3;
    for (let i = 0; i < 8; i++) { const ang = -Math.PI + (i + 0.5) * Math.PI / 4, px = cx + Math.sin(ang) * R * 1.5, py = cy - Math.cos(ang) * R; g.fillStyle = sec[i] === 2 ? (bl ? '#ff3a1a' : '#4a120a') : sec[i] ? '#ff5a2a' : '#3a1712'; g.beginPath(); g.arc(px, py, 6, 0, 7); g.fill(); }
    g.fillStyle = '#c9c2a0'; g.beginPath(); g.moveTo(cx, cy - 14); g.lineTo(cx - 5, cy + 4); g.lineTo(cx - 20, cy + 9); g.lineTo(cx + 20, cy + 9); g.lineTo(cx + 5, cy + 4); g.closePath(); g.fill();
    for (let k = 0; k < 10; k++) { g.fillStyle = k < maxP * 10 ? (k > 6 ? '#ff3a1a' : '#ffb020') : '#2c1f12'; g.fillRect(x + 34 + k * (w - 44) / 10, y + 8, (w - 44) / 10 - 3, 8); }
    [['П', a.warn.searchers.some((e) => !e.isGround)], ['З', a.warn.searchers.some((e) => e.isGround)], ['Н', a.warn.lock], ['Р', a.warn.missile]].forEach(([t, on], i) => { g.fillStyle = on ? '#ffd040' : '#2a2616'; g.fillRect(x + 8, y + 8 + i * (h - 16) / 4, 18, (h - 16) / 4 - 4); g.fillStyle = on ? '#000' : '#665'; g.font = 'bold 10px sans-serif'; g.fillText(t, x + 13, y + 8 + i * (h - 16) / 4 + 12); });
  }
  armament(g, x, y, w) {
    const a = this.ac, st = a.stations.slice().sort((p, q) => p.hp.pos.x - q.hp.pos.x), n = Math.max(st.length, 1), bw = Math.min(46, (w - 12) / n - 4), ru = this.ru;
    this.plate(g, x, y, w, 76);
    st.forEach((s, i) => { const xx = x + 6 + i * (bw + 4), sel = s.slot === a.selected && (s.slot !== 4 || s.wid === a.agSel); g.fillStyle = s.fired ? '#2a2a2a' : sel ? '#3cff6a' : s.slot === 4 ? '#e8c27a' : '#d9d4b0'; g.fillRect(xx, y + 10, bw, 22); g.fillStyle = '#000'; g.font = `bold ${bw < 30 ? 8 : 9}px sans-serif`; g.textAlign = 'center'; if (!s.fired) g.fillText(s.w.name.replace(/^(AIM|AGM|GBU|AA|LAU|R)-/, '').slice(0, 5), xx + bw / 2, y + 25); });
    g.textAlign = 'left';
    this.label(g, ru ? 'ВООРУЖЕНИЕ' : 'ARMAMENT', x + w / 2, y + 48, 11);
    g.fillStyle = a.game.weaponsFree ? '#ff4a2a' : '#3a1510'; g.fillRect(x + 8, y + 54, 34, 14); this.label(g, ru ? 'ГЛ ВКЛ' : 'MASTER', x + 70, y + 65, 10);
    this.label(g, (ru ? 'ПУШКА ' : 'GUN ') + (a.gun ? a.gun.ammo : '—'), x + w - 46, y + 65, 11, '#ffd27a');
  }
  fuelDial(g, cx, cy, r) {
    const a = this.ac, ru = this.ru, tot = a.fuelTotal, k = ru ? 0.001 : 0.00220462, cap = Math.max(a.def.fuel * 1.6, tot) * k;
    this.dial(g, cx, cy, r, tot * k, cap, ru ? 'ТОПЛИВО т' : 'FUEL x1000', { ticks: 8, lab: (i) => Math.round(i * cap / 8), needle: tot < a.def.fuel * 0.2 ? '#ffb020' : '#fff', digits: Math.round(ru ? tot : tot * 2.20462) + '' });
  }
  clock(g, cx, cy, r) { const d = new Date(), h = d.getHours() % 12 + d.getMinutes() / 60, m = d.getMinutes() + d.getSeconds() / 60; this.dial(g, cx, cy, r, [m / 5, h], 12, '', { ticks: 6, a0: 0, span: Math.PI * 2, lab: (i) => (i ? i * 2 : 12), wrap: true }); }
  altDial(g, cx, cy, r) { const ru = this.ru, alt = ru ? this.ac.pos.y : this.ac.pos.y * FT, big = ru ? 30000 : 10000; this.dial(g, cx, cy, r, [(alt % 1000) / 100, (alt % big) / (big / 10)], 10, ru ? 'ВД м' : 'ALT', { ticks: 10, lab: (i) => i % 10, digits: pad(alt, 5) }); }
  vviDial(g, cx, cy, r) { if (this.ru) this.dial(g, cx, cy, r, this.ac.vel.y + 60, 120, 'ВАР м/с', { ticks: 6, lab: (i) => Math.abs(i * 20 - 60) }); else this.dial(g, cx, cy, r, this.ac.vel.y * FT * 60 / 1000 + 6, 12, 'VVI', { ticks: 6, lab: (i) => Math.abs(i * 2 - 6) }); }
  gDial(g, cx, cy, r, lbl = 'G') { this.dial(g, cx, cy, r, this.ac.G + 4, 16, lbl, { ticks: 8, lab: (i) => i * 2 - 4, red: (4 + this.ac.def.fm.gLim) / 16, labels: r > 40 }); }
  eok(i) { return (i ? this.ac.comp.eng2 : this.ac.comp.eng) > 0.2 ? 1 : 0.2; }
  egt() { return 450 + this.ac.rpm * 350 + this.ac.ab * 220; }
  ufd(g, x, y, w = 250, h = 74) {
    const a = this.ac;
    g.fillStyle = '#050805'; g.fillRect(x, y, w, h); g.strokeStyle = '#2a2e31'; g.lineWidth = 4; g.strokeRect(x - 2, y - 2, w + 4, h + 4); g.lineWidth = 1;
    g.fillStyle = '#3cff8a'; g.font = 'bold 14px monospace';
    g.fillText('IAS ' + Math.round((a.ias || 0) * KT) + ' KT  M' + a.mach.toFixed(2), x + 8, y + 22);
    g.fillText('ALT ' + Math.round(a.pos.y * FT) + ' FT  G ' + a.G.toFixed(1), x + 8, y + 44);
    g.fillText('HDG ' + pad(a.heading / DEG, 3) + '  FU ' + (a.fuelTotal * 2.20462 / 1000).toFixed(1) + 'K', x + 8, y + 66);
  }
  keypad(g, x, y, cols, rows, keys, cw = 34, ch = 24) {
    g.fillStyle = '#171a1c'; g.fillRect(x - 6, y - 6, cols * (cw + 5) + 7, rows * (ch + 5) + 7);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const k = keys[r * cols + c]; if (k === undefined) continue; g.fillStyle = '#34393d'; g.fillRect(x + c * (cw + 5), y + r * (ch + 5), cw, ch); g.fillStyle = '#ddd'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillText(k, x + c * (cw + 5) + cw / 2, y + r * (ch + 5) + ch / 2 + 4); }
    g.textAlign = 'left';
  }
  crtADI(g, x, y, w, h, col) { // monochrome CRT attitude display (F-14 VDI)
    const a = this.ac, { pitch, bank } = this.att(), cx = x + w / 2, cy = y + h / 2, k = h / 50, off = pitch / DEG * k;
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(cx, cy); g.rotate(bank);
    g.fillStyle = 'rgba(60,255,120,.10)'; g.fillRect(-w, off, w * 2, h * 2);
    g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 2; g.beginPath(); g.moveTo(-w, off); g.lineTo(w, off); g.stroke(); g.lineWidth = 1; g.font = 'bold 12px monospace'; g.textAlign = 'center';
    for (let p = -60; p <= 60; p += 5) { if (!p) continue; const yy = off - p * k; if (Math.abs(yy) > h) continue; const ww = p % 10 ? w * 0.08 : w * 0.18; if (p < 0) g.setLineDash([5, 4]); g.beginPath(); g.moveTo(-ww, yy); g.lineTo(-w * 0.05, yy); g.moveTo(w * 0.05, yy); g.lineTo(ww, yy); g.stroke(); g.setLineDash([]); if (!(p % 10)) g.fillText(Math.abs(p), ww + 16, yy + 4); }
    g.restore(); g.strokeStyle = col; g.lineWidth = 2.5; g.beginPath(); g.moveTo(cx - 40, cy); g.lineTo(cx - 12, cy); g.lineTo(cx, cy + 10); g.lineTo(cx + 12, cy); g.lineTo(cx + 40, cy); g.stroke(); g.lineWidth = 1;
    g.fillStyle = col; g.font = 'bold 13px monospace'; g.textAlign = 'left'; g.fillText(Math.round((a.ias || 0) * KT), x + 8, cy + 4);
    g.textAlign = 'right'; g.fillText(Math.round(a.pos.y * FT / 10) * 10, x + w - 8, cy + 4); g.textAlign = 'center'; g.fillText(pad(a.heading / DEG, 3), cx, y + 16); g.textAlign = 'left';
  }
  drawRadar(g, x, y, w, h, mono) {
    const a = this.ac, G = a.game, col = mono || '#3cff8a', cx = x + w / 2, by = y + h - 10, R = h - 26;
    const rng = [10000, 20000, 40000, 80000, 160000][a.radar.rangeIdx], hd = Math.atan2(a.fwd.x, -a.fwd.z);
    const P = (p) => { const dx = p.x - a.pos.x, dz = p.z - a.pos.z, d = Math.hypot(dx, dz), b = wrapPi(Math.atan2(dx, -dz) - hd); return d > rng || Math.abs(b) > 1.3 ? null : { x: cx + Math.sin(b) * R * d / rng, y: by - Math.cos(b) * R * d / rng }; };
    g.strokeStyle = col; g.globalAlpha = 0.35; g.lineWidth = 1;
    for (const k of [0.25, 0.5, 0.75, 1]) { g.beginPath(); g.arc(cx, by, R * k, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
    const cn = (a.def.radar.cone || 60) * DEG; g.beginPath(); g.moveTo(cx, by); g.lineTo(cx + Math.sin(cn) * R, by - Math.cos(cn) * R); g.moveTo(cx, by); g.lineTo(cx - Math.sin(cn) * R, by - Math.cos(cn) * R); g.stroke();
    if (a.radarOn && a.def.radar.range) { const sw = Math.sin(G.time * 2.2) * cn; g.globalAlpha = 0.7; g.beginPath(); g.moveTo(cx, by); g.lineTo(cx + Math.sin(sw) * R, by - Math.cos(sw) * R); g.stroke(); }
    g.globalAlpha = 1; g.font = 'bold 12px monospace'; g.fillStyle = col; g.textAlign = 'right'; g.fillText(Math.round(rng / 1000) + (this.ru ? ' КМ' : ' KM'), x + w - 6, y + 15); g.textAlign = 'left';
    if (!a.def.radar.range) g.fillText(this.ru ? 'НЕТ РЛС' : 'NO RADAR', x + 8, y + h - 8); else if (!a.radarOn) g.fillText(this.ru ? 'ИЗЛ ВЫКЛ' : 'SILENT', x + 8, y + h - 8);
    for (const [t] of a.radar.contacts) { if (!t.alive) continue; const s = P(t.pos); if (!s) continue; const lk = t === a.radar.lock; g.fillStyle = lk ? '#ff5040' : col; g.fillRect(s.x - 4, s.y - 4, 8, 8); if (lk) { g.strokeStyle = '#ff5040'; g.strokeRect(s.x - 8, s.y - 8, 16, 16); g.fillText(Math.round(t.pos.y / 100) / 10 + 'K', s.x + 10, s.y); } }
    if (G.picture) for (const [t] of G.picture[a.team]) { if (!t.alive || a.radar.contacts.has(t)) continue; const s = P(t.pos); if (!s) continue; g.strokeStyle = '#ffb43c'; g.strokeRect(s.x - 4, s.y - 4, 8, 8); }
    for (const u of G.ground) { if (!u.alive || !u.seen || u.team === a.team) continue; const s = P(u.pos); if (!s) continue; g.fillStyle = u === a.gLock ? '#ff5040' : '#d0a060'; g.beginPath(); g.moveTo(s.x, s.y - 4); g.lineTo(s.x + 4, s.y); g.lineTo(s.x, s.y + 4); g.lineTo(s.x - 4, s.y); g.fill(); }
  }
  drawSA(g, x, y, w, h, col = '#3cff8a') {
    const a = this.ac, G = a.game, cx = x + w / 2, cy = y + h / 2, R = Math.min(w, h) / 2 - 8, rng = 60000, hd = Math.atan2(a.fwd.x, -a.fwd.z);
    const P = (p) => { const dx = p.x - a.pos.x, dz = p.z - a.pos.z, d = Math.hypot(dx, dz), b = Math.atan2(dx, -dz) - hd; return d > rng ? null : { x: cx + Math.sin(b) * R * d / rng, y: cy - Math.cos(b) * R * d / rng }; };
    g.strokeStyle = col; g.globalAlpha = 0.3; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke(); g.beginPath(); g.arc(cx, cy, R / 2, 0, 7); g.stroke(); g.globalAlpha = 1;
    if (G.objectives) for (const o of G.objectives) { if (o.done) continue; const s = P(o.pos); if (!s) continue; g.strokeStyle = '#ffcc33'; g.strokeRect(s.x - 5, s.y - 5, 10, 10); }
    for (const u of G.ground) {
      if (!u.alive || !u.seen || u.team === a.team) continue; const s = P(u.pos); if (!s) continue;
      if (u.def.radarRange && u.emitting && !u.def.ew) { g.strokeStyle = 'rgba(255,90,60,.5)'; g.beginPath(); g.arc(s.x, s.y, R * 24000 / rng, 0, 7); g.stroke(); }
      g.fillStyle = u === a.gLock ? '#ff5040' : '#d0a060'; g.fillRect(s.x - 2.5, s.y - 2.5, 5, 5);
    }
    for (const t of G.aircraft) {
      if (!t.alive || t === a) continue; const friend = t.team === a.team;
      if (!friend && !(a.radar.contacts.has(t) || (G.picture && G.picture[a.team].has(t)))) continue;
      const s = P(t.pos); if (!s) continue;
      g.fillStyle = friend ? '#4fb4ff' : '#ff5040'; g.beginPath(); if (friend) g.arc(s.x, s.y, 5, 0, 7); else { g.moveTo(s.x, s.y - 6); g.lineTo(s.x + 6, s.y + 5); g.lineTo(s.x - 6, s.y + 5); } g.fill();
    }
    for (const m of G.weapons.missiles) { const s = P(m.pos); if (!s) continue; g.fillStyle = m.target === a ? '#ff3020' : '#fff'; g.fillRect(s.x - 2, s.y - 2, 4, 4); }
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx, cy - 8); g.lineTo(cx - 6, cy + 6); g.lineTo(cx + 6, cy + 6); g.fill();
    g.fillStyle = col; g.font = 'bold 13px monospace'; g.fillText(this.ru ? 'ТАКТ' : 'SA', x + 6, y + 15);
  }
  drawStores(g, x, y, w, h, col = '#3cff8a') {
    const a = this.ac, ru = this.ru; g.font = `bold ${w < 220 ? 12 : 13}px monospace`; g.fillStyle = col; g.fillText(ru ? 'СУО' : 'SMS', x + 6, y + 15);
    let yy = y + 34; const lh = w < 220 ? 17 : 19;
    for (const sl of [1, 2, 3, 4]) { if (!a.slots[sl].length) continue; g.fillStyle = sl === a.selected ? '#fff' : col; g.fillText(`${sl === a.selected ? '>' : ' '}${sl} ${a.slotName(sl).slice(0, 9)} ${a.slotCount(sl)}`, x + 6, yy); yy += lh; }
    g.fillStyle = col; if (a.gun) { g.fillText((ru ? ' ПУШ ' : ' GUN ') + a.gun.ammo, x + 6, yy); yy += lh; }
    g.fillText((ru ? ' ЛТЦ ' : ' FLR ') + a.flares + (ru ? ' ДО ' : ' CHF ') + a.chaff, x + 6, yy); yy += lh;
    if (a.tanks.length && yy < y + h - 8) { g.fillStyle = a.hasTanks ? '#ffd27a' : '#666'; g.fillText((ru ? ' ПТБ ' : ' TANKS ') + (a.hasTanks ? Math.round(a.fuelExt) + 'kg' : (ru ? 'СБРОШ' : 'JETT')), x + 6, yy); yy += lh; }
    if (a.selected === 4 && a.agSel && yy < y + h - 8) { g.fillStyle = '#ffd27a'; const gl = a.gLock && a.gLock.alive; g.fillText(' ' + AG_LABEL[WEAPONS[a.agSel].ag] + ' ' + (gl ? (ru ? 'ЦЕЛЬ ' : 'TGT ') + a.gLock.def.name.split(' ')[0] : (ru ? 'НЕТ ЦЕЛИ' : 'NO DESIG')), x + 6, yy); }
    const cx = x + w * 0.78, cy = y + 34; g.strokeStyle = col; g.globalAlpha = 0.6; g.beginPath(); g.moveTo(cx, cy - 18); g.lineTo(cx - 26, cy + 12); g.lineTo(cx + 26, cy + 12); g.closePath(); g.stroke(); g.globalAlpha = 1;
    a.stations.forEach((s) => { const px = cx + clamp(s.hp.pos.x * 4.2, -28, 28), py = cy + 6 - clamp(s.hp.pos.z, -4, 4) * 2; g.fillStyle = s.fired ? '#333' : s.slot === a.selected ? '#fff' : s.slot === 4 ? '#ffd27a' : col; g.fillRect(px - 2, py - 2, 4, 4); });
  }
  engineTapes(g, x, y, w, h) {
    const a = this.ac, n = a.engineCount, cols = [['RPM', (i) => a.rpm * 100 * this.eok(i), 110], ['TIT', (i) => this.egt() * this.eok(i), 1200], ['FF', (i) => (a.rpm * 60 + a.ab * 140) * this.eok(i), 220]];
    const cw = w / (cols.length * n) - 6; let k = 0;
    for (const [lab, f, max] of cols) for (let i = 0; i < n; i++) { this.tapeV(g, x + k * (cw + 6), y, cw, h - 18, f(i), max, lab + (n > 1 ? (i ? 'R' : 'L') : ''), lab === 'TIT' && a.ab > 0.3 ? '#ffa040' : '#3cff8a'); k++; }
  }
}

// ---------- per-aircraft panel layouts ----------
Cockpit.LAYOUT = {
  f22(g) { // glass: PMFD + 2 MFDs, 2 UFDs, ICP
    const a = this.ac;
    this.ufd(g, 60, 52); this.keypad(g, 404, 36, 6, 3, ['COM1', 'COM2', 'NAV', 'STPT', 'ALT', 'AP', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'ENT', 'CLR']);
    g.fillStyle = '#050805'; g.fillRect(714, 52, 250, 74); g.fillStyle = '#3cff8a'; g.font = 'bold 14px monospace';
    g.fillText('L ' + Math.round(a.rpm * 100 * this.eok(0)) + '%  R ' + Math.round(a.rpm * 100 * this.eok(1)) + '%', 722, 74); g.fillText((a.ab > 0.3 ? 'AB ' : 'MIL ') + ' TIT ' + Math.round(this.egt()), 722, 96); g.fillText(a.radarOn ? 'EMCON 1' : 'EMCON 4', 722, 118);
    this.mfdFrame(g, 62, 180, 236, 236, a.selected === 4 ? '' : 'ATTACK'); if (a.selected === 4) this.drawStores(g, 62, 180, 236, 236); else this.drawRadar(g, 62, 180, 236, 236);
    this.mfdFrame(g, 352, 150, 320, 300, ''); this.drawSA(g, 352, 150, 320, 300);
    this.mfdFrame(g, 726, 180, 236, 236, 'DEFENSE'); this.rwrScope(g, 844, 300, 92); g.fillStyle = '#3cff8a'; g.font = 'bold 12px monospace'; g.fillText('CMS ' + a.flares + '/' + a.chaff, 732, 410);
    this.lampGrid(g, 62, 452, 5, 54, 22, this.warnItems().slice(0, 5)); this.lampGrid(g, 726, 452, 4, 56, 22, this.warnItems().slice(5));
  },
  su57(g) { // glass: two large MFI with Cyrillic, centre data panel
    const a = this.ac, c = '#38e8ff';
    this.mfdFrame(g, 64, 130, 400, 290, 'РЛС', c, true); if (a.selected === 4) this.drawStores(g, 64, 130, 400, 290, c); else this.drawRadar(g, 64, 130, 400, 290, c);
    this.mfdFrame(g, 560, 130, 400, 290, '', c, true); this.drawSA(g, 560, 130, 400, 290, c);
    g.fillStyle = '#040a12'; g.fillRect(410, 22, 204, 80); g.fillStyle = c; g.font = 'bold 14px monospace';
    g.fillText('V ' + Math.round(a.speed * 3.6) + '  M' + a.mach.toFixed(2), 420, 44); g.fillText('H ' + Math.round(a.pos.y) + '  ' + (a.ab > 0.3 ? 'ФОРС' : 'МАКС'), 420, 68); g.fillText('Т ' + (a.fuelTotal / 1000).toFixed(1) + 'т  n ' + a.G.toFixed(1), 420, 92);
    this.keypad(g, 64, 32, 6, 2, ['РЛС', 'ОЛС', 'ПРЦ', 'НАВ', 'ВЗЛ', 'ПОС', 'АП', 'СТБ', 'БОЙ', 'ВЫХ', 'ЗПМ', 'СБР'], 46, 24);
    this.keypad(g, 676, 32, 6, 2, ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'ВВ', 'СБ'], 40, 24);
    this.lampGrid(g, 66, 456, 9, 96, 24, this.warnItems());
  },
  f15(g) { // hybrid: VSD + SMS + armament left, steam flight group centre, RWR + engine stack + fuel right
    const a = this.ac;
    this.mfdFrame(g, 38, 36, 196, 180, 'VSD'); this.drawRadar(g, 38, 36, 196, 180);
    this.mfdFrame(g, 38, 262, 196, 132, ''); this.drawStores(g, 38, 262, 196, 132);
    this.armament(g, 20, 418, 236);
    this.dial(g, 320, 92, 56, (a.ias || 0) * KT, 900, 'KNOTS', { ticks: 9, digits: 'M ' + a.mach.toFixed(2) });
    this.dial(g, 320, 236, 46, a.alpha / DEG, 45, 'AOA', { ticks: 9, red: 0.62 });
    this.adi(g, 462, 142, 78, { label: 'ADI' });
    this.hsi(g, 462, 352, 74);
    this.altDial(g, 604, 92, 56); this.vviDial(g, 604, 236, 46);
    this.clock(g, 320, 372, 36); this.gDial(g, 604, 380, 40);
    this.rwrScope(g, 746, 92, 58);
    for (let i = 0; i < 2; i++) {
      const x = 872 + i * 96;
      this.dial(g, x, 62, 36, a.rpm * 100 * this.eok(i), 110, i ? 'RPM R' : 'RPM L', { ticks: 11, labels: false, digits: Math.round(a.rpm * 100 * this.eok(i)) });
      this.dial(g, x, 160, 34, this.egt() * this.eok(i), 1200, 'FTIT', { ticks: 6, labels: false, digits: Math.round(this.egt() * this.eok(i)) });
      this.dial(g, x, 252, 30, a.ab * 100, 100, 'NOZ', { ticks: 5, labels: false });
    }
    this.fuelDial(g, 920, 400, 62);
    this.lampGrid(g, 680, 300, 2, 76, 22, this.warnItems().slice(0, 8));
  },
  f14(g) { // VDI + HSD CRTs centre, steam left, wing sweep + engine tapes right
    const a = this.ac;
    this.crt(g, 372, 50, 280, 190); this.crtADI(g, 372, 50, 280, 190, '#4cff7c'); this.label(g, 'VDI', 512, 30, 12);
    this.crt(g, 412, 282, 200, 200, true); g.save(); g.beginPath(); g.arc(512, 382, 100, 0, 7); g.clip(); this.drawSA(g, 412, 282, 200, 200, '#4cff7c'); g.restore(); this.label(g, 'HSD', 620, 500, 11);
    this.dial(g, 92, 104, 56, (a.ias || 0) * KT, 900, 'KNOTS', { ticks: 9, digits: 'M ' + a.mach.toFixed(2) });
    this.tapeV(g, 180, 56, 34, 150, a.alpha / DEG, 30, 'AOA', a.alpha / DEG > 22 ? '#ffb020' : '#3cff8a');
    this.altDial(g, 92, 258, 56); this.vviDial(g, 92, 412, 50);
    this.adi(g, 282, 300, 60, { label: 'STBY ADI' }); this.gDial(g, 282, 452, 36);
    const sd = a.fm.sweepDef, sw = lerp(sd.min, sd.max, a.sweep);
    this.dial(g, 756, 110, 56, [sw - 20, sw - 20], 48, 'WING SWEEP', { ticks: 6, lab: (i) => 20 + i * 8, a0: -Math.PI * 0.6, span: Math.PI * 1.2, digits: Math.round(sw) + '°' });
    this.label(g, a.sweepMode.toUpperCase(), 756, 192, 12, '#ffd27a');
    this.rwrScope(g, 756, 290, 54);
    this.engineTapes(g, 848, 54, 160, 240);
    this.fuelDial(g, 916, 400, 62);
    this.lampGrid(g, 690, 380, 2, 64, 20, this.warnItems().slice(0, 6));
  },
  f4(g) { // analog: hooded radar scope, flight group around it, twin engine dials, armament panel
    const a = this.ac;
    this.crt(g, 412, 50, 200, 200, true); g.save(); g.beginPath(); g.arc(512, 150, 100, 0, 7); g.clip(); if (a.selected === 4) this.drawSA(g, 412, 50, 200, 200, '#5cff7a'); else this.drawRadar(g, 412, 50, 200, 200, '#5cff7a'); g.restore();
    this.adi(g, 512, 340, 74);
    this.dial(g, 262, 172, 54, (a.ias || 0) * KT, 900, 'KNOTS', { ticks: 9, digits: 'M ' + a.mach.toFixed(2) });
    this.altDial(g, 762, 172, 54);
    this.dial(g, 106, 170, 48, a.alpha / DEG, 30, 'AOA UNITS', { ticks: 6, red: 0.7 });
    this.vviDial(g, 314, 338, 48); this.hsi(g, 710, 338, 54);
    this.gDial(g, 106, 290, 40, 'ACCEL');
    this.armament(g, 24, 350, 226);
    for (let i = 0; i < 2; i++) { const x = 872 + i * 96; this.dial(g, x, 150, 40, a.rpm * 100 * this.eok(i), 110, i ? 'RPM R' : 'RPM L', { ticks: 11, labels: false, digits: Math.round(a.rpm * 100 * this.eok(i)) }); this.dial(g, x, 250, 36, this.egt() * this.eok(i), 1200, 'EGT', { ticks: 6, labels: false }); }
    this.fuelDial(g, 920, 368, 52);
    this.rwrScope(g, 836, 380, 30);
    this.lampGrid(g, 424, 426, 3, 54, 18, this.warnItems().slice(0, 3));
  },
  mig31(g) { // turquoise: hooded IPV tactical CRT, KPP + PNP, metric dials, twin tacho, SPO-15
    const a = this.ac;
    this.crt(g, 405, 24, 220, 196); this.drawRadar(g, 405, 24, 220, 196, '#5cff7a'); this.label(g, 'ИПВ', 515, 244, 12);
    this.adi(g, 268, 170, 76, { label: 'КПП', sky: '#3e7ec8', gnd: '#2a2a2a', wing: '#ff9a20' });
    this.hsi(g, 515, 370, 84);
    this.dial(g, 92, 104, 56, a.speed * 3.6, 3000, 'КУС км/ч', { ticks: 10, lab: (i) => i * 3, digits: 'M ' + a.mach.toFixed(2) });
    this.altDial(g, 92, 260, 54); this.vviDial(g, 92, 412, 48);
    this.dial(g, 268, 380, 50, a.alpha / DEG, 30, 'УУА α', { ticks: 6, red: 0.7 }); this.gDial(g, 268, 476, 26, 'n');
    this.dial(g, 760, 100, 60, [a.rpm * 100 * this.eok(0), a.rpm * 100 * this.eok(1)], 110, 'ОБОРОТЫ %', { ticks: 11, lab: (i) => i * 10 });
    this.dial(g, 914, 100, 52, this.egt(), 1200, 'Т° ГАЗОВ', { ticks: 6, lab: (i) => i * 2 });
    this.fuelDial(g, 760, 266, 58);
    this.spo15(g, 866, 196, 146, 120);
    this.lampGrid(g, 680, 350, 3, 104, 24, this.warnItems());
    this.armament(g, 700, 440, 300);
  },
  mig29(g) { // light turquoise: SPO-15 top right, small IPV, KPP/PNP column
    const a = this.ac;
    this.adi(g, 392, 140, 84, { label: 'КПП', sky: '#4884c8', gnd: '#5a3c24', wing: '#ff9a20' });
    this.hsi(g, 392, 372, 76);
    this.dial(g, 110, 104, 56, a.speed * 3.6, 1600, 'КУС км/ч', { ticks: 8, lab: (i) => i * 2, digits: 'M ' + a.mach.toFixed(2) });
    this.dial(g, 238, 238, 44, a.alpha / DEG, 30, 'УАП α', { ticks: 6, red: 0.7 });
    this.gDial(g, 110, 260, 50, 'n');
    this.clock(g, 110, 412, 38); this.vviDial(g, 238, 402, 44);
    this.altDial(g, 574, 104, 56);
    this.armament(g, 500, 222, 160);
    this.spo15(g, 700, 70, 290, 120);
    this.crt(g, 714, 236, 150, 120); this.drawRadar(g, 714, 236, 150, 120, '#5cff7a'); this.label(g, 'ИПВ', 789, 376, 11);
    this.dial(g, 954, 262, 44, [a.rpm * 100 * this.eok(0), a.rpm * 100 * this.eok(1)], 110, 'ОБ %', { ticks: 11, labels: false });
    this.dial(g, 954, 388, 40, this.egt(), 1200, 'Т° ГАЗ', { ticks: 6, labels: false });
    this.fuelDial(g, 820, 440, 46);
    this.lampGrid(g, 512, 322, 2, 90, 22, this.warnItems().slice(0, 8));
  },
  mig21(g) { // cramped: hooded RP-22 scope, KPP, dials either side, lamp strip
    const a = this.ac;
    this.crt(g, 422, 45, 180, 180, true); g.save(); g.beginPath(); g.arc(512, 135, 90, 0, 7); g.clip(); this.drawRadar(g, 422, 45, 180, 180, '#7aff8a'); g.restore();
    this.adi(g, 512, 330, 70, { label: 'КПП', sky: '#5a86b8', gnd: '#3a3a3a', wing: '#ffb030' });
    this.dial(g, 318, 160, 52, a.speed * 3.6, 2500, 'КУС км/ч', { ticks: 10, lab: (i) => (i * 2.5).toFixed(0), digits: 'M ' + a.mach.toFixed(2) });
    this.altDial(g, 318, 300, 50); this.vviDial(g, 318, 440, 42);
    this.gDial(g, 206, 150, 38, 'n'); this.clock(g, 206, 260, 32);
    this.dial(g, 706, 160, 52, a.rpm * 100 * this.eok(0), 110, 'ОБОРОТЫ', { ticks: 11, lab: (i) => i * 10 });
    this.dial(g, 706, 300, 48, this.egt() * this.eok(0), 1200, 'Т° ГАЗОВ', { ticks: 6, lab: (i) => i * 2 });
    this.fuelDial(g, 706, 440, 44);
    this.dial(g, 818, 150, 36, a.alpha / DEG, 30, 'α', { ticks: 6, labels: false, red: 0.7 });
    this.lampGrid(g, 776, 210, 1, 92, 20, this.warnItems().slice(0, 7));
    this.lampGrid(g, 160, 330, 1, 92, 20, [['СН ' + (a.gun ? a.gun.ammo : 0), true, '#d9d4b0'], ['ГЛ ВКЛ', a.game.weaponsFree, '#ff4a2a'], ['РС ' + a.slotCount(4), a.slots[4].length > 0, '#e8c27a'], ['Р-' + (a.slotCount(1) + a.slotCount(2)), true, '#d9d4b0']]);
  },
};
