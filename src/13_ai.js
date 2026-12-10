// ---------- Fire control helpers + AI pilots ----------
function gunLead(a, t, out) {
  const vel = a.gun ? a.gun.w.vel : 1000, p0 = _v4.copy(a.pos);
  let tof = a.pos.distanceTo(t.pos) / vel;
  for (let i = 0; i < 3; i++) {
    out.copy(t.pos).addScaledVector(t.vel, tof).addScaledVector(a.vel, -tof); if (t.acc) out.addScaledVector(t.acc, 0.5 * tof * tof); out.y += 0.5 * G0 * tof * tof;
    tof = out.distanceTo(p0) / vel;
  }
  return out.sub(p0).normalize();
}
function launchZone(w, a, t) {
  const alt = (a.pos.y + t.pos.y) * 0.5;
  const los = _v1.copy(t.pos).sub(a.pos).normalize();
  const closure = -_v2.copy(t.vel).sub(a.vel).dot(los);
  const altF = 0.5 + 0.5 * smooth(0, 11000, alt) + 0.1 * smooth(0, 400, a.speed - 250);
  const rmax = w.range * altF * clamp(0.62 + closure / 1100, 0.32, 1.25);
  return { rmax, rne: rmax * (w.type === 'ir' ? 0.55 : 0.42), rmin: w.minR, closure };
}
const AI_SKILL = [
  { name: 'Rookie', react: 0.9, aim: 2.4, gFrac: 0.72, cm: 0.45, fire: 0.75, spread: 2.0, notch: 0.4 },
  { name: 'Veteran', react: 0.45, aim: 1.3, gFrac: 0.88, cm: 0.8, fire: 0.9, spread: 1.4, notch: 0.75 },
  { name: 'Ace', react: 0.2, aim: 0.7, gFrac: 1.0, cm: 1.0, fire: 1.0, spread: 1.05, notch: 1.0 },
];

