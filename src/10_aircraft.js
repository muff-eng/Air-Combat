// ---------- Aircraft entity: flight model, systems, damage ----------
let ENT_ID = 0;
const waveF = (M) => (M < 0.8 ? 0 : M < 1.05 ? smooth(0.8, 1.05, M) : 1 / (1 + (M - 1.05) * 0.55));

class FlightModel {
  constructor(def, massMul = 1) {
    const f = def.fm; this.f = f; this.def = def;
    this.mass = f.mass * massMul; this.S = f.S; this.stall = f.stall * DEG; this.CLmax = f.CLmax;
    this.sweepDef = def.sweep || null;
    // calibrate wave drag for target top speed at 11 km
    const h = 11000, rho = airDensity(h), a = speedOfSound(h), M = f.vmax, V = M * a, q = 0.5 * rho * V * V;
    const T = this.thrust(1, 1, h, M), CL = (this.mass * G0) / (q * this.S);
    const sw = this.sweepDef ? this.sweepWave(1) : 1;
    const need = T / (q * this.S) - f.CD0 - f.K * CL * CL;
    const wf = waveF(M) * sw;
    this.Kw = wf > 0.05 ? clamp(need / wf, 0.004, 0.25) : 0.02;
  }
  sweepWave(s) { return lerp(1.35, 0.8, s); }
  thrust(mil, ab, h, M) {
    const f = this.f, dens = Math.pow(airDensity(h) / 1.225, 0.72), ram = 1 + 0.3 * Math.min(M, 2.6);
    return (f.Tdry * mil + (f.Tab - f.Tdry) * ab) * dens * ram;
  }
}

