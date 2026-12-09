// ---------- Sensors: radar, IRST, datalink, RWR, MAWS, locks, IR seeker ----------
const Sensors = {
  terrainMasked(T, a, b) {
    for (let i = 1; i < 10; i++) {
      const t = i / 10, x = lerp(a.x, b.x, t), y = lerp(a.y, b.y, t), z = lerp(a.z, b.z, t);
      if (T.height(x, z) > y) return true;
    }
    return false;
  },
  // detection quality 0..1 of target t by radar of a (0 = not detected)
  radarDetect(game, a, t, coneMul = 1) {
    const r = a.def.radar; if (!r.range || !a.radarOn) return 0;
    const R = _v1.copy(t.pos).sub(a.pos); const d = R.length(); R.divideScalar(d);
    if (R.dot(a.fwd) < Math.cos(r.cone * DEG * coneMul)) return 0;
    let range = r.range * Math.pow(t.rcs / 5, 0.25);
    const tagl = t.pos.y - game.world.terrain.height(t.pos.x, t.pos.z);
    const lookdown = t.pos.y < a.pos.y && tagl < 3000;
    if (lookdown) {
      range *= lerp(r.lookdown, 1, smooth(500, 3000, tagl));
      const radial = Math.abs(_v2.copy(t.vel).sub(a.vel).dot(R)) / Math.max(t.speed, 1);
      if (radial < 0.12 * (r.gen >= 4 ? 0.6 : 1.4) && t.speed > 60) return 0; // doppler notch
    }
    if (d > range) return 0;
    if (game.world.def.type === 'mountains' && Sensors.terrainMasked(game.world.terrain, a.pos, t.pos)) return 0;
    return clamp(1.25 - d / range, 0.05, 1);
  },
  irstDetect(game, a, t) {
    const r = a.def.radar; if (!r.irst) return 0;
    const R = _v1.copy(t.pos).sub(a.pos); const d = R.length(); R.divideScalar(d);
    if (R.dot(a.fwd) < Math.cos(60 * DEG)) return 0;
    const rearAspect = -_v2.copy(t.fwd).dot(R) < -0.3 ? 1.4 : 1; // seeing its tailpipe
    const range = r.irst * (0.55 + t.ab * 0.65) * rearAspect * (0.6 + 0.4 * smooth(0, 11000, t.pos.y));
    if (d > range) return 0;
    if (Sensors.terrainMasked(game.world.terrain, a.pos, t.pos)) return 0;
    return clamp(1.2 - d / range, 0.05, 1);
  },
  visual(game, a, t) {
    const d = a.pos.distanceTo(t.pos); if (d > 7000) return 0;
    if (Sensors.terrainMasked(game.world.terrain, a.pos, t.pos)) return 0;
    return 1;
  },
  // full scan for one aircraft
  scan(game, a) {
    const C = a.radar.contacts, now = game.time;
    for (const t of game.aircraft) {
      if (t === a || !t.alive || t.team === a.team) continue;
      const rd = Sensors.radarDetect(game, a, t), ir = rd ? 0 : Sensors.irstDetect(game, a, t), vis = rd || ir ? 0 : Sensors.visual(game, a, t);
      if (rd || ir || vis) {
        let c = C.get(t); if (!c) { c = { t, first: now }; C.set(t, c); }
        c.last = now; c.src = rd ? 'radar' : ir ? 'irst' : 'vis'; c.q = rd || ir || 0.5; c.own = true;
        c.pos = t.pos.clone(); c.vel = t.vel.clone();
        if (rd) t.rwrPing(a, false);
      } else { const c = C.get(t); if (c) c.own = false; }
    }
    for (const [t, c] of C) if (!t.alive || now - c.last > 8) { C.delete(t); }
  },
  // build team datalink picture
  datalink(game) {
    const pic = { blue: new Map(), red: new Map() };
    for (const a of game.aircraft) {
      if (!a.alive || a.team === 'neutral') continue;
      for (const [t, c] of a.radar.contacts) if (c.own && game.time - c.last < 2) pic[a.team].set(t, c);
    }
    // AWACS for BVR / intercept modes (limited coverage)
    if (game.awacs) for (const t of game.aircraft) {
      if (!t.alive) continue; const team = t.team === 'blue' ? 'red' : 'blue';
      if (!game.awacs[team]) continue;
      const agl = t.pos.y - game.world.terrain.height(t.pos.x, t.pos.z);
      if (agl > 900 && !pic[team].has(t)) pic[team].set(t, { t, pos: t.pos.clone(), vel: t.vel.clone(), src: 'awacs', last: game.time, q: 0.4 });
    }
    game.picture = pic;
  },
};