class AIPilot {
  constructor(ac, diff) {
    this.ac = ac; this.sk = AI_SKILL[clamp(diff, 0, 2)]; this.p = ac.def.ai;
    this.gunSpread = this.sk.spread; this.state = 'patrol'; this.t = 0; this.decT = 0;
    this.target = null; this.lastShot = -99; this.cmT = 0; this.crankDir = Math.random() < 0.5 ? 1 : -1;
    this.patrol = null; this.extendT = 0; this.stuckT = 0; this.lastOff = 0; this.aimNoise = new V3();
    this.desired = new V3(0, 0, -1); this.thr = 0.85; this.gf = 1; this.waypoints = null; this.wpi = 0;
  }
  // ---------- steering ----------
  steer(d, gFrac = 1, fine = false) {
    const a = this.ac, c = a.ctl, f = a.def.fm;
    const qi = _q1.copy(a.quat).invert();
    const b = _v1.copy(d).normalize();
    if (!fine && a.speed > 30 && Math.abs(a.alpha) < 0.3) b.add(a.fwd).addScaledVector(a.vel, -1 / a.speed).normalize(); // steer flight path, not nose
    b.applyQuaternion(qi);
    const up = _v2.set(0, 1, 0).applyQuaternion(qi);
    const bank = Math.atan2(-up.x, up.y);
    const off = Math.acos(clamp(-b.z, -1, 1));
    const rr = f.rollRate * DEG;
    const yawErr = Math.atan2(b.x, -b.z), pitchErr = Math.atan2(b.y, -b.z);
    if (!fine && off < 10 * DEG) {
      // navigation: gentle, wings-level preference
      const wantBank = clamp(yawErr * 4, -1.2, 1.2);
      c.roll = clamp((wantBank - bank) * 6 / rr, -1, 1);
      c.pitch = clamp(pitchErr * 9 * Math.cos(bank) + Math.abs(Math.sin(bank)) * 0.25, -0.6, gFrac);
      c.yaw = clamp(yawErr * 4, -1, 1);
      return;
    }
    // combat steering: roll target into the lift plane, then pull proportionally
    const below = b.y < 0 && off < 18 * DEG;
    const rollErr = below ? Math.atan2(-b.x, -b.y) : Math.atan2(b.x, b.y);
    const rw = fine ? smooth(0.6 * DEG, 5 * DEG, off) : 1;
    c.roll = clamp(rollErr * rw * 6 / rr, -1, 1);
    const inPlane = Math.max(0, Math.cos(rollErr));
    let pitch = below ? -off * 7 * inPlane : off * 7 * inPlane;
    if (!below && off > 30 * DEG && Math.abs(rollErr) < 1.1) pitch = Math.max(pitch, gFrac);
    c.pitch = clamp(pitch + (fine ? pitchErr * 2 : 0), below ? -0.6 : -0.15, gFrac);
    c.yaw = fine ? clamp(yawErr * 10, -1, 1) : 0;
  }
  levelDir(heading, climb) { return new V3(Math.sin(heading), climb, -Math.cos(heading)).normalize(); }
  // ---------- main ----------
  update(dt) {
    const a = this.ac, g = a.game; if (!a.alive) { a.ctl.gun = false; return; }
    this.t += dt; this.decT -= dt;
    if (a.def.ai.style === 'transport') return this.transport(dt);
    if (this.decT <= 0) { this.decT = this.sk.react * rand(0.6, 1.2); this.decide(); if (a.hasTanks && (this.state === 'dogfight' || this.state === 'defend' || a.fuelExt < 1)) a.jettison(); }
    let gFrac = this.sk.gFrac * this.gf, d = this.desired.clone();
    a.ctl.gun = false;
    switch (this.state) {
      case 'defend': d = this.defend(dt); gFrac = 1; break;
      case 'bvr': d = this.bvr(dt); break;
      case 'dogfight': d = this.dogfight(dt); gFrac = this.sk.gFrac; break;
      case 'extend': d = this.extend(dt); break;
      case 'raid': d = this.raid(dt); break;
      default: d = this.patrolDir(dt);
    }
    // ---- safety overrides ----
    const T = g.world.terrain, V = a.speed;
    let danger = 0;
    for (const s of [1, 2, 3.5, 5, 7, 10]) {
      const px = a.pos.x + a.vel.x * s, pz = a.pos.z + a.vel.z * s, py = a.pos.y + a.vel.y * s + Math.min(a.vel.y, 0) * s * 0.3;
      const h = Math.max(T.height(px, pz), g.world.def.water || -1e9) + 200 + V * 0.35;
      if (py < h) danger = Math.max(danger, (h - py) / 200 + (10 - s) / 10);
    }
    if (a.agl < 220) danger = Math.max(danger, 1);
    if (danger > 0) {
      const f = a.fwd; const hd = Math.atan2(f.x, -f.z);
      const climb = clamp(0.35 + danger * 0.4, 0.3, 1.2);
      d = this.levelDir(hd, climb); a.ctl.gun = false; gFrac = 1;
      this.steer(d, gFrac);
      if (_v2.set(0, 1, 0).applyQuaternion(a.quat).y < 0.2) { a.ctl.pitch = 0.1; } // roll upright first when inverted
      this.thr = 1;
    } else {
      // friendly collision avoidance
      for (const o of g.aircraft) {
        if (o === a || !o.alive) continue;
        const rel = _v3.copy(o.pos).sub(a.pos); const dd = rel.length(); if (dd > 450) continue;
        const rv = _v4.copy(o.vel).sub(a.vel); const tca = -rel.dot(rv) / Math.max(rv.lengthSq(), 1);
        if (tca > 0 && tca < 4) { const miss = rel.clone().addScaledVector(rv, tca).length(); if (miss < 120 && (o.team === a.team || this.state !== 'dogfight')) { d.addScaledVector(rel.normalize(), -1.5).y += 0.3; } }
      }
      // ceiling / map edge
      const lim = WORLD * 0.42;
      if (Math.abs(a.pos.x) > lim || Math.abs(a.pos.z) > lim) { const home = new V3(-a.pos.x, 0, -a.pos.z).normalize(); d.lerp(home, smooth(lim, lim + 4000, Math.max(Math.abs(a.pos.x), Math.abs(a.pos.z)))); }
      if (a.pos.y > 15500) d.y = Math.min(d.y, -0.1);
      // energy: avoid stalls
      if (V < 150 && this.state !== 'defend') { gFrac = Math.min(gFrac, 0.45); this.thr = 1; if (d.y > 0) d.y *= 0.3; }
      this.steer(d, gFrac, this.fine);
    }
    a.ctl.thr = damp(a.ctl.thr, this.thr, 3, dt);
    // countermeasures
    this.cmT -= dt;
  }
  decide() {
    const a = this.ac, g = a.game;
    this.fine = false;
    // threats
    const ms = a.warn.missiles;
    let threat = null, td = Infinity;
    for (const m of ms) { const d = m.pos.distanceTo(a.pos); if (d < td) { td = d; threat = m; } }
    if (threat && Math.random() < this.sk.cm + 0.1 && (td < 14000 || threat.w.type === 'ir')) { this.state = 'defend'; this.threat = threat; return; }
    if (a.raid) { this.state = 'raid'; return; }
    if (this.state === 'extend' && this.extendT > 0) return;
    // target selection
    const pic = g.picture ? g.picture[a.team] : null;
    let best = null, bs = Infinity;
    const consider = (t) => {
      if (!t.alive || t.team === a.team) return;
      const d = t.pos.distanceTo(a.pos); const off = 1 - _v1.copy(t.pos).sub(a.pos).normalize().dot(a.fwd);
      let s = d * (1 + off * 0.6);
      if (t.isObjective) s *= t.striker ? 0.8 : 0.45;
      if (t.radar && t.radar.lock === a) s *= 0.7;
      if (t === this.target) s *= 0.8;
      if (s < bs) { bs = s; best = t; }
    };
    for (const [t] of a.radar.contacts) consider(t);
    if (pic) for (const [t] of pic) consider(t);
    if (this.forceTarget && this.forceTarget.alive) best = this.forceTarget;
    this.target = best;
    if (!best) { this.state = 'patrol'; return; }
    const d = best.pos.distanceTo(a.pos);
    this.state = d < ((g.M && g.M.close) ? 9000 : 6500) ? 'dogfight' : 'bvr';
    // lock management
    if (a.canLock(best)) { if (a.radar.lock !== best && (a.def.radar.range > 0)) a.lockTarget(best); }
    else if (a.radar.lock && !a.radar.lock.alive) a.lockTarget(null);
  }
  patrolDir(dt) {
    const a = this.ac, p = this.patrol || new V3(0, 0, 0);
    const alt = this.p.alt * ((a.game.M && a.game.M.close) ? 0.6 : 1);
    const to = new V3(p.x - a.pos.x, 0, p.z - a.pos.z); const dd = to.length();
    if (dd < 3000) { // orbit around point (racetrack-ish)
      const ang = this.t * 0.03 + a.id; to.set(Math.cos(ang) * 8000 + p.x - a.pos.x, 0, Math.sin(ang) * 8000 + p.z - a.pos.z);
    }
    to.normalize(); to.y = clamp((alt - a.pos.y) / 3000, -0.35, 0.35);
    this.thr = 0.86; return to;
  }
  bvr(dt) {
    const a = this.ac, t = this.target, g = a.game;
    const R = _v3.copy(t.pos).sub(a.pos); const d = R.length(); const los = R.clone().divideScalar(d);
    let dir = los.clone();
    // climb toward preferred altitude for energy
    const alt = this.p.alt; dir.y += clamp((alt - a.pos.y) / 8000, -0.15, 0.25);
    this.thr = this.p.style === 'interceptor' ? 1 : 0.95;
    // weapon choice
    const lock = a.radar.lock === t && a.radar.lockQ > 0.55;
    const sl = a.slots[3].some((s) => !s.fired) ? 3 : a.slots[2].some((s) => !s.fired) ? 2 : 0;
    const inFlight = g.weapons.missiles.filter((m) => m.owner === a && m.target === t && !m.lost && !m.decoyed);
    if (sl && lock) {
      const st = a.slots[sl].find((s) => !s.fired); const lz = launchZone(st.w, a, t);
      const range = lz.rmax * this.sk.fire * (0.65 + this.p.engage * 0.35);
      const maxInFlight = this.sk.name === 'Ace' ? 2 : 1;
      if (d < range && d > lz.rmin && inFlight.length < maxInFlight && g.time - this.lastShot > 6 && los.dot(a.fwd) > Math.cos(25 * DEG) && g.weaponsFree) {
        a.selected = sl; a.fireMissile(t); this.lastShot = g.time;
      }
    }
    // crank while supporting missiles
    const support = inFlight.find((m) => m.w.type === 'sarh' || (m.w.type === 'arh' && !m.active));
    if (support) {
      const cone = (a.def.radar.cone - 8) * DEG;
      const side = new V3().crossVectors(los, UP).normalize().multiplyScalar(this.crankDir);
      dir = los.clone().multiplyScalar(Math.cos(cone * 0.85)).addScaledVector(side, Math.sin(cone * 0.85));
      dir.y = los.y * 0.5; this.thr = 0.9;
    } else if (inFlight.length && inFlight.every((m) => m.active) && this.p.style !== 'turn' && d > 15000 && this.sk.name !== 'Rookie') {
      // pitbull: go cold briefly (beam/drag)
      const away = los.clone().negate(); away.y = -0.05; dir = away; this.thr = 1;
    }
    // no radar missiles: press in to merge
    if (!sl) { this.thr = 1; }
    return dir;
  }
  dogfight(dt) {
    const a = this.ac, t = this.target, g = a.game, sk = this.sk;
    const R = _v3.copy(t.pos).sub(a.pos); const d = R.length(); const los = R.clone().divideScalar(d);
    const off = Math.acos(clamp(los.dot(a.fwd), -1, 1));
    const aspect = t.fwd.dot(los); // >0 => we are behind target
    let dir;
    const V = a.speed;
    // stalemate detection -> break the circle
    // stalemate detection (angles not improving) -> yo-yo / extend / vertical
    this.offAcc = (this.offAcc || off) * 0.99 + off * 0.01;
    this.stuckT = off > 30 * DEG && off > this.offAcc - 0.02 ? this.stuckT + dt : Math.max(0, this.stuckT - dt * 3);
    if (this.stuckT > 9) {
      this.stuckT = 0; const r = Math.random();
      if (V < 170 || r < 0.25) { this.state = 'extend'; this.extendT = rand(5, 8); this.extendDir = a.fwd.clone().setY(-0.1).normalize(); return this.extend(dt); }
      else if (r < 0.7) this.yoyoT = rand(4, 6); else this.vertT = rand(4, 6);
    }
    if (d < 1400 && a.gun && a.gun.ammo > 0) {
      dir = gunLead(a, t, new V3());
      dir.add(this.aimNoise.set(Math.sin(this.t * 1.3), Math.sin(this.t * 1.7 + 1), Math.cos(this.t * 1.1)).multiplyScalar(0.006 * sk.aim));
      this.fine = off < 20 * DEG;
      const err = Math.acos(clamp(dir.dot(a.fwd), -1, 1));
      if (err < (1.6 + 2.5 * sk.aim / Math.max(d / 100, 1)) * DEG + 6 / Math.max(d, 1) && d < 1000) a.ctl.gun = true;
    } else {
      // lead pursuit with some lag at high closure to avoid overshoot
      const closure = -_v2.copy(t.vel).sub(a.vel).dot(los);
      const lead = closure > 120 && d < 2500 ? -0.3 : clamp(d / 900, 0, 2.5);
      dir = R.clone().addScaledVector(t.vel, lead).addScaledVector(a.vel, -lead * 0.3).normalize();
      this.fine = false;
    }
    if (this.vertT > 0) { this.vertT -= dt; dir.y += 0.8; dir.normalize(); this.thr = 1; }
    if (this.yoyoT > 0 && a.agl > 1500) { this.yoyoT -= dt; dir.y -= 0.45; dir.normalize(); this.thr = 1; }
    // IR missile shot
    const sk2 = a.seeker;
    if (sk2.locked && sk2.target === t && g.time - this.lastShot > 3.5 && g.weaponsFree) {
      const lz = launchZone(sk2.w, a, t);
      if (d < lz.rmax * sk.fire * 0.9 && d > lz.rmin) { a.selected = 1; a.fireMissile(t); this.lastShot = g.time; }
    } else if (a.slots[2].some((s) => !s.fired) && a.radar.lock === t && a.radar.lockQ > 0.7 && d > 2500 && off < 20 * DEG && g.time - this.lastShot > 6 && g.weaponsFree) {
      const st = a.slots[2].find((s) => !s.fired); if (d > st.w.minR * 1.3) { a.selected = 2; a.fireMissile(t); this.lastShot = g.time; }
    }
    // throttle / energy
    const corner = 230;
    this.thr = V < corner ? 1 : off > 60 * DEG ? 0.92 : d < 700 && aspect > 0.5 ? 0.7 : 0.9;
    if (aspect < -0.5 && d < 2000 && t.radar && t.radar.lock === a) { // enemy on our six: break
      const side = new V3().crossVectors(a.fwd, UP).normalize().multiplyScalar(this.crankDir);
      dir = side.addScaledVector(a.fwd, 0.2); dir.y = 0.1; this.thr = 1;
      if (this.cmT <= 0 && Math.random() < sk.cm) { a.dropCM(); this.cmT = 1.2; }
    }
    return dir;
  }
  raid(dt) {
    const a = this.ac, T = a.game.world.terrain, r = a.raid;
    const to = new V3(r.x - a.pos.x, 0, r.z - a.pos.z).normalize();
    const want = Math.max(T.height(a.pos.x + a.vel.x * 8, a.pos.z + a.vel.z * 8), T.height(a.pos.x, a.pos.z)) + (a.striker ? 1100 : 1800);
    to.y = clamp((want - a.pos.y) / 2500, -0.25, 0.3); this.thr = 0.97; return to;
  }
  extend(dt) {
    const a = this.ac; this.extendT -= dt; this.thr = 1;
    if (this.extendT <= 0) { this.state = 'dogfight'; this.decT = 0; }
    const d = (this.extendDir || a.fwd.clone()).clone(); d.y = -0.04; return d;
  }
  defend(dt) {
    const a = this.ac, m = this.threat, sk = this.sk;
    if (!m || m.done || m.lost || m.decoyed) { this.state = 'patrol'; this.decT = 0; return a.fwd.clone(); }
    const R = _v3.copy(a.pos).sub(m.pos); const d = R.length(); const away = R.clone().divideScalar(d);
    let dir;
    const ir = m.w.type === 'ir';
    if (!ir && d > 5000 && sk.notch > Math.random() * 0.5) {
      // notch: fly perpendicular to missile LOS, slightly down
      const side = new V3().crossVectors(away, UP).normalize();
      if (side.dot(a.fwd) < 0) side.negate();
      dir = side; dir.y = a.agl > 1500 ? -0.25 : 0.0; this.thr = 0.85;
      if (this.cmT <= 0 && d < 12000) { a.dropCM(); this.cmT = rand(0.9, 1.6) / sk.cm; }
    } else if (d > 9000) {
      dir = away.clone(); dir.y = -0.1; this.thr = 1; // drag it out
    } else {
      // last-ditch break: perpendicular + pull
      const side = new V3().crossVectors(away, a.fwd).cross(away).normalize().negate();
      dir = side.lengthSq() > 0.1 ? side : a.fwd.clone().add(_v4.set(0, 1, 0));
      if (d < 3500 && this.cmT <= 0) { a.dropCM(); this.cmT = (ir ? 0.35 : 0.6) / sk.cm; }
      this.thr = ir ? 0.6 : 1;
    }
    return dir;
  }
  transport(dt) {
    const a = this.ac; const wp = this.waypoints && this.waypoints[this.wpi];
    if (!wp) { this.steer(a.fwd.clone().setY(0), 0.4); a.ctl.thr = 0.8; return; }
    const to = new V3(wp.x - a.pos.x, 0, wp.z - a.pos.z); if (to.length() < 2500) this.wpi = this.loop ? (this.wpi + 1) % this.waypoints.length : Math.min(this.wpi + 1, this.waypoints.length - 1);
    const hf = Math.atan2(a.fwd.x, -a.fwd.z), dh = clamp(wrapPi(Math.atan2(to.x, -to.z) - hf), -0.3, 0.3);
    const up = _v4.set(0, 1, 0).applyQuaternion(a.quat);
    to.set(Math.sin(hf + dh), 0, -Math.cos(hf + dh)); to.y = clamp((wp.y - a.pos.y) / 2500, -0.15, 0.15) + clamp(-a.vel.y / 120, -0.1, 0.1) + (up.y < 0.75 ? 0.06 : 0);
    const T = a.game.world.terrain; const ah = T.height(a.pos.x + a.vel.x * 10, a.pos.z + a.vel.z * 10);
    if (a.pos.y < ah + 500) to.y = 0.3;
    this.steer(to, 0.5); a.ctl.thr = 0.85;
    this.cmT -= dt; if (a.warn.missile && this.cmT <= 0) { a.dropCM(); this.cmT = 0.8; }
  }
}