class Aircraft {
  constructor(game, defId, team, opts = {}) {
    this.game = game; this.def = AIRCRAFT[defId]; this.team = team; this.id = ++ENT_ID;
    this.isPlayer = !!opts.player; this.name = opts.name || this.def.name; this.callsign = opts.callsign || this.def.name;
    this.loadoutIdx = opts.loadout || 0; this.difficulty = opts.difficulty || 1; this.noRespawn = !!opts.noRespawn;
    this.model = buildAircraftModel(this.def, team);
    this.root = new THREE.Group(); this.root.add(this.model.root); game.scene.add(this.root);
    this.root.matrixAutoUpdate = true;
    const ld = opts.custom || this.def.loadouts[this.loadoutIdx] || this.def.loadouts[0]; this.loadout = ld;
    this.fuelFrac = opts.custom ? (opts.custom.fuel ?? 1) : (opts.fuel ?? 0.75);
    this.fm = new FlightModel(this.def); this.emptyMass = this.def.fuel ? acEmptyMass(this.def) : this.def.fm.mass;
    this.rcs = this.def.radar.rcs;
    // flames
    this.flames = this.model.nozzles.map((n) => { const f = FX.makeFlame(n.r, n.rect); f.position.copy(n.pos); this.model.root.add(f); return f; });
    // vapor cone
    const vc = new THREE.Mesh(new THREE.ConeGeometry(this.def.span * 0.38, this.def.len * 0.55, 24, 1, true), Aircraft.vaporMat());
    vc.rotation.x = -Math.PI / 2; vc.position.z = this.def.len * 0.05; vc.visible = false; vc.renderOrder = 10; this.model.root.add(vc); this.vapor = vc;
    // state
    this.pos = new V3(); this.vel = new V3(); this.quat = new QT(); this.w = new V3();
    this.ctl = { pitch: 0, roll: 0, yaw: 0, thr: 0.8, gun: false };
    this.stats = { kills: 0, deaths: 0, shots: 0, hits: 0, missiles: 0, mhits: 0, dmg: 0, score: 0, assists: 0 };
    this.trails = {}; this.time = 0; this.setupWeapons();
    this.ai = null; this.lastAttacker = null; this.damagers = new Map();
  }
  static vaporMat() {
    if (Aircraft._vm) return Aircraft._vm;
    Aircraft._vm = new THREE.ShaderMaterial({
      uniforms: { uA: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `varying vec3 vN; varying vec3 vV; varying float vY;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){ vY = position.y; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv;
#include <logdepthbuf_vertex>
}`,
      fragmentShader: `uniform float uA; varying vec3 vN; varying vec3 vV; varying float vY;
#include <common>
#include <logdepthbuf_pars_fragment>
void main(){
#include <logdepthbuf_fragment>
 float rim = 1.0 - abs(dot(vN, vV)); gl_FragColor = vec4(vec3(1.0), uA * (0.25 + rim * 0.6) * smoothstep(-0.5, 0.1, -vY * 0.1)); }`,
    });
    return Aircraft._vm;
  }
  setupWeapons() {
    const ld = this.loadout, def = this.def;
    let gid = def.gun;
    for (const s of this.stations || []) if (s.mesh) s.mesh.parent && s.mesh.parent.remove(s.mesh);
    for (const p of this.pods || []) p.parent && p.parent.remove(p);
    this.stations = []; this.externals = 0; this.pods = []; this.tanks = []; this.storeMass = 0; this.dragIdx = 0; this.rcsAdd = 0;
    const stDef = def.stations || [];
    this.model.hard.forEach((h, k) => {
      const wid = ld.st[k]; const w = WEAPONS[wid]; if (!w) return;
      const internal = h.kind === 'bay';
      this.storeMass += w.mass || 0; this.dragIdx += storeDrag(w, internal); this.rcsAdd += storeRCS(w, internal);
      if (w.pod) {
        const g = MK.storeMesh(w); g.position.copy(h.pos); g.position.y = (h.top ?? h.pos.y + w.d / 2);
        if (h.pyl) { const py = this.model.makePylon(h.pos.x, h.pyl[0], h.pyl[1], h.pyl[2], h.pyl[3]); g.position.y = h.pyl[1] + 0.02; this.model.detail.add(py); this.pods.push(py); }
        this.model.detail.add(g); this.pods.push(g); this.externals++;
        this.stations.push({ k, wid, w, hp: h, mesh: g, fired: false, pod: true, ammo: w.rockets });
        return;
      }
      if (w.type === 'tank' || w.type === 'gunpod') {
        const g = MK.storeMesh(w); g.position.copy(h.pos); g.position.y = (h.top ?? h.pos.y + w.d / 2);
        if (h.pyl) { const py = this.model.makePylon(h.pos.x, h.pyl[0], h.pyl[1], h.pyl[2], h.pyl[3]); g.position.y = h.pyl[1] + 0.02; this.model.detail.add(py); this.pods.push(py); }
        this.model.detail.add(g); this.pods.push(g); this.externals++;
        if (w.type === 'gunpod') gid = w.gun;
        else this.tanks.push({ k, w, hp: h, mesh: g, fuel: w.fuel, dropped: false });
        return;
      }
      const mesh = MK.missileMesh(w.model); mesh.position.copy(h.pos);
      if (internal) mesh.visible = false; else this.externals++;
      if (h.kind === 'pylon' && h.pylonH) mesh.position.y -= h.pylonH;
      if (w.type === 'ag' && !internal) { const d = MISSILE_MODELS[w.model].d; mesh.position.y = h.top !== undefined ? h.top - d / 2 : mesh.position.y - Math.max(0, d / 2 - 0.1); }
      this.model.root.add(mesh);
      this.stations.push({ k, wid, w, hp: h, mesh, fired: false });
    });
    if (ld.gun) gid = ld.gun;
    this.gun = gid ? { w: WEAPONS[gid], ammo: WEAPONS[gid].ammo, cd: 0, heat: 0 } : null;
    this.fuel = (def.fuel || 0) * this.fuelFrac; this.flameout = false;
    this.updateStores();
    this.slots = { 1: [], 2: [], 3: [], 4: [] };
    for (const s of this.stations) { const sl = s.w.type === 'ag' ? 4 : s.w.type === 'ir' ? 1 : s.w.range < 50000 ? 2 : 3; s.slot = sl; this.slots[sl].push(s); }
    this.agTypes = [...new Set(this.slots[4].map((s) => s.wid))]; this.agSel = this.agTypes[0] || null; this.gLock = null;
    this.selected = this.slots[2].length ? 2 : this.slots[3].length ? 3 : this.slots[1].length ? 1 : this.slots[4].length ? 4 : 1;
    this.flares = this.chaff = def.cms;
    this.bayAnim = { main: 0, side: 0 }; this.bayHold = { main: 0, side: 0 }; this.pendingLaunch = [];
    this.lastSide = 1;
  }
  slotList(sl) { const s = this.slots[sl] || []; return sl === 4 ? s.filter((q) => q.wid === this.agSel) : s; }
  slotName(sl) { const s = this.slotList(sl); if (!s.length) return '—'; const n = s.find((q) => !q.fired); return (n || s[0]).w.name; }
  cycleAG() { const t = this.agTypes; if (t.length < 2) return false; const live = t.filter((id) => this.slots[4].some((q) => q.wid === id && !q.fired)); const list = live.length ? live : t; this.agSel = list[(list.indexOf(this.agSel) + 1) % list.length]; return true; }
  get fuelExt() { let f = 0; for (const t of this.tanks) if (!t.dropped) f += t.fuel; return f; }
  get fuelTotal() { return this.fuel + this.fuelExt; }
  updateStores() {
    this.rcs = this.def.radar.rcs + this.rcsAdd * (this.def.radar.gen >= 5 ? 2.5 : 1);
    this.hasTanks = this.tanks.some((t) => !t.dropped);
  }
  storeReleased(w, internal) { this.storeMass -= w.mass || 0; this.dragIdx = Math.max(0, this.dragIdx - storeDrag(w, internal)); this.rcsAdd = Math.max(0, this.rcsAdd - storeRCS(w, internal)); this.updateStores(); }
  jettison() {
    const live = this.tanks.filter((t) => !t.dropped); if (!live.length) return false;
    for (const t of live) {
      t.dropped = true; this.storeReleased(t.w, false);
      const m = t.mesh; m.updateWorldMatrix(true, false);
      const wp = new V3(), wq = new QT(); m.getWorldPosition(wp); m.getWorldQuaternion(wq);
      m.parent.remove(m); const i = this.pods.indexOf(m); if (i >= 0) this.pods.splice(i, 1); this.externals--;
      if (this.game.drops && this.game.scene) {
        m.position.copy(wp); m.quaternion.copy(wq); this.game.scene.add(m);
        this.game.drops.push({ mesh: m, vel: this.vel.clone().add(this.dir(new V3(), rand(-1, 1), -3, 0)), spin: new V3(rand(-0.4, 0.4), rand(-0.2, 0.2), rand(-1.2, 1.2)).multiplyScalar(t.hp.side || 1), t: 0 });
      }
    }
    if (this.isPlayer) { AUDIO.tone(140, 0.18, 0.25, 'triangle'); this.game.hud.message('TANKS JETTISONED', '#cfe3ef', 1.5); }
    return true;
  }
  slotCount(sl) { let n = 0; for (const s of this.slotList(sl)) if (!s.fired) n += s.pod ? s.ammo : 1; return n; }
  spawn(pos, heading, speed, alt) {
    this.pos.copy(pos); this.quat.setFromEuler(new THREE.Euler(0, -heading, 0, 'YXZ'));
    this.vel.set(0, 0, -1).applyQuaternion(this.quat).multiplyScalar(speed);
    this.w.set(0, 0, 0); this.alive = true; this.dying = false; this.removed = false;
    this.hp = this.def.fm.hp; this.maxHp = this.hp;
    this.comp = { eng: 1, eng2: 1, wingL: 1, wingR: 1, ctrl: 1, body: 1 };
    this.rpm = 0.85; this.ab = 0; this.ctl.thr = 0.85; this.gear = 0; this.gearA = 0; this.flaps = 0; this.brake = 0;
    this.sweepMode = 'auto'; this.sweep = 0; this.alpha = 0; this.beta = 0; this.G = 1; this.mach = 0;
    this.radar = { contacts: new Map(), lock: null, lockT: 0, lockQ: 0, lockMem: 0, rangeIdx: 2 };
    this.seeker = { target: null, t: 0, locked: false };
    this.warn = { lock: false, missile: false, missiles: [], lockers: [], searchers: [] };
    this.radarOn = true; this.rwr = new Map(); this.fireT = 0; this.smokeT = 0; this.respawnT = 0; this.invuln = 3;
    for (const k in this.trails) { this.trails[k].stop(); } this.trails = {};
    this.root.visible = true; this.model.root.visible = true;
    this.setupWeapons();
    this.syncVisual();
  }
  toWorld(v) { return v.applyQuaternion(this.quat).add(this.pos); }
  get fwd() { return (this._fwd || (this._fwd = new V3())).set(0, 0, -1).applyQuaternion(this.quat); }
  dir(out, x, y, z) { return out.set(x, y, z).applyQuaternion(this.quat); }
  get alt() { return this.pos.y; }
  get agl() { return this.pos.y - this.game.world.terrain.height(this.pos.x, this.pos.z); }
  get speed() { return this.vel.length(); }
  get heading() { const f = this.fwd; return (Math.atan2(f.x, -f.z) + Math.PI * 2) % (Math.PI * 2); }
  get engineCount() { return this.def.snd.twin ? 2 : 1; }

  // ---------------- physics ----------------
  physics(dt) {
    const fm = this.fm, f = fm.f, c = this.ctl;
    const h = this.pos.y, rho = airDensity(h), a = speedOfSound(h);
    const V = Math.max(this.vel.length(), 1), q = 0.5 * rho * V * V;
    const qi = _q1.copy(this.quat).invert();
    const vb = _v2.copy(this.vel).applyQuaternion(qi);
    const u = Math.max(-vb.z, 0.1);
    this.alpha = Math.atan2(-vb.y, u); this.beta = Math.atan2(vb.x, u);
    if (-vb.z < 0) { this.alpha = Math.atan2(-vb.y, -vb.z); }
    this.mach = V / a; this.ias = V * Math.sqrt(rho / 1.225);
    // engine
    const alive = this.alive ? 1 : 0;
    const thrCmd = clamp(c.thr, 0, 1) * alive;
    const engOK = this.engineCount === 2 ? (this.comp.eng + this.comp.eng2) / 2 : this.comp.eng;
    const milCmd = Math.min(thrCmd / 0.9, 1), abCmd = thrCmd > 0.9 ? (thrCmd - 0.9) / 0.1 : 0;
    this.rpm = damp(this.rpm, milCmd, 1.6 / f.spool, dt);
    this.ab = damp(this.ab, this.rpm > 0.92 ? abCmd : 0, 3.0, dt);
    // fuel: external tanks feed first
    if (this.def.fuel && this.alive) {
      const dens = Math.pow(rho / 1.225, 0.72), burn = fuelFlow(f, this.rpm, this.ab, dens) * dt * engOK;
      let need = burn;
      if (this.hasTanks) { const live = this.tanks.filter((t) => !t.dropped && t.fuel > 0); for (const t of live) { const take = Math.min(t.fuel, need / live.length); t.fuel -= take; } need = live.length ? 0 : need; }
      if (need > 0 && (this.isPlayer || this.fuel > this.def.fuel * 0.12)) this.fuel = Math.max(0, this.fuel - need);
      if (this.fuel <= 0 && !this.fuelExt) this.flameout = true;
      fm.mass = this.emptyMass + this.storeMass + this.fuel + this.fuelExt;
    }
    const engMul = clamp(engOK * 1.15, 0, 1) * (this.flameout ? 0 : 1);
    const T = fm.thrust(this.rpm, this.ab, h, this.mach) * engMul;
    // sweep (F-14)
    let sw = 0;
    if (fm.sweepDef) {
      let target = this.sweepMode === 'auto' ? smooth(0.72, 1.15, this.mach) : this.sweepMode === 'aft' ? 1 : 0;
      if (this.sweepMode === 'auto' && this.G > 4 && this.mach < 1.0) target = Math.min(target, 0.3);
      this.sweep = damp(this.sweep, target, 1.2, dt); sw = this.sweep;
    }
    const swCL = fm.sweepDef ? lerp(1.15, 0.78, sw) : 1;
    // aero coefficients
    const liftMul = 1 - 0.35 * (2 - this.comp.wingL - this.comp.wingR) / 2;
    const CLmax = fm.CLmax * swCL * (1 + this.flaps * 0.18) * liftMul;
    const sa = fm.stall * (fm.sweepDef ? lerp(1.05, 0.9, sw) : 1);
    const aa = Math.abs(this.alpha);
    let CL;
    if (aa <= sa) CL = (CLmax / sa) * aa;
    else { const post = CLmax * (1 - 0.42 * smooth(0, 14 * DEG, aa - sa)); CL = Math.max(post * Math.cos(Math.max(0, aa - sa) * 0.6), 1.05 * Math.sin(2 * aa)); }
    CL *= Math.sign(this.alpha);
    this.stalled = aa > sa * 1.02 && V > 20;
    const K = f.K * (fm.sweepDef ? lerp(0.85, 1.3, sw) : 1);
    let CD = f.CD0 + K * CL * CL + fm.Kw * waveF(this.mach) * (fm.sweepDef ? fm.sweepWave(sw) : 1);
    CD += this.gearA * 0.025 + this.flaps * 0.04 + this.brake * 0.09 + this.dragIdx + (aa > sa ? 1.1 * Math.sin(aa) * Math.sin(aa) : 0);
    CD += (1 - this.comp.body) * 0.01 + (2 - this.comp.wingL - this.comp.wingR) * 0.008;
    // directions
    const fwd = _v3.set(0, 0, -1).applyQuaternion(this.quat), right = _v4.set(1, 0, 0).applyQuaternion(this.quat);
    const vhat = _v1.copy(this.vel).divideScalar(V);
    const liftDir = new V3().crossVectors(right, vhat).normalize();
    const F = new V3();
    F.addScaledVector(liftDir, q * fm.S * CL);
    F.addScaledVector(vhat, -q * fm.S * CD);
    F.addScaledVector(right, -q * fm.S * 0.5 * this.beta);
    const up = new V3(0, 1, 0).applyQuaternion(this.quat);
    this.G = F.dot(up) / (fm.mass * G0) + up.y * 0 ; // aerodynamic load factor
    F.addScaledVector(fwd, T);
    F.y -= fm.mass * G0;
    this.vel.addScaledVector(F, dt / fm.mass);
    this.pos.addScaledVector(this.vel, dt);
    // ---- rotation (rate-command with authority limits) ----
    const ctrlMul = (0.45 + 0.55 * this.comp.ctrl) * (this.alive ? 1 : 0.15);
    let eff = clamp(q / 24000, 0.04, 1.0);
    const tvcEff = f.tvc ? clamp(this.rpm, 0, 1) * 0.6 : 0;
    const pEff = Math.max(eff, tvcEff), rEff = clamp(q / 16000, 0.08, 1) * (fm.sweepDef ? lerp(1, 0.65, sw) : 1);
    const gLim = this.hasTanks ? Math.min(f.gLim, TANK_G) : f.gLim;
    const qByG = (gLim * G0) / Math.max(V, 40) * 1.08;
    const pitchMax = Math.min(f.pitchRate * DEG * (f.tvc && V < 220 ? 1.7 : 1), qByG + (f.tvc ? 0.12 : 0.03));
    let tq = c.pitch >= 0 ? c.pitch * pitchMax * pEff : c.pitch * Math.min(pitchMax * 0.6, (3.0 * G0) / Math.max(V, 40)) * pEff;
    if (f.alphaLim > 0) { const am = f.alphaLim * DEG; if (this.alpha > am * 0.8) tq = Math.min(tq, (am - this.alpha) * 2.5); }
    if (!this.isPlayer && this.alive && this.alpha > sa * 0.85) tq = Math.min(tq, (sa * 0.85 - this.alpha) * 3);
    let tp = c.roll * f.rollRate * DEG * rEff, tr = c.yaw * f.yawRate * DEG * eff;
    tr += this.beta * 3.5 * eff;
    if (this.stalled && this.alive) {
      const ex = aa - sa;
      tq -= ex * (f.alphaLim > 0 ? 0.6 : 2.2) * Math.max(eff, 0.3);
      if (!f.fbw) { tp += Math.sin(this.time * 2.3 + this.id) * ex * 3.0; tr += Math.sin(this.time * 1.7) * ex * 1.2; }
    }
    // weathervane pitch for non-FBW at low alpha (slight positive stability)
    if (!f.fbw && this.alive) tq -= this.alpha * 0.06 * eff;
    // asymmetric wing damage
    tp += (this.comp.wingR - this.comp.wingL) * 0.6 * eff;
    if (!this.alive) { tp += this.deathSpin.x; tq += this.deathSpin.y; tr += this.deathSpin.z; }
    tq *= ctrlMul; tp *= ctrlMul; tr *= ctrlMul;
    const k = 1 - Math.exp(-dt / f.tau), kr = 1 - Math.exp(-dt / (f.tau * 0.8));
    this.w.x += (tq - this.w.x) * k;
    this.w.z += (-tp - this.w.z) * kr;
    this.w.y += (-tr - this.w.y) * k;
    const wl = this.w.length();
    if (wl > 1e-6) { _q2.setFromAxisAngle(_v2.copy(this.w).divideScalar(wl), wl * dt); this.quat.multiply(_q2).normalize(); }
  }

  update(dt) {
    this.time += dt;
    if (this.removed) return;
    if (this.crashed) { this.respawnT += dt; return; }
    if (this.invuln > 0) this.invuln -= dt;
    // control helpers
    if (this.alive) {
      this.gearA = damp(this.gearA, this.gear, 1.2, dt);
      if (this.flaps && this.ias > 190) this.flaps = 0;
      for (const b of ['main', 'side']) { this.bayHold[b] -= dt; this.bayAnim[b] = damp(this.bayAnim[b], this.bayHold[b] > 0 ? 1 : 0, 8, dt); }
      this.updatePendingLaunch(dt);
      if (this.gun) { this.gun.cd -= dt; if (this.ctl.gun && this.gun.ammo > 0) this.fireGun(dt); else { this.gun.firing = false; this.gun.cd = Math.max(this.gun.cd, 0); } }
    }
    // substeps
    const n = Math.ceil(dt / 0.01), sdt = dt / n;
    const pv = (this._pv || (this._pv = new V3())).copy(this.vel);
    for (let i = 0; i < n; i++) this.physics(sdt);
    if (!this.acc) this.acc = new V3();
    if (dt > 0) this.acc.lerp(pv.sub(this.vel).multiplyScalar(-1 / dt), 1 - Math.exp(-dt * 12));
    // terrain collision
    const gh = this.game.world.terrain.height(this.pos.x, this.pos.z);
    const water = this.game.world.def.water || -1e9;
    if (this.pos.y < Math.max(gh, water) + 1.5) {
      this.pos.y = Math.max(gh, water) + 1.5;
      if (this.alive) this.destroy(null, 'terrain'); else if (!this.crashed) this.crash();
    }
    if (this.dying) { this.deathT += dt; if (this.deathT > 14 && !this.crashed) this.crash(); }
    this.syncVisual(dt);
    this.updateFX(dt);
  }
  syncVisual(dt = 0) {
    this.root.position.copy(this.pos); this.root.quaternion.copy(this.quat);
    if (!dt) return;
    const near = this.game.camera ? this.game.camera.position.distanceToSquared(this.pos) < 1800 * 1800 : true;
    this.model.detail.visible = near || this.isPlayer;
    if (!near && !this.isPlayer) return;
    const c = this.ctl;
    for (const s of this.model.surfaces) {
      let d = 0;
      if (s.role === 'stab') d = c.pitch * s.max + c.roll * s.side * s.max * 0.35;
      else if (s.role === 'ail' || s.role === 'flaperon') d = c.roll * s.side * s.max - (s.role === 'flaperon' ? this.flaps * 0.4 : 0);
      else if (s.role === 'flap') d = -this.flaps * s.max;
      else if (s.role === 'rud') d = c.yaw * s.max;
      const sign = (s.role === 'rud' ? s.pivot.userData.d.x : s.pivot.userData.d.y) > 0 ? 1 : -1;
      s.cur = damp(s.cur || 0, d * sign, 14, dt);
      s.pivot.quaternion.copy(s.pivot.userData.baseQ).multiply(_q1.setFromAxisAngle(_v2.set(1, 0, 0), s.cur));
    }
    if (this.model.sweep) {
      const sd = this.fm.sweepDef, ang = (sd.max - sd.min) * DEG * this.sweep;
      this.model.sweep.R.rotation.y = -ang; this.model.sweep.L.rotation.y = ang;
    }
    for (const g of this.model.gear) { g.visible = this.gearA > 0.02; g.rotation.x = (1 - this.gearA) * 1.5; }
    for (const b of ['main', 'side']) for (const d of this.model.bays[b]) {
      const a = this.bayAnim[b] * 1.45; const sgn = d.pivot.userData.d.y > 0 ? -1 : 1;
      d.pivot.children[0].visible = this.bayAnim[b] > 0.02;
      d.pivot.quaternion.copy(d.pivot.userData.baseQ).multiply(_q1.setFromAxisAngle(_v2.set(1, 0, 0), a * sgn));
    }
  }
  updateFX(dt) {
    const fx = this.game.fx, now = this.game.time, def = this.def;
    const nearCam = this.game.camera.position.distanceTo(this.pos);
    // flames
    for (const f of this.flames) FX.setFlame(f, this.alive ? this.rpm : 0, this.alive ? this.ab : 0, now);
    for (const n of this.model.nozzles) if (n.disc) n.disc.material.color.setRGB(1.0 * (0.25 + this.rpm * 0.6 + this.ab), 0.35 * (0.2 + this.rpm * 0.6 + this.ab * 1.2), 0.1 * (0.2 + this.ab));
    // vapor cone
    const vc = smooth(0.9, 0.97, this.mach) * (1 - smooth(1.0, 1.06, this.mach)) * (1 - smooth(4000, 9000, this.pos.y));
    this.vapor.visible = vc > 0.01 && this.alive; Aircraft.vaporMat().uniforms.uA.value = vc * 0.5;
    // contrails
    const contrailAlt = this.game.world.def.type === 'desert' ? 8200 : 7400;
    const wantCon = this.alive && this.pos.y > contrailAlt;
    const nz = this.model.nozzles;
    if (wantCon) {
      for (let i = 0; i < Math.min(nz.length, 2); i++) {
        const key = 'con' + i;
        if (!this.trails[key]) this.trails[key] = fx.trails.make({ max: 160, minDist: 40, life: 22, w0: 1.4, grow: 1.1, alpha: 0.55 * smooth(contrailAlt, contrailAlt + 800, this.pos.y), col: [0.95, 0.96, 0.98] });
        this.trails[key].push(this.toWorld(_v2.copy(nz[i].pos).add(_v3.set(0, 0, 6))), now);
      }
    } else for (let i = 0; i < 2; i++) { const k = 'con' + i; if (this.trails[k]) { this.trails[k].stop(); delete this.trails[k]; } }
    // wingtip vortices
    const vort = this.alive && this.G > 4.2 && this.pos.y < 9000;
    if (vort) {
      for (const wt of this.model.wingtips) {
        const key = 'wt' + wt.side;
        if (!this.trails[key]) this.trails[key] = fx.trails.make({ max: 60, minDist: 6, life: 1.4, w0: 0.35, grow: 0.8, alpha: 0.6, col: [1, 1, 1] });
        const p = this.toWorld(wt.parent ? _v2.copy(wt.pos).sub(wt.parent.position).applyQuaternion(wt.parent.quaternion).add(wt.parent.position) : _v2.copy(wt.pos));
        this.trails[key].push(p, now, smooth(4.2, 7, this.G));
      }
    } else for (const s of [1, -1]) { const k = 'wt' + s; if (this.trails[k]) { this.trails[k].stop(); delete this.trails[k]; } }
    // wing condensation
    if (this.alive && this.G > 5.5 && this.pos.y < 7000 && nearCam < 1500 && Math.random() < 0.9) {
      const wt = pick(this.model.wingtips);
      const t = Math.random();
      const lp = _v2.copy(wt.pos).multiplyScalar(t * 0.8 + 0.15); lp.y += 0.5; lp.z -= rand(0, 2.5);
      const p = this.toWorld(lp.clone());
      fx.smoke.emit({ p, v: this.vel.clone().multiplyScalar(0.92), s0: 2.2, s1: 4.5, life: 0.22, c0: [1, 1, 1], a: 0.4 * smooth(5.5, 8, this.G) });
    }
    // old engines smoke
    if (this.alive && (def.id === 'f4' || def.id === 'mig21') && this.ab < 0.1 && this.rpm > 0.55) {
      if (!this.trails.ess) this.trails.ess = fx.trails.make({ max: 90, minDist: 25, life: 7, w0: 1.6, grow: 1.6, alpha: 0.22, col: [0.3, 0.29, 0.27] });
      this.trails.ess.push(this.toWorld(_v2.copy(nz[0].pos).add(_v3.set(0, 0, 3))), now);
    } else if (this.trails.ess) { this.trails.ess.stop(); delete this.trails.ess; }
    // damage smoke & fire
    const hpf = this.hp / this.maxHp;
    if ((hpf < 0.6 || !this.alive) && !this.crashed) {
      if (!this.trails.dmg) this.trails.dmg = fx.trails.make({ max: 140, minDist: 14, life: 9, w0: 2.5, grow: 3.2, alpha: 0.7, col: [0.16, 0.15, 0.15] });
      const tp = this.toWorld(_v2.set(0, 0.3, def.len * 0.3));
      this.trails.dmg.alpha = this.alive ? lerp(0.25, 0.75, 1 - hpf / 0.6) : 0.85;
      this.trails.dmg.push(tp, now);
      if ((hpf < 0.3 || !this.alive) && nearCam < 6000) {
        for (let i = 0; i < 2; i++) fx.fire.emit({ p: tp.clone().add(_v3.set(rand(-1, 1), rand(-0.5, 0.5), rand(-1, 1))), v: this.vel.clone().multiplyScalar(0.85), s0: rand(2, 4), s1: rand(5, 9), life: rand(0.25, 0.55), c0: [1, 0.7, 0.3], c1: [0.9, 0.2, 0.05], a: 1 });
      }
    } else if (this.trails.dmg) { this.trails.dmg.stop(); delete this.trails.dmg; }
  }

  // ---------------- weapons ----------------
  fireGun(dt) {
    const g = this.gun, w = g.w, interval = 60 / w.rpm;
    g.firing = true;
    while (g.cd <= 0 && g.ammo > 0) {
      const age = -g.cd; g.cd += interval; g.ammo--; this.stats.shots++;
      this.game.weapons.bullet(this, w, g.ammo % 3 === 0, age);
    }
  }
  fireMissile(target) {
    const slot = this.slotList(this.selected); if (!slot.length) return false;
    const avail = slot.filter((s) => !s.fired); if (!avail.length) return false;
    if (avail[0].pod) { // rocket ripple: 4 rockets spread over all pods of this type
      let n = 0; for (let i = 0; i < 4; i++) { const st = avail[i % avail.length]; if (st.fired) continue; st.ammo--; if (st.ammo <= 0) st.fired = true; this.pendingLaunch.push({ st, target: null, t: n * 0.05, rocket: true }); n++; }
      this.stats.missiles += n; return n > 0;
    }
    // alternate sides
    avail.sort((a, b) => (a.hp.side === -this.lastSide ? -1 : 0) - (b.hp.side === -this.lastSide ? -1 : 0));
    const st = avail[0]; st.fired = true; this.lastSide = st.hp.side || -this.lastSide;
    this.stats.missiles++;
    if (st.hp.kind === 'bay') {
      const b = st.hp.bay; this.bayHold[b] = 1.4;
      this.pendingLaunch.push({ st, target, t: this.bayAnim[b] > 0.9 ? 0.05 : 0.38 });
    } else this.launch(st, target);
    return true;
  }
  updatePendingLaunch(dt) {
    for (let i = this.pendingLaunch.length - 1; i >= 0; i--) { const p = this.pendingLaunch[i]; p.t -= dt; if (p.t <= 0) { if (p.rocket) this.fireRocket(p.st); else this.launch(p.st, p.target, true); this.pendingLaunch.splice(i, 1); } }
  }
  fireRocket(st) {
    const w = st.w, rw = WEAPONS[w.rocket]; this.storeMass -= w.rmass;
    const p = this.toWorld(_v1.copy(st.hp.pos).add(_v2.set(rand(-0.08, 0.08), (st.hp.top ?? st.hp.pos.y) - st.hp.pos.y - w.d / 2, -w.L * 0.5)));
    const m = this.game.weapons.missile(this, rw, p.clone(), null, false); m.ignite = 0; m.vel.addScaledVector(this.fwd, 25);
    const fx = this.game.fx; fx.smoke.emit({ p: p.clone(), v: this.vel.clone().multiplyScalar(0.7), s0: 2, s1: 9, life: 1.4, c0: [0.85, 0.85, 0.83], a: 0.5, drag: 1.5 });
  }
  launch(st, target, eject) {
    st.mesh.visible = false; this.storeReleased(st.w, st.hp.kind === 'bay');
    if (st.w.type === 'ag' && st.w.ag !== 'agm' && st.w.ag !== 'arm') eject = true;
    const p = this.toWorld(st.hp.pos.clone());
    this.game.weapons.missile(this, st.w, p, target, eject || st.hp.kind === 'fus');
  }
  dropCM() {
    if (!this.alive) return;
    let did = false;
    if (this.flares > 0) { this.flares--; this.game.weapons.flare(this); did = true; }
    if (this.chaff > 0) { this.chaff--; this.game.weapons.chaff(this); did = true; }
    if (did && this.isPlayer) AUDIO.cm();
  }

  // ---------------- damage ----------------
  damage(amount, worldPos, attacker, kind, wname) {
    if (!this.alive || this.invuln > 0) return;
    if (attacker && attacker !== this) { this.lastHitWeapon = wname || kind; this.lastHitT = this.game.time; }
    const lp = this.root.worldToLocal(worldPos ? worldPos.clone() : this.pos.clone());
    const span = this.def.span, len = this.def.len;
    let comp = 'body';
    if (lp.x > span * 0.17) comp = 'wingR'; else if (lp.x < -span * 0.17) comp = 'wingL';
    else if (lp.z > len * 0.22) comp = lp.y > 0.8 ? 'ctrl' : (lp.x >= 0 || this.engineCount === 1 ? 'eng' : 'eng2');
    if (kind === 'blast') { for (const k in this.comp) this.comp[k] = Math.max(0, this.comp[k] - amount / this.maxHp * 0.7); }
    const wgt = { body: 1.3, wingL: 0.55, wingR: 0.55, eng: 0.5, eng2: 0.5, ctrl: 0.45 }[comp];
    this.comp[comp] = Math.max(0, this.comp[comp] - amount / (this.maxHp * wgt));
    this.hp -= amount;
    if (attacker && attacker !== this) { this.lastAttacker = attacker; this.damagers.set(attacker, (this.damagers.get(attacker) || 0) + amount); attacker.stats.dmg += amount; }
    // visual: lose control surfaces on damaged wing
    for (const s of this.model.surfaces) { if ((s.role === 'ail' || s.role === 'flaperon') && ((s.side > 0 && this.comp.wingR < 0.3) || (s.side < 0 && this.comp.wingL < 0.3))) s.pivot.visible = false; }
    if (this.isPlayer) { AUDIO.hit(); this.game.hud.flashDamage(amount); }
    if (this.hp <= 0 || this.comp.body <= 0 || this.comp.wingL <= 0 || this.comp.wingR <= 0) this.destroy(attacker, kind);
  }
  destroy(attacker, kind) {
    if (!this.alive) return;
    this.alive = false; this.dying = true; this.deathT = 0; this.crashed = false;
    this.deathSpin = new V3(rand(-2.5, 2.5), rand(-0.6, 0.3), rand(-0.5, 0.5));
    this.ctl.gun = false; if (this.gun) this.gun.firing = false;
    this.stats.deaths++;
    this.game.onKill(this, attacker || this.lastAttacker, kind);
    if (kind === 'blast' || kind === 'terrain' || Math.random() < 0.35) { this.game.fx.explosion(this.pos, 1.3, this.vel); AUDIO.explosion(this.game.camera.position.distanceTo(this.pos)); }
    if (kind === 'terrain') this.crash();
  }
  crash() {
    this.crashed = true; this.dying = false;
    const fx = this.game.fx; fx.explosion(this.pos, 1.6); fx.groundImpact(this.pos, true);
    AUDIO.explosion(this.game.camera.position.distanceTo(this.pos));
    this.root.visible = false; this.vel.set(0, 0, 0);
    for (const k in this.trails) this.trails[k].stop(); this.trails = {};
    this.respawnT = 0;
  }
  remove() {
    this.removed = true; this.root.visible = false;
    for (const k in this.trails) this.trails[k].stop(); this.trails = {};
    this.game.scene.remove(this.root);
  }
}
