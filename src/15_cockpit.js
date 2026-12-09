// ---------- First-person cockpits (per-aircraft, glass / hybrid / analog) ----------
class Cockpit {
  constructor(ac) {
    this.ac = ac; const def = ac.def, ck = def.cockpit; this.ck = ck;
    const eye = ac.model.info.eye; this.eye = new V3(eye[0], eye[1], eye[2] - def.zc);
    const g = this.group = new THREE.Group(); g.position.copy(this.eye); g.visible = false;
    ac.model.root.add(g);
    const panelCol = new THREE.Color(ck.panel);
    const tubM = new THREE.MeshStandardMaterial({ color: panelCol.clone().multiplyScalar(0.55), roughness: 0.85, metalness: 0.1 });
    const darkM = new THREE.MeshStandardMaterial({ color: 0x15181a, roughness: 0.9 });
    this.mats = [tubM, darkM];
    const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); g.add(m); return m; };
    const wide = ck.style === 'glass' ? 0.84 : 0.76, old = ck.style === 'analog';
    // tub / sills
    add(new THREE.BoxGeometry(0.05, 0.42, 1.6), tubM, -0.42, -0.42, 0.05);
    add(new THREE.BoxGeometry(0.05, 0.42, 1.6), tubM, 0.42, -0.42, 0.05);
    add(new THREE.BoxGeometry(0.9, 0.05, 1.6), darkM, 0, -0.95, 0.05);
    // side consoles
    const conTex = this.consoleTex();
    const conM = new THREE.MeshStandardMaterial({ map: conTex, roughness: 0.8 });
    add(new THREE.BoxGeometry(0.2, 0.04, 0.7), conM, -0.31, -0.5, 0.05);
    add(new THREE.BoxGeometry(0.2, 0.04, 0.7), conM, 0.31, -0.5, 0.05);
    // glareshield
    add(new THREE.BoxGeometry(wide + 0.08, 0.025, 0.36), darkM, 0, -0.145, -0.62);
    // instrument panel (canvas)
    this.cv = document.createElement('canvas'); this.cv.width = 1024; this.cv.height = 512; this.cx = this.cv.getContext('2d');
    this.tex = new THREE.CanvasTexture(this.cv); this.tex.encoding = THREE.sRGBEncoding; this.tex.anisotropy = 4;
    const pm = new THREE.MeshBasicMaterial({ map: this.tex, color: 0xd8d8d8 });
    this.panelW = wide; this.panelH = wide * 0.5;
    const panel = add(new THREE.PlaneGeometry(this.panelW, this.panelH), pm, 0, -0.17 - this.panelH / 2 * Math.cos(0.3), -0.76 + this.panelH / 2 * Math.sin(0.3), -0.3);
    // center pedestal below panel
    add(new THREE.BoxGeometry(0.22, 0.35, 0.3), tubM, 0, -0.62, -0.62);
    // HUD combiner / gunsight
    const glassM = new THREE.MeshStandardMaterial({ color: 0x9fd4c0, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.5, depthWrite: false });
    if (ck.style !== 'analog' || def.id === 'mig29' || def.id === 'mig31') {
      add(new THREE.PlaneGeometry(0.17, 0.15), glassM, 0, -0.03, -0.6, -0.2);
      add(new THREE.BoxGeometry(0.2, 0.06, 0.12), darkM, 0, -0.12, -0.6);
    } else {
      add(new THREE.PlaneGeometry(0.11, 0.1), glassM, 0, -0.05, -0.55, -0.6);
      add(new THREE.BoxGeometry(0.12, 0.09, 0.14), darkM, 0, -0.13, -0.56);
    }
    // stick
    this.stick = new THREE.Group();
    const side = def.id === 'f22';
    if (side) this.stick.position.set(0.31, -0.48, -0.05); else this.stick.position.set(0, -0.92, -0.3);
    const len = side ? 0.12 : 0.5;
    const sg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, len, 8), darkM); sg.position.y = len / 2; this.stick.add(sg);
    const gr = new THREE.Mesh(new THREE.CapsuleGeometry ? new THREE.CapsuleGeometry(0.022, 0.09, 4, 8) : new THREE.CylinderGeometry(0.022, 0.022, 0.12, 8), new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.6 }));
    gr.position.y = len + 0.04; gr.rotation.x = 0.25; this.stick.add(gr);
    const boot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), darkM); this.stick.add(boot);
    g.add(this.stick);
    // throttle
    this.thr = new THREE.Group(); this.thr.position.set(-0.32, -0.48, 0.05);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.03), darkM); tl.position.y = 0.05; this.thr.add(tl);
    const th = new THREE.Mesh(new THREE.BoxGeometry(def.snd.twin ? 0.09 : 0.06, 0.045, 0.06), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.6 })); th.position.y = 0.11; this.thr.add(th);
    g.add(this.thr);
    // canopy bow / frame (front arch) for older jets heavier
    const frameM = new THREE.MeshStandardMaterial({ color: 0x2a2d30, roughness: 0.7 });
    if (old) {
      const fr = 0.022;
      for (const s of [-1, 1]) add(new THREE.CylinderGeometry(fr, fr, 0.5, 6), frameM, s * 0.25, 0.08, -0.6, 0.55, 0, s * 0.42);
      if (def.id === 'mig21') { add(new THREE.CylinderGeometry(fr, fr, 0.62, 6), frameM, 0, 0.12, -0.45, 1.1, 0, 0); add(new THREE.BoxGeometry(0.06, 0.6, 0.02), new THREE.MeshStandardMaterial({ color: 0x353a36, roughness: 0.4, metalness: 0.6 }), 0, 0.1, 0.55); }
    }
    // pilot legs/knees for presence
    const legM = new THREE.MeshStandardMaterial({ color: def.team === 'red' ? 0x4e5a3f : 0x5b5f45, roughness: 0.9 });
    for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(0.065, 0.06, 0.5, 8), legM, s * 0.12, -0.82, -0.25, 1.25, 0, 0); }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = true; o.frustumCulled = false; } });
    this.t = 0; this.draw();
  }
  consoleTex() {
    const key = 'console' + this.ck.panel;
    return MAT.canvasTex(256, 512, (g) => {
      g.fillStyle = this.ck.panel; g.fillRect(0, 0, 256, 512);
      const r = mulberry32(this.ck.panel.length * 31 + 7);
      for (let y = 8; y < 500; y += 60) {
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(6, y, 244, 54); g.strokeStyle = 'rgba(255,255,255,.12)'; g.strokeRect(6, y, 244, 54);
        for (let k = 0; k < 5; k++) { const x = 22 + k * 48, yy = y + 26; if (r() < 0.5) { g.fillStyle = '#111'; g.beginPath(); g.arc(x, yy, 9, 0, 7); g.fill(); g.fillStyle = '#888'; g.fillRect(x - 1, yy - 9, 2, 8); } else { g.fillStyle = '#ccc'; g.fillRect(x - 3, yy - 10, 6, 20); } }
      }
    }, key);
  }
  setVisible(on) {
    this.group.visible = on;
    this.ac.model.root.traverse((o) => { if (o.isMesh && o.userData.cockpitHide && !o.userData.cockpitKeep) o.visible = !on; });
    for (const f of this.ac.flames) f.visible = true;
  }
  update(dt) {
    const c = this.ac.ctl;
    this.stick.rotation.x = -c.pitch * 0.28; this.stick.rotation.z = -c.roll * 0.3;
    this.thr.position.z = 0.1 - c.thr * 0.16;
    this.t -= dt; if (this.t <= 0) { this.t = 1 / 12; this.draw(); }
  }
  // ---------- panel drawing ----------
  draw() {
    const g = this.cx, a = this.ac, ck = this.ck, W = 1024, H = 512;
    g.fillStyle = ck.panel; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 0, W, 12);
    // screws/panel lines
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; g.strokeRect(4, 4, W - 8, H - 8);
    if (ck.style === 'glass') this.drawGlass(g, W, H);
    else if (ck.style === 'hybrid') this.drawHybrid(g, W, H);
    else this.drawAnalog(g, W, H);
    this.tex.needsUpdate = true;
  }
  mfdFrame(g, x, y, w, h, title) {
    g.fillStyle = '#0b0d0e'; g.fillRect(x - 14, y - 14, w + 28, h + 28);
    for (let i = 0; i < 5; i++) { g.fillStyle = '#2a2e31'; g.fillRect(x + 8 + i * (w - 16) / 5, y - 12, (w - 16) / 5 - 8, 9); g.fillRect(x + 8 + i * (w - 16) / 5, y + h + 3, (w - 16) / 5 - 8, 9); }
    g.fillStyle = '#020604'; g.fillRect(x, y, w, h);
    g.font = 'bold 13px monospace'; g.fillStyle = '#3cff8a'; g.textAlign = 'left'; if (title) g.fillText(title, x + 6, y + 15);
  }
  drawRadar(g, x, y, w, h, mono) {
    const a = this.ac, G = a.game, col = mono || '#3cff8a';
    const cx = x + w / 2, by = y + h - 10, R = h - 26;
    const ranges = [10000, 20000, 40000, 80000, 160000], rng = ranges[a.radar.rangeIdx];
    g.strokeStyle = col; g.globalAlpha = 0.35; g.lineWidth = 1;
    for (const k of [0.25, 0.5, 0.75, 1]) { g.beginPath(); g.arc(cx, by, R * k, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
    const cn = (a.def.radar.cone || 60) * DEG; g.beginPath(); g.moveTo(cx, by); g.lineTo(cx + Math.sin(cn) * R, by - Math.cos(cn) * R); g.moveTo(cx, by); g.lineTo(cx - Math.sin(cn) * R, by - Math.cos(cn) * R); g.stroke(); g.globalAlpha = 1;
    const hd = Math.atan2(a.fwd.x, -a.fwd.z);
    g.font = 'bold 12px monospace'; g.fillStyle = col; g.fillText(Math.round(rng / 1000) + ' KM', x + w - 60, y + 15);
    for (const [t, c] of a.radar.contacts) {
      if (!t.alive) continue; const dx = t.pos.x - a.pos.x, dz = t.pos.z - a.pos.z, d = Math.hypot(dx, dz); if (d > rng) continue;
      const b = wrapPi(Math.atan2(dx, -dz) - hd); if (Math.abs(b) > 1.3) continue;
      const px = cx + Math.sin(b) * R * d / rng, py = by - Math.cos(b) * R * d / rng;
      g.fillStyle = t === a.radar.lock ? '#ff5040' : col; g.fillRect(px - 4, py - 4, 8, 8);
      if (t === a.radar.lock) { g.strokeStyle = '#ff5040'; g.strokeRect(px - 8, py - 8, 16, 16); g.fillText(Math.round(t.pos.y / 100) / 10 + 'K', px + 10, py); }
    }
    if (G.picture) for (const [t] of G.picture[a.team]) { if (!t.alive || a.radar.contacts.has(t)) continue; const dx = t.pos.x - a.pos.x, dz = t.pos.z - a.pos.z, d = Math.hypot(dx, dz); if (d > rng) continue; const b = wrapPi(Math.atan2(dx, -dz) - hd); if (Math.abs(b) > 1.3) continue; g.strokeStyle = '#ffb43c'; g.strokeRect(cx + Math.sin(b) * R * d / rng - 4, by - Math.cos(b) * R * d / rng - 4, 8, 8); }
  }
  drawSA(g, x, y, w, h) {
    const a = this.ac, G = a.game; const cx = x + w / 2, cy = y + h / 2, R = Math.min(w, h) / 2 - 8, rng = 60000;
    g.strokeStyle = '#3cff8a'; g.globalAlpha = 0.3; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke(); g.beginPath(); g.arc(cx, cy, R / 2, 0, 7); g.stroke(); g.globalAlpha = 1;
    const hd = Math.atan2(a.fwd.x, -a.fwd.z);
    for (const t of G.aircraft) {
      if (!t.alive || t === a) continue; const friend = t.team === a.team;
      if (!friend && !(a.radar.contacts.has(t) || (G.picture && G.picture[a.team].has(t)))) continue;
      const dx = t.pos.x - a.pos.x, dz = t.pos.z - a.pos.z, d = Math.hypot(dx, dz); if (d > rng) continue;
      const b = Math.atan2(dx, -dz) - hd; const px = cx + Math.sin(b) * R * d / rng, py = cy - Math.cos(b) * R * d / rng;
      g.fillStyle = friend ? '#4fb4ff' : '#ff5040'; g.beginPath(); if (friend) g.arc(px, py, 5, 0, 7); else { g.moveTo(px, py - 6); g.lineTo(px + 6, py + 5); g.lineTo(px - 6, py + 5); } g.fill();
    }
    for (const m of G.weapons.missiles) { const dx = m.pos.x - a.pos.x, dz = m.pos.z - a.pos.z, d = Math.hypot(dx, dz); if (d > rng) continue; const b = Math.atan2(dx, -dz) - hd; g.fillStyle = m.target === a ? '#ff3020' : '#fff'; g.fillRect(cx + Math.sin(b) * R * d / rng - 2, cy - Math.cos(b) * R * d / rng - 2, 4, 4); }
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(cx, cy - 8); g.lineTo(cx - 6, cy + 6); g.lineTo(cx + 6, cy + 6); g.fill();
    g.fillStyle = '#3cff8a'; g.font = 'bold 13px monospace'; g.fillText('SA', x + 6, y + 15);
  }
  drawEngine(g, x, y, w, h) {
    const a = this.ac; const n = a.engineCount;
    g.font = 'bold 13px monospace'; g.fillStyle = '#3cff8a'; g.fillText('ENG', x + 6, y + 15);
    for (let i = 0; i < n; i++) {
      const cx = x + w * (n === 1 ? 0.5 : 0.3 + i * 0.4), cy = y + h * 0.45, r = Math.min(w, h) * 0.22;
      const ok = i === 0 ? a.comp.eng : a.comp.eng2;
      this.arcGauge(g, cx, cy, r, a.rpm * 100 * (ok > 0.2 ? 1 : 0.2), 0, 110, ok < 0.3 ? '#ff4030' : '#3cff8a', 'RPM');
      g.fillStyle = a.ab > 0.3 ? '#ffa040' : '#3cff8a'; g.font = 'bold 12px monospace'; g.textAlign = 'center'; g.fillText(a.ab > 0.3 ? 'AB' : 'MIL', cx, cy + r + 18);
      g.fillText('EGT ' + Math.round(450 + a.rpm * 350 + a.ab * 200), cx, cy + r + 34); g.textAlign = 'left';
    }
  }
  drawStores(g, x, y, w, h) {
    const a = this.ac; g.font = 'bold 13px monospace'; g.fillStyle = '#3cff8a'; g.fillText('SMS', x + 6, y + 15);
    let yy = y + 36;
    for (const sl of [1, 2, 3]) { if (!a.slots[sl].length) continue; g.fillStyle = sl === a.selected ? '#fff' : '#3cff8a'; g.fillText(`${sl === a.selected ? '>' : ' '}${a.slotName(sl)} ${a.slotCount(sl)}/${a.slots[sl].length}`, x + 8, yy); yy += 20; }
    if (a.gun) { g.fillStyle = '#3cff8a'; g.fillText('GUN ' + a.gun.ammo, x + 8, yy); yy += 20; }
    g.fillText('FLR ' + a.flares + ' CHF ' + a.chaff, x + 8, yy);
    // planform with station dots
    const cx = x + w * 0.5, cy = y + h * 0.78; g.strokeStyle = '#3cff8a'; g.beginPath(); g.moveTo(cx, cy - 30); g.lineTo(cx - 40, cy + 12); g.lineTo(cx + 40, cy + 12); g.closePath(); g.stroke();
    a.stations.forEach((s, i) => { const px = cx + s.hp.pos.x * 9, py = cy - s.hp.pos.z * 2.2 + 4; g.fillStyle = s.fired ? '#333' : s.slot === a.selected ? '#fff' : '#3cff8a'; g.fillRect(px - 2, py - 2, 4, 4); });
  }
  adi(g, cx, cy, r) {
    const a = this.ac; const f = a.fwd; const up = _v2.set(0, 1, 0).applyQuaternion(a.quat); const rt = _v3.set(1, 0, 0).applyQuaternion(a.quat);
    const pitch = Math.asin(clamp(f.y, -1, 1)); const bank = Math.atan2(-rt.y, up.y);
    g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.clip();
    g.translate(cx, cy); g.rotate(bank);
    const off = pitch / DEG * r / 30;
    g.fillStyle = '#3a7bd0'; g.fillRect(-r * 2, -r * 3 + off, r * 4, r * 3); g.fillStyle = '#6b4a2a'; g.fillRect(-r * 2, off, r * 4, r * 3);
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(-r * 2, off); g.lineTo(r * 2, off); g.stroke(); g.lineWidth = 1;
    for (let k = -60; k <= 60; k += 10) { if (!k) continue; const yy = off - k * r / 30; g.beginPath(); g.moveTo(-r * 0.25, yy); g.lineTo(r * 0.25, yy); g.stroke(); }
    g.restore();
    g.strokeStyle = '#ffcc00'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - r * 0.55, cy); g.lineTo(cx - r * 0.18, cy); g.lineTo(cx - r * 0.1, cy + r * 0.08); g.moveTo(cx + r * 0.55, cy); g.lineTo(cx + r * 0.18, cy); g.lineTo(cx + r * 0.1, cy + r * 0.08); g.stroke();
    g.strokeStyle = '#111'; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); g.lineWidth = 1;
  }
  arcGauge(g, cx, cy, r, v, min, max, col, label) {
    g.strokeStyle = '#333'; g.lineWidth = 6; g.beginPath(); g.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 2.25); g.stroke();
    const t = clamp((v - min) / (max - min), 0, 1); g.strokeStyle = col; g.beginPath(); g.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 0.75 + Math.PI * 1.5 * t); g.stroke(); g.lineWidth = 1;
    g.fillStyle = col; g.font = 'bold 16px monospace'; g.textAlign = 'center'; g.fillText(Math.round(v), cx, cy + 6); g.font = '11px monospace'; g.fillText(label, cx, cy - r * 0.45); g.textAlign = 'left';
  }
  dial(g, cx, cy, r, v, max, label, opts = {}) {
    g.fillStyle = '#0c0c0c'; g.beginPath(); g.arc(cx, cy, r + 5, 0, 7); g.fill();
    g.fillStyle = '#161616'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
    const a0 = opts.a0 ?? -Math.PI * 0.75, span = opts.span ?? Math.PI * 1.5, n = opts.ticks || 10;
    g.strokeStyle = '#e8e8e8'; g.fillStyle = '#e8e8e8'; g.font = `${Math.round(r * 0.2)}px sans-serif`; g.textAlign = 'center';
    for (let i = 0; i <= n * 2; i++) { const a = a0 + span * i / (n * 2); const big = i % 2 === 0; g.lineWidth = big ? 2 : 1; g.beginPath(); g.moveTo(cx + Math.sin(a) * r * 0.92, cy - Math.cos(a) * r * 0.92); g.lineTo(cx + Math.sin(a) * r * (big ? 0.78 : 0.85), cy - Math.cos(a) * r * (big ? 0.78 : 0.85)); g.stroke();
      if (big && opts.labels !== false && span < Math.PI * 1.99 || (big && i < n * 2)) { const lv = opts.lab ? opts.lab(i / 2) : Math.round(max * i / (n * 2)); g.fillText(lv, cx + Math.sin(a) * r * 0.62, cy - Math.cos(a) * r * 0.62 + r * 0.07); } }
    g.font = `bold ${Math.round(r * 0.17)}px sans-serif`; g.fillStyle = '#bbb'; g.fillText(label, cx, cy + r * 0.38);
    const vs = Array.isArray(v) ? v : [v];
    vs.forEach((vv, k) => { const a = a0 + span * clamp(vv / max, 0, opts.wrap ? 1e9 : 1); const L = k ? 0.55 : 0.82; g.strokeStyle = k ? '#ddd' : '#fff'; g.lineWidth = k ? 4 : 3; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(a) * r * L, cy - Math.cos(a) * r * L); g.stroke(); });
    g.fillStyle = '#333'; g.beginPath(); g.arc(cx, cy, r * 0.08, 0, 7); g.fill(); g.textAlign = 'left'; g.lineWidth = 1;
  }
  lamps(g, x, y) {
    const a = this.ac, bl = (a.game.time % 0.6) < 0.35;
    const L = [['MSL', a.warn.missile && bl, '#ff2a1a'], ['LOCK', a.warn.lock, '#ffa020'], ['FIRE', a.hp / a.maxHp < 0.3, '#ff2a1a'], ['GEAR', a.gearA > 0.5, '#3cff6a'], ['AB', a.ab > 0.3, '#ffa020'], ['STALL', a.stalled, '#ffa020']];
    L.forEach(([t, on, c], i) => { const xx = x + (i % 3) * 58, yy = y + Math.floor(i / 3) * 28; g.fillStyle = on ? c : '#2a2a2a'; g.fillRect(xx, yy, 52, 22); g.fillStyle = on ? '#000' : '#666'; g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.fillText(t, xx + 26, yy + 16); });
    g.textAlign = 'left';
  }
  drawGlass(g, W, H) {
    const a = this.ac;
    if (a.def.id === 'f22') {
      // F-22: PMFD + 2 MFDs + 3 small displays + UFD
      this.mfdFrame(g, 360, 140, 300, 300, ''); this.drawSA(g, 360, 140, 300, 300);
      this.mfdFrame(g, 70, 190, 240, 240, 'FCR'); this.drawRadar(g, 70, 190, 240, 240);
      this.mfdFrame(g, 712, 190, 240, 240, ''); this.drawStores(g, 712, 190, 240, 240);
      this.mfdFrame(g, 380, 30, 120, 80, ''); this.drawEngineMini(g, 380, 30, 120, 80);
      this.mfdFrame(g, 524, 30, 120, 80, ''); this.adi(g, 584, 70, 34);
      this.lamps(g, 120, 40); this.ufd(g, 720, 40);
    } else {
      // Su-57 style: two large displays + small
      this.mfdFrame(g, 70, 140, 400, 300, 'РЛС'); this.drawRadar(g, 70, 140, 400, 300);
      this.mfdFrame(g, 554, 140, 400, 300, ''); this.drawSA(g, 554, 140, 400, 300);
      this.mfdFrame(g, 420, 26, 184, 90, ''); this.drawEngineMini(g, 420, 26, 184, 90);
      this.lamps(g, 120, 40); this.ufd(g, 680, 40);
    }
  }
  drawEngineMini(g, x, y, w, h) {
    const a = this.ac; g.font = 'bold 14px monospace'; g.fillStyle = a.ab > 0.3 ? '#ffa040' : '#3cff8a';
    g.fillText('N2 ' + Math.round(a.rpm * 100) + '%', x + 8, y + 22); g.fillText(a.ab > 0.3 ? 'AB' : 'MIL', x + 8, y + 42);
    g.fillStyle = '#3cff8a'; g.fillText('G ' + a.G.toFixed(1), x + 8, y + 62);
  }
  ufd(g, x, y) {
    const a = this.ac, U = this.ck.ru;
    g.fillStyle = '#050805'; g.fillRect(x, y, 230, 70); g.fillStyle = '#3cff8a'; g.font = 'bold 14px monospace';
    g.fillText((U ? 'V ' + Math.round(a.speed * 3.6) + ' KM/H' : 'IAS ' + Math.round((a.ias || 0) * KT) + ' KT') + '  M' + a.mach.toFixed(2), x + 8, y + 22);
    g.fillText((U ? 'H ' + Math.round(a.pos.y) + ' M' : 'ALT ' + Math.round(a.pos.y * FT) + ' FT'), x + 8, y + 44);
    g.fillText('HDG ' + pad(a.heading / DEG, 3), x + 8, y + 64);
  }
  drawHybrid(g, W, H) {
    const a = this.ac;
    // left analog column
    this.dial(g, 95, 140, 70, (a.ias || 0) * KT, 1000, 'KNOTS', { ticks: 10 });
    this.dial(g, 95, 330, 64, (a.alpha / DEG), 40, 'AOA', { ticks: 8 });
    this.adi(g, 290, 180, 95);
    this.dial(g, 290, 395, 70, [a.heading / DEG, 0], 360, 'HSI', { a0: -a.heading, span: Math.PI * 2, ticks: 12, lab: (i) => ['N', 3, 6, 'E', 12, 15, 'S', 21, 24, 'W', 30, 33][i] || '', wrap: true });
    // altimeter
    const alt = a.pos.y * FT;
    this.dial(g, 480, 140, 70, [(alt % 1000) / 1000 * 10, (alt % 10000) / 10000 * 10], 10, 'ALT', { ticks: 10, lab: (i) => i % 10 });
    g.fillStyle = '#fff'; g.font = 'bold 15px monospace'; g.fillText(pad(alt, 5), 452, 190);
    this.dial(g, 480, 330, 64, a.vel.y * FT * 60 / 1000 + 6, 12, 'VVI', { ticks: 6, lab: (i) => Math.abs(i * 2 - 6) });
    // MFDs / TID
    if (a.def.id === 'f14') {
      g.fillStyle = '#0b0d0e'; g.beginPath(); g.arc(760, 270, 190, 0, 7); g.fill(); g.fillStyle = '#031208'; g.beginPath(); g.arc(760, 270, 165, 0, 7); g.fill();
      g.save(); g.beginPath(); g.arc(760, 270, 165, 0, 7); g.clip(); this.drawSA(g, 600, 110, 320, 320); g.restore();
      g.fillStyle = '#ddd'; g.font = 'bold 14px sans-serif'; g.fillText('TID', 740, 470);
      this.lamps(g, 590, 20);
    } else {
      this.mfdFrame(g, 600, 50, 190, 190, 'VSD'); this.drawRadar(g, 600, 50, 190, 190);
      this.mfdFrame(g, 600, 290, 190, 190, ''); this.drawStores(g, 600, 290, 190, 190);
      this.dial(g, 900, 120, 60, a.rpm * 100, 110, 'RPM L', { ticks: 11 }); this.dial(g, 900, 270, 60, (a.engineCount === 2 ? a.rpm * (a.comp.eng2 > 0.2 ? 1 : 0.2) : a.rpm) * 100, 110, 'RPM R', { ticks: 11 });
      this.lamps(g, 825, 380);
    }
    this.gMeter(g, 95, 470, a.G);
  }
  gMeter(g, x, y, G) { g.fillStyle = '#111'; g.fillRect(x - 50, y - 22, 100, 34); g.fillStyle = G > 8 ? '#ff5030' : '#fff'; g.font = 'bold 18px monospace'; g.textAlign = 'center'; g.fillText('G ' + G.toFixed(1), x, y + 3); g.textAlign = 'left'; }
  drawAnalog(g, W, H) {
    const a = this.ac, ru = this.ck.ru;
    const spd = ru ? a.speed * 3.6 : (a.ias || 0) * KT;
    this.dial(g, 110, 130, 82, spd, ru ? 3000 : 1000, ru ? 'КМ/Ч' : 'KNOTS', { ticks: 10 });
    this.adi(g, 330, 150, 105);
    const alt = ru ? a.pos.y : a.pos.y * FT;
    this.dial(g, 550, 130, 82, [(alt % 1000) / 1000 * 10, (alt % (ru ? 30000 : 10000)) / (ru ? 30000 : 10000) * 10], 10, ru ? 'H М' : 'ALT', { ticks: 10, lab: (i) => i % 10 });
    this.dial(g, 110, 340, 70, [a.heading / DEG, 0], 360, ru ? 'КУРС' : 'HDG', { a0: -a.heading, span: Math.PI * 2, ticks: 12, lab: (i) => (ru ? ['С', 3, 6, 'В', 12, 15, 'Ю', 21, 24, 'З', 30, 33] : ['N', 3, 6, 'E', 12, 15, 'S', 21, 24, 'W', 30, 33])[i] || '', wrap: true });
    this.dial(g, 330, 375, 64, a.vel.y + 60, 120, ru ? 'ВАР' : 'VVI', { ticks: 6, lab: (i) => Math.abs(i * 20 - 60) });
    this.dial(g, 550, 340, 70, a.mach * 10, 30, ru ? 'M' : 'MACH', { ticks: 6, lab: (i) => (i * 0.5).toFixed(1) });
    // engines
    this.dial(g, 760, 110, 62, a.rpm * 100, 110, ru ? 'ОБ %' : 'RPM', { ticks: 11 });
    if (a.engineCount === 2) this.dial(g, 905, 110, 62, a.rpm * 100 * (a.comp.eng2 > 0.2 ? 1 : 0.2), 110, ru ? 'ОБ %' : 'RPM', { ticks: 11 });
    else this.dial(g, 905, 110, 62, 450 + a.rpm * 350 + a.ab * 200, 1000, ru ? 'Т°' : 'EGT', { ticks: 10 });
    this.dial(g, 760, 260, 56, (a.alpha / DEG), 30, ru ? 'α' : 'AOA', { ticks: 6 });
    this.dial(g, 905, 260, 56, a.G + 4, 16, 'G', { ticks: 8, lab: (i) => i * 2 - 4 });
    // radar scope CRT
    if (a.def.radar.range) {
      g.fillStyle = '#0a0a0a'; g.fillRect(686, 330, 160, 160); g.fillStyle = '#021006'; g.fillRect(696, 340, 140, 140);
      this.drawRadar(g, 696, 340, 140, 140, '#5cff7a');
      this.lamps(g, 860, 340);
    } else this.lamps(g, 700, 360);
    this.gMeter(g, 330, 485, a.G);
  }
}