// ---- per-aircraft sensor/fire-control logic ----
Object.assign(Aircraft.prototype, {
  rwrPing(emitter, lock) {
    if (!this.alive) return;
    const e = this.rwr || (this.rwr = new Map());
    const x = e.get(emitter) || {}; x.t = this.game.time; x.lock = lock || (x.lock && this.game.time - x.lockT < 0.6); if (lock) x.lockT = this.game.time; e.set(emitter, x);
  },
  canLock(t) {
    const c = this.radar.contacts.get(t); if (!c || !c.own) return false;
    return c.src === 'radar' || c.src === 'irst' || (c.src === 'vis' && this.pos.distanceTo(t.pos) < 7000 && this.def.radar.range > 0);
  },
  lockTarget(t) {
    if (this.radar.lock === t) return;
    this.radar.lock = t; this.radar.lockQ = 0; this.radar.lockT = 0; this.radar.lockMem = 0;
    if (this.isPlayer && t) AUDIO.lockTone();
  },
  cycleLock() {
    // pick contact nearest to boresight that is lockable, cycling
    const list = [];
    for (const [t, c] of this.radar.contacts) if (this.canLock(t)) { const d = _v1.copy(t.pos).sub(this.pos).normalize().dot(this.fwd); list.push({ t, d }); }
    if (!list.length) { this.lockTarget(null); return; }
    list.sort((a, b) => b.d - a.d);
    const i = list.findIndex((x) => x.t === this.radar.lock);
    this.lockTarget(list[(i + 1) % list.length].t);
  },
  updateSensors(dt) {
    const g = this.game;
    if (!this.alive) { this.radar.lock = null; return; }
    this.scanT = (this.scanT || Math.random() * 0.3) - dt;
    if (this.scanT <= 0) { this.scanT = 0.3; Sensors.scan(g, this); }
    // radar lock maintenance
    const L = this.radar.lock;
    if (L) {
      let q = 0;
      if (L.alive) {
        const rq = Sensors.radarDetect(g, this, L, 1.0), iq = rq ? 0 : Sensors.irstDetect(g, this, L), vq = (rq || iq) ? 0 : (this.pos.distanceTo(L.pos) < 7000 && this.def.radar.range > 0 ? Sensors.visual(g, this, L) : 0);
        q = Math.max(rq, iq * 0.9, vq * 0.8);
        if (rq) L.rwrPing(this, true);
      }
      if (q > 0) { this.radar.lockMem = 0; this.radar.lockT += dt; this.radar.lockQ = damp(this.radar.lockQ, clamp(q * 1.25, 0, 1) * smooth(0, 1.2, this.radar.lockT), 3, dt); }
      else { this.radar.lockMem += dt; this.radar.lockQ = damp(this.radar.lockQ, 0, 2, dt); if (this.radar.lockMem > 2.5 || !L.alive) { this.radar.lock = null; if (this.isPlayer) AUDIO.tone(300, 0.25, 0.15, 'square'); } }
    }
    // IR seeker (selected slot 1)
    const sk = this.seeker;
    const ir = this.slots[1].find((s) => !s.fired);
    if (ir && (this.selected === 1 || !this.isPlayer)) {
      const w = ir.w;
      // slave to radar lock if inside seeker cone, otherwise boresight search
      let best = null, bestD = Infinity;
      const cands = this.radar.lock ? [this.radar.lock] : g.aircraft;
      for (const t of cands) {
        if (!t || !t.alive || t.team === this.team) continue;
        const R = _v1.copy(t.pos).sub(this.pos); const d = R.length(); R.divideScalar(d);
        const off = Math.acos(clamp(R.dot(this.fwd), -1, 1)) / DEG;
        if (off > w.lockCone / (this.radar.lock ? 1 : 2.2)) continue;
        if (d > w.range * (0.75 + t.ab * 0.35) || d < 150) continue;
        if (w.aspect === 'rear' && _v2.copy(t.fwd).dot(R) < 0.35 && t.ab < 0.5) continue;
        if (Sensors.terrainMasked(g.world.terrain, this.pos, t.pos)) continue;
        if (off < bestD) { bestD = off; best = t; }
      }
      if (best && best === sk.target) sk.t += dt; else { sk.target = best; sk.t = 0; }
      sk.locked = !!best && sk.t >= w.lockTime;
      sk.w = w;
    } else { sk.target = null; sk.t = 0; sk.locked = false; sk.w = null; }
  },
  updateWarnings(dt) {
    const g = this.game, now = g.time;
    const w = this.warn; w.lockers.length = 0; w.searchers = w.searchers || []; w.searchers.length = 0; w.missiles.length = 0;
    if (this.rwr) for (const [e, x] of this.rwr) {
      if (now - x.t > 1.2 || !e.alive) { this.rwr.delete(e); continue; }
      (x.lock && now - x.lockT < 0.6 ? w.lockers : w.searchers).push(e);
    }
    for (const m of g.weapons.missiles) {
      if (m.target !== this || m.lost || m.decoyed) continue;
      const d = m.pos.distanceTo(this.pos);
      const radarWarn = (m.w.type === 'sarh' && m.supported) || (m.w.type === 'arh' && m.active);
      const maws = this.def.radar.maws && d < 10000 && m.burning;
      const vis = d < 2500 && m.burning;
      if (radarWarn || maws || vis) w.missiles.push(m);
    }
    w.lock = w.lockers.length > 0; w.missile = w.missiles.length > 0;
  },
});
