// ---------- Weapons: bullets, missiles, countermeasures ----------
class Weapons {
  constructor(game) {
    this.game = game; this.N = 2000;
    this.bp = new Float32Array(this.N * 3); this.bv = new Float32Array(this.N * 3); this.bt = new Float32Array(this.N);
    this.bo = new Array(this.N); this.bw = new Array(this.N); this.btr = new Uint8Array(this.N); this.bn = 0;
    this.missiles = []; this.decoys = [];
  }
  clear() {
    this.bn = 0;
    for (const m of this.missiles) this.removeMissile(m, true);
    this.missiles = []; this.decoys = [];
  }
  // ---- guns ----
  // generic shot (ground AAA): position p, unit direction d
  shot(o, w, p, d, tracer) {
    if (this.bn >= this.N) return;
    const i = this.bn++, k = i * 3, sp = w.spread, a = rand(0, 6.283), m = Math.sqrt(Math.random()) * sp;
    const r = _v3.set(-d.z, 0, d.x).normalize(), u = _v4.crossVectors(r, d);
    const v = _v2.copy(d).addScaledVector(r, Math.cos(a) * m).addScaledVector(u, Math.sin(a) * m).normalize().multiplyScalar(w.vel);
    this.bp[k] = p.x; this.bp[k + 1] = p.y; this.bp[k + 2] = p.z; this.bv[k] = v.x; this.bv[k + 1] = v.y; this.bv[k + 2] = v.z;
    this.bt[i] = 0; this.bo[i] = o; this.bw[i] = w; this.btr[i] = tracer ? 1 : 0;
  }
  bullet(o, w, tracer, age = 0) {
    if (this.bn >= this.N) return;
    const i = this.bn++, gp = o.model.info.gun;
    const p = o.toWorld(_v2.set(gp[0], gp[1], gp[2] - o.def.zc));
    const f = o.fwd, r = _v3.set(1, 0, 0).applyQuaternion(o.quat), u = _v4.set(0, 1, 0).applyQuaternion(o.quat);
    const sp = w.spread * (o.ai ? o.ai.gunSpread : 1);
    const a = rand(0, 6.283), m = Math.sqrt(Math.random()) * sp;
    // guns are bore-sighted slightly up (gun cross)
    const d = new V3().copy(f).addScaledVector(r, Math.cos(a) * m).addScaledVector(u, Math.sin(a) * m + 0.0035).normalize();
    const v = d.multiplyScalar(w.vel).add(o.vel);
    const k = i * 3, adv = age + 0.004;
    this.bp[k] = p.x + (v.x - o.vel.x) * adv; this.bp[k + 1] = p.y + (v.y - o.vel.y) * adv; this.bp[k + 2] = p.z + (v.z - o.vel.z) * adv;
    this.bv[k] = v.x; this.bv[k + 1] = v.y; this.bv[k + 2] = v.z;
    this.bt[i] = 0; this.bo[i] = o; this.bw[i] = w; this.btr[i] = tracer ? 1 : 0;
    if (o.isPlayer || this.game.camera.position.distanceToSquared(p) < 250000) {
      if (Math.random() < 0.5) this.game.fx.fire.emit({ p: p.clone(), v: o.vel.clone(), s0: w.caliber > 25 ? 2.4 : 1.6, s1: 0.4, life: 0.05, c0: [1, 0.8, 0.45], a: 1 });
    }
  }
  updateBullets(dt) {
    const g = this.game, T = g.world.terrain, tr = g.fx.tracers, P = this.bp, Vv = this.bv;
    const ac = g.aircraft;
    tr.begin();
    const a = new V3(), b = new V3(), c = new V3();
    for (let i = 0; i < this.bn; i++) {
      const k = i * 3;
      a.set(P[k], P[k + 1], P[k + 2]);
      Vv[k + 1] -= G0 * dt;
      const sp = Math.hypot(Vv[k], Vv[k + 1], Vv[k + 2]); const drag = 1 - 0.00012 * sp * dt * Math.exp(-a.y / 9000);
      Vv[k] *= drag; Vv[k + 1] *= drag; Vv[k + 2] *= drag;
      b.set(a.x + Vv[k] * dt, a.y + Vv[k + 1] * dt, a.z + Vv[k + 2] * dt);
      this.bt[i] += dt;
      let dead = this.bt[i] > 2.6;
      const o = this.bo[i], w = this.bw[i];
      if (!dead) {
        for (const t of ac) {
          if (t === o || !t.alive || t.team === o.team && !g.ff) continue;
          const R = t.def.span * 0.5 + 2;
          // segment vs sphere (relative motion)
          c.set(Vv[k] - t.vel.x, Vv[k + 1] - t.vel.y, Vv[k + 2] - t.vel.z).multiplyScalar(dt);
          const ox = a.x - (t.pos.x - t.vel.x * dt), oy = a.y - (t.pos.y - t.vel.y * dt), oz = a.z - (t.pos.z - t.vel.z * dt);
          const L2 = c.lengthSq(); let s = L2 > 0 ? -(ox * c.x + oy * c.y + oz * c.z) / L2 : 0; s = clamp(s, 0, 1);
          const cx = ox + c.x * s, cy = oy + c.y * s, cz = oz + c.z * s;
          if (cx * cx + cy * cy + cz * cz > R * R) continue;
          // refine in local frame: approximate cross-shaped hit volume
          const lp = _v1.set(cx, cy, cz).applyQuaternion(_q1.copy(t.quat).invert());
          const hl = t.def.len * 0.5, hs = t.def.span * 0.5;
          const inFus = Math.abs(lp.x) < 1.9 && Math.abs(lp.y) < 1.9 && Math.abs(lp.z) < hl + 0.5;
          const inWing = Math.abs(lp.x) < hs + 0.5 && Math.abs(lp.y) < 1.3 && lp.z > -hl * 0.35 && lp.z < hl * 0.75;
          if (!(inFus || inWing)) continue;
          const hp = new V3(t.pos.x + cx - t.vel.x * dt * (1 - s), t.pos.y + cy - t.vel.y * dt * (1 - s), t.pos.z + cz - t.vel.z * dt * (1 - s));
          t.damage(w.dmg * rand(0.8, 1.2), hp, o, 'gun', w.name.split(' ')[0]); o.stats.hits++;
          if (g.camera.position.distanceToSquared(hp) < 9e6) g.fx.sparks(hp, t.vel, w.caliber > 25 ? 8 : 5);
          if (o.isPlayer) g.hud.hitMarker();
          dead = true; break;
        }
      }
      const th = T.height(b.x, b.z);
      if (!dead && g.ground.length && b.y < th + 30) {
        for (const u of g.ground) {
          if (!u.alive || u.team === o.team) continue;
          const dx = b.x - u.pos.x, dy = b.y - u.pos.y, dz = b.z - u.pos.z;
          if (dx * dx + dy * dy + dz * dz > u.r * u.r) continue;
          u.damage(w.dmg * rand(0.8, 1.2), b, o, 'gun', w.name.split(' ')[0]); o.stats.hits++;
          if (g.camera.position.distanceToSquared(b) < 9e6) g.fx.sparks(b.clone(), new V3(), 5);
          if (o.isPlayer) g.hud.hitMarker();
          dead = true; break;
        }
      }
      if (!dead && b.y < th + 0.5) { dead = true; if (g.camera.position.distanceToSquared(b) < 4e6 && Math.random() < 0.35) g.fx.groundImpact(b.clone(), false); }
      if (dead) { this.killBullet(i); i--; continue; }
      P[k] = b.x; P[k + 1] = b.y; P[k + 2] = b.z;
      if (this.btr[i]) {
        const red = o.team === 'red';
        tr.add(b, c.set(Vv[k], Vv[k + 1], Vv[k + 2]), red ? [1.0, 0.35, 0.18] : [1.0, 0.75, 0.3], w.caliber > 25 ? 0.55 : 0.4);
      }
    }
    tr.end();
  }
  killBullet(i) {
    const j = --this.bn; if (i === j) return;
    for (let q = 0; q < 3; q++) { this.bp[i * 3 + q] = this.bp[j * 3 + q]; this.bv[i * 3 + q] = this.bv[j * 3 + q]; }
    this.bt[i] = this.bt[j]; this.bo[i] = this.bo[j]; this.bw[i] = this.bw[j]; this.btr[i] = this.btr[j];
  }
  // ---- missiles ----
  missile(owner, w, pos, target, eject) {
    const g = this.game;
    const mesh = MK.missileMesh(w.model); mesh.position.copy(pos); mesh.quaternion.copy(owner.quat); g.scene.add(mesh);
    const m = {
      owner, w, mesh, pos: pos.clone(), vel: owner.vel.clone(), quat: owner.quat.clone(), t: 0, target: target || null,
      ignite: eject ? 0.3 : 0.02, burning: false, lost: false, active: w.type === 'ir' || (w.type === 'arh' && target && owner.pos.distanceTo(target.pos) < w.active),
      lastKnown: target ? target.pos.clone() : null, lastKnownV: target ? target.vel.clone() : new V3(), decoyed: null, trail: null, done: false, seen: new Set(),
      launchR: target ? owner.pos.distanceTo(target.pos) : 0, id: ++ENT_ID, team: owner.team, warned: false,
    };
    if (eject) m.vel.addScaledVector(_v1.set(0, -1, 0).applyQuaternion(owner.quat), 9);
    if (!target && w.type !== 'sarh' && w.type !== 'ag') m.maddog = true;
    if (w.type === 'ag') { m.active = false; m.aim = target ? target.pos.clone() : null; if (w.ag === 'rkt' || w.ag === 'bomb') m.target = null; }
    this.missiles.push(m);
    if (owner.isPlayer) { if (w.type === 'ag' && w.ag !== 'agm' && w.ag !== 'arm') { if (w.ag !== 'rkt') AUDIO.tone(85, 0.15, 0.35, 'triangle'); else AUDIO.burst({ f0: 2400, f1: 600, dur: 0.35, vol: 0.25, att: 0.01 }); } else AUDIO.missileLaunch(); } else { const d = g.camera.position.distanceTo(pos); if (d < 3000) AUDIO.burst({ f0: 1800, f1: 300, dur: 1.2, vol: 0.5 / (1 + d / 300), att: 0.05 }); }
    g.onMissileLaunch(m);
    return m;
  }
  seekerCanSee(m, tpos) {
    const los = _v1.copy(tpos).sub(m.pos).normalize(); const f = _v2.set(0, 0, -1).applyQuaternion(m.quat);
    return los.dot(f) > Math.cos(m.w.gimbal * DEG);
  }
  updateMissiles(dt) {
    const g = this.game;
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      const n = Math.max(1, Math.ceil(dt / 0.008)), sdt = dt / n;
      for (let s = 0; s < n && !m.done; s++) this.stepMissile(m, sdt, (n - 1 - s) * sdt);
      if (m.done) { this.missiles.splice(i, 1); continue; }
      m.mesh.position.copy(m.pos); m.mesh.quaternion.copy(m.quat);
      // fx
      const tail = _v2.set(0, 0, 1).applyQuaternion(m.quat).multiplyScalar(MISSILE_MODELS[m.w.model].L * 0.5 + 0.2).add(m.pos);
      if (m.burning) {
        if (!m.trail) m.trail = g.fx.trails.make({ max: 260, minDist: 14, life: m.w.type === 'ir' ? 7 : 11, w0: 1.0, grow: 2.2, alpha: 0.75, col: [0.93, 0.93, 0.92] });
        m.trail.push(tail, g.time);
        const cd = g.camera.position.distanceToSquared(m.pos);
        if (cd < 6.4e7) g.fx.fire.emit({ p: tail.clone(), v: m.vel.clone().multiplyScalar(0.96), s0: 2.6, s1: 0.6, life: 0.06, c0: [1, 0.85, 0.55], a: 1.4 });
        else if (cd < 1e9) g.fx.fire.emit({ p: tail.clone(), v: m.vel.clone(), s0: 6 + Math.sqrt(cd) * 0.0025, s1: 2, life: 0.05, c0: [1, 0.8, 0.5], a: 1.1 });
      } else if (m.trail) { m.trail.stop(); m.trail = null; }
    }
  }
  guidanceTarget(m, dt) {
    // returns {p, v} that the missile is steering to, or null (ballistic)
    const w = m.w, o = m.owner, t = m.target;
    if (m.decoyed) { const d = m.decoyed; if (d.dead) { m.lost = true; return null; } return { p: d.pos, v: d.vel }; }
    if (m.lost) return null;
    if (w.type === 'ir') {
      if (!t) return null;
      if (!t.alive && t.crashed) { m.lost = true; return null; }
      if (!this.seekerCanSee(m, t.pos)) { m.lost = true; return null; }
      return { p: t.pos, v: t.vel };
    }
    if (!t || t.removed || (t.crashed)) {
      if (w.type === 'arh' && m.maddog) return null;
      m.lost = !m.lastKnown; return m.lastKnown ? { p: m.lastKnown, v: m.lastKnownV } : null;
    }
    const dist = m.pos.distanceTo(t.pos);
    if (w.type === 'arh' && !m.active && dist < w.active) { m.active = true; if (t.isPlayer || t.warnMissile) t.warn.activeMissiles = 2; }
    const ownerTrack = o.alive && o.radar.lock === t && o.radar.lockQ > 0.3;
    if (m.active) {
      if (!this.seekerCanSee(m, t.pos)) { m.lost = true; return null; }
      m.lastKnown = t.pos.clone(); m.lastKnownV = t.vel.clone();
      return { p: t.pos, v: t.vel };
    }
    if (ownerTrack) { m.lastKnown = t.pos.clone(); m.lastKnownV = t.vel.clone(); m.supported = true; return { p: t.pos, v: t.vel }; }
    m.supported = false;
    if (w.type === 'sarh') { m.unsupT = (m.unsupT || 0) + dt; if (m.unsupT > 1.5) { m.lost = true; return null; } return m.lastKnown ? { p: m.lastKnown, v: m.lastKnownV } : null; }
    // ARH: inertial to predicted position
    if (m.lastKnown) { m.lastKnown.addScaledVector(m.lastKnownV, dt); return { p: m.lastKnown, v: m.lastKnownV }; }
    return null;
  }
  agGuidance(m, dt) {
    const w = m.w, t = m.target, g = this.game;
    if (w.ag === 'bomb' || w.ag === 'rkt' || (!t && !m.aim)) return null;
    if (w.ag === 'gps') return m.aim ? { p: m.aim, v: _v4.set(0, 0, 0) } : null;
    if (w.ag === 'lgb') {
      m.lzT = (m.lzT || 0) - dt;
      if (m.lzT <= 0) { m.lzT = 0.25; const o = m.owner; m.laser = !!(t && o.alive && t.alive !== false && o.pos.distanceTo(t.pos) < 20000 && !Sensors.terrainMasked(g.world.terrain, o.pos, _v1.copy(t.pos).setY(t.pos.y + 3))); }
      if (m.laser) { m.aim = t.pos.clone(); return { p: t.pos, v: t.vel || _v4.set(0, 0, 0) }; }
      return null;
    }
    if (m.lost) return null;
    if (t && t.alive) {
      if (w.ag === 'agm' && !this.seekerCanSee(m, t.pos)) { m.lost = true; return null; }
      m.aim = t.pos.clone(); return { p: t.pos, v: t.vel || _v4.set(0, 0, 0) };
    }
    return m.aim ? { p: m.aim, v: _v4.set(0, 0, 0) } : null;
  }
  stepMissile(m, dt, lag = 0) {
    const g = this.game, w = m.w;
    m.t += dt;
    const rho = airDensity(m.pos.y), rr = rho / 1.225;
    const V = Math.max(m.vel.length(), 1);
    const fwd = _v3.set(0, 0, -1).applyQuaternion(m.quat);
    let thrust = 0;
    if (m.t > m.ignite && m.t < m.ignite + w.burn) { thrust = w.accel; m.burning = true; } else m.burning = false;
    // maddog ARH: search for target when active range reached
    if (m.maddog && !m.target && m.t > 1.5) {
      let best = null, bd = w.active || 8000;
      for (const a of g.aircraft) { if (!a.alive || a.team === m.team) continue; const d = a.pos.distanceTo(m.pos); if (d < bd && this.seekerCanSee(m, a.pos)) { best = a; bd = d; } }
      if (best) { m.target = best; m.active = true; m.lastKnown = best.pos.clone(); }
    }
    const ag = w.type === 'ag';
    const gt = m.t > m.ignite + 0.15 ? (ag ? this.agGuidance(m, dt) : this.guidanceTarget(m, dt)) : null;
    const acc = new V3();
    if (gt) {
      const R = _v1.copy(gt.p).sub(m.pos), r = R.length();
      const Vr = _v2.copy(gt.v).sub(m.vel);
      const Rh = R.clone().divideScalar(r);
      const Om = new V3().crossVectors(R, Vr).divideScalar(r * r);
      const Vc = Math.max(-Rh.dot(Vr), 150);
      acc.crossVectors(Om, Rh).multiplyScalar(4 * Vc);
      // add slight pure-pursuit bias when far off-axis
      const off = 1 - fwd.dot(Rh); acc.addScaledVector(_v4.copy(Rh).sub(fwd), off * V * 2.5);
      // loft for long shots
      if (w.type !== 'ir' && (!ag || w.ag === 'arm') && r > 14000 && m.t < 10 && !m.active) acc.y += Math.min(r / 40000, 1) * 30 * smooth(1, 3, m.t);
      acc.y += G0 * (ag && !w.burn ? 0.75 : 0.9);
      // remove component along velocity
      const vh = _v4.copy(m.vel).divideScalar(V); acc.addScaledVector(vh, -acc.dot(vh));
    }
    const gmax = w.maxG * G0 * clamp(rr * V * V / (650 * 650), 0.08, 1) * (m.t < m.ignite + 0.4 ? 0.3 : 1);
    if (acc.length() > gmax) acc.setLength(gmax);
    const dragA = 0.000062 * rr * V * V + acc.length() * (ag && !w.burn ? 0.3 : 0.055) * (1 - rr * 0.3);
    const vh = _v4.copy(m.vel).divideScalar(V);
    m.vel.addScaledVector(vh, (thrust - dragA) * dt).addScaledVector(acc, dt);
    m.vel.y -= G0 * dt;
    if (w.speed && m.vel.length() > w.speed * 1.25) m.vel.setLength(w.speed * 1.25);
    const prev = _v1.copy(m.pos);
    m.pos.addScaledVector(m.vel, dt);
    // orient along velocity
    if (m.t > m.ignite * 0.6) { const tq = _q1.setFromUnitVectors(_v2.set(0, 0, -1), _v4.copy(m.vel).normalize()); m.quat.slerp(tq, Math.min(1, dt * 25)); }
    // proximity fuse
    const arm = m.t > 0.8;
    if (arm && !ag) {
      for (const a of g.aircraft) {
        if (!a.alive || a === m.owner || (a.team === m.team && a !== m.target)) continue;
        const rv = _v2.copy(m.vel).sub(a.vel).multiplyScalar(dt), o = _v3.copy(prev).sub(a.pos).addScaledVector(a.vel, lag + dt);
        const L2 = rv.lengthSq(); const s = clamp(L2 > 0 ? -o.dot(rv) / L2 : 0, 0, 1);
        const d = o.addScaledVector(rv, s).length();
        if (d < w.blast * (a === m.target ? 1 : 0.6) && (a === m.target || m.decoyed == null)) { m.pos.lerpVectors(prev, m.pos, s); this.detonate(m, a); return; }
      }
    }
    // ground / end of life
    const gh = g.world.terrain.height(m.pos.x, m.pos.z);
    if (g.ground.length && m.pos.y < gh + 40 && m.t > 0.3) {
      for (const u of g.ground) { if (!u.alive || u.team === m.team) continue; const R = u.r + (u === m.target ? 2.5 : 0.8); if (_v2.copy(m.pos).sub(u.pos).lengthSq() < R * R) { this.detonate(m, u, true); return; } }
    }
    if (m.pos.y < gh + 1) { m.pos.y = gh + 1; this.detonate(m, null, true); return; }
    if (m.t > w.life || (!ag && m.t > m.ignite + w.burn + 2 && V < 220)) { this.detonate(m, null); return; }
    if (m.decoyed && m.pos.distanceTo(m.decoyed.pos) < 15) { this.detonate(m, null); return; }
  }
  detonate(m, hit, ground) {
    const g = this.game, w = m.w;
    for (const a of g.aircraft) {
      if (!a.alive || a === m.owner) continue;
      const d = a.pos.distanceTo(m.pos); const R = w.blast * 1.6;
      if (d < R) {
        const f = clamp(1 - (d / R), 0, 1); const dmg = w.dmg * (0.45 + 0.9 * f) * (a === hit ? 1 : 0.75) * rand(0.85, 1.15);
        a.damage(dmg, m.pos, m.owner, 'blast', w.name);
        if (a.team !== m.team) m.owner.stats.mhits += a === hit ? 1 : 0;
        if (m.owner.isPlayer && a.team !== m.team) g.hud.hitMarker(true);
      }
    }
    for (const u of g.ground) {
      if (!u.alive) continue;
      const d = Math.max(0, u.pos.distanceTo(m.pos) - u.r * 0.6), R = w.blast * 1.6;
      if (d < R || u === hit) { const f = u === hit ? 1 : clamp(1 - d / R, 0, 1); u.damage(w.dmg * (0.25 + 0.75 * f * f) * rand(0.85, 1.15), m.pos, m.owner, 'blast', w.name); if (m.owner.isPlayer && u.team !== m.team) g.hud.hitMarker(f > 0.5); }
    }
    const cd = g.camera.position.distanceTo(m.pos);
    if (ground && w.type === 'ag') { const big = clamp(w.dmg / 220, 0.5, 2.2); g.fx.explosion(m.pos, big); g.fx.groundImpact(m.pos, true); if (big > 1) { g.fx.explosion(m.pos.clone().add(_v1.set(0, 6, 0)), big * 0.7); AUDIO.explosion(cd * 0.6); } }
    else if (ground) { g.fx.explosion(m.pos, 0.5); g.fx.groundImpact(m.pos, true); } else g.fx.explosion(m.pos, hit ? 0.75 : 0.45, m.vel.clone().multiplyScalar(0.5));
    AUDIO.explosion(cd);
    this.removeMissile(m);
  }
  removeMissile(m, silent) {
    m.done = true; this.game.scene.remove(m.mesh);
    if (m.trail) { m.trail.stop(); m.trail = null; }
  }
  // ---- countermeasures ----
  flare(o) {
    const g = this.game;
    for (const s of [1, -1]) {
      const v = o.vel.clone().multiplyScalar(0.8).add(_v1.set(s * 18, -14, 6).applyQuaternion(o.quat));
      const d = { type: 'flare', pos: o.toWorld(new V3(s * 0.8, -0.6, o.def.len * 0.3)), vel: v, t: 0, life: 4.5, owner: o, dead: false };
      d.trail = g.fx.trails.make({ max: 50, minDist: 8, life: 2.5, w0: 0.6, grow: 2.4, alpha: 0.6, col: [0.95, 0.95, 0.95] });
      this.decoys.push(d); this.tryDecoy(d);
    }
  }
  chaff(o) {
    const g = this.game;
    const d = { type: 'chaff', pos: o.toWorld(new V3(0, -0.8, o.def.len * 0.25)), vel: o.vel.clone().multiplyScalar(0.25), t: 0, life: 6, owner: o, dead: false };
    for (let i = 0; i < 10; i++) g.fx.smoke.emit({ p: d.pos.clone().add(_v1.set(rand(-3, 3), rand(-3, 3), rand(-3, 3))), v: d.vel.clone().add(_v1.set(rand(-6, 6), rand(-6, 6), rand(-6, 6))), s0: 1.5, s1: 14, life: rand(2, 4), c0: [0.75, 0.76, 0.78], a: 0.32, drag: 1.6 });
    this.decoys.push(d); this.tryDecoy(d);
  }
  tryDecoy(d) {
    for (const m of this.missiles) {
      if (m.target !== d.owner || m.decoyed || m.lost) continue;
      const w = m.w; const t = d.owner;
      if (d.type === 'flare' && w.type === 'ir') {
        const aspect = _v1.copy(m.pos).sub(t.pos).normalize().dot(t.fwd); // -1 = missile behind
        const hot = t.ab > 0.5 ? 0.6 : 1.0;
        const p = (1 - w.flare) * hot * (aspect < -0.5 ? 0.9 : 1.15) * 0.75;
        if (Math.random() < p) m.decoyed = d;
      } else if (d.type === 'chaff' && w.type !== 'ir') {
        const los = _v1.copy(t.pos).sub(m.pos).normalize();
        const radial = Math.abs(t.vel.dot(los)) / Math.max(t.speed, 1);
        const notch = 1 - smooth(0.15, 0.55, radial);
        const p = ((1 - w.eccm) * 0.22 + notch * 0.55 * (1 - w.eccm * 0.5)) * (m.active || w.type === 'sarh' ? 1 : 0.4);
        if (Math.random() < p) m.decoyed = d;
      }
    }
  }
  updateDecoys(dt) {
    const g = this.game;
    for (let i = this.decoys.length - 1; i >= 0; i--) {
      const d = this.decoys[i]; d.t += dt;
      if (d.t > d.life) { d.dead = true; if (d.trail) d.trail.stop(); this.decoys.splice(i, 1); continue; }
      d.vel.multiplyScalar(1 - (d.type === 'flare' ? 0.9 : 2.5) * dt); d.vel.y -= (d.type === 'flare' ? G0 : 1.5) * dt;
      d.pos.addScaledVector(d.vel, dt);
      if (d.type === 'flare') {
        d.trail.push(d.pos, g.time, 1 - d.t / d.life);
        if (g.camera.position.distanceToSquared(d.pos) < 2.5e7) g.fx.fire.emit({ p: d.pos.clone(), v: d.vel.clone(), s0: 5 * (1 - d.t / d.life * 0.6), s1: 1, life: 0.08, c0: [1, 0.95, 0.8], a: 1.5 });
        else g.fx.fire.emit({ p: d.pos.clone(), v: d.vel.clone(), s0: 14, s1: 4, life: 0.06, c0: [1, 0.9, 0.7], a: 1 });
      }
    }
  }
  update(dt) { this.updateBullets(dt); this.updateMissiles(dt); this.updateDecoys(dt); }
}
