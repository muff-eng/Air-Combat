// ---------- Ground units: vehicles, AAA, SAM sites, fixed targets ----------
const GU_DEFS = {
  truck:     { id: 'truck', name: 'Supply Truck', hp: 35, r: 4.4, h: 1.5, value: 50, gunMul: 1, sym: '▫' },
  apc:       { id: 'apc', name: 'BTR APC', hp: 75, r: 4.4, h: 1.3, value: 75, gunMul: 0.45, sym: '▫' },
  tank:      { id: 'tank', name: 'MBT', hp: 130, r: 4.6, h: 1.4, value: 100, gunMul: 0.12, sym: '▫' },
  aaa:       { id: 'aaa', name: 'ZSU-23-4 AAA', hp: 65, r: 4.2, h: 1.6, value: 125, gunMul: 0.55, rwr: 'A', gun: 'AAA-23', range: 2600, sym: 'A' },
  sam_ir:    { id: 'sam_ir', name: 'SA-13 SAM', hp: 65, r: 4.2, h: 1.6, value: 125, gunMul: 0.55, sam: 'SAM-IR', ammo: 4, sym: '13' },
  sam_radar: { id: 'sam_radar', name: 'SA-6 Radar', hp: 85, r: 5.2, h: 2.2, value: 200, gunMul: 0.5, rwr: '6', radarRange: 34000, sym: '6' },
  sam_ln:    { id: 'sam_ln', name: 'SA-6 Launcher', hp: 70, r: 4.6, h: 1.8, value: 150, gunMul: 0.5, sam: 'SAM-SR', ammo: 3, sym: 'L' },
  bunker:    { id: 'bunker', name: 'Command Bunker', hp: 360, r: 11, h: 3, value: 300, gunMul: 0.03, sym: '■' },
  depot:     { id: 'depot', name: 'Fuel Depot', hp: 170, r: 12, h: 4, value: 250, gunMul: 0.3, sym: '■' },
  radar_ew:  { id: 'radar_ew', name: 'EW Radar', hp: 110, r: 7, h: 6, value: 200, gunMul: 0.4, rwr: 'EW', radarRange: 60000, ew: true, sym: 'EW' },
};

const GU = {
  mats(desert) {
    const k = desert ? 'd' : 'g'; GU._m = GU._m || {};
    if (GU._m[k]) return GU._m[k];
    const M = (c, r = 0.8, m = 0.1) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
    return (GU._m[k] = {
      body: M(desert ? 0xa08f66 : 0x55603e), body2: M(desert ? 0x8c7c58 : 0x46512f), dark: M(0x222420, 0.9), canvas: M(desert ? 0xb4a37a : 0x5f6a48, 0.95),
      track: M(0x2a2a26, 0.95), metal: M(0x6d716c, 0.5, 0.5), concrete: M(desert ? 0xa39a86 : 0x8a8a82, 0.95), earth: M(desert ? 0xb09a6c : 0x5d6644, 1),
      tank: M(0xc9c7bd, 0.5, 0.3), dish: M(0xb8bdb4, 0.6, 0.3), glass: M(0x3a4650, 0.2, 0.6), burnt: M(0x1b1a18, 1, 0),
    });
  },
  box(g, M, w, h, d, x, y, z, rx = 0) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M); m.position.set(x, y, z); m.rotation.x = rx; m.castShadow = m.receiveShadow = true; g.add(m); return m; },
  cyl(g, M, r0, r1, h, x, y, z, rx = 0, rz = 0, seg = 12) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, seg), M); m.position.set(x, y, z); m.rotation.x = rx; m.rotation.z = rz; m.castShadow = true; g.add(m); return m; },
  hull(g, M, L, W, H) {
    GU.box(g, M.track, W, 0.9, L, 0, 0.45, 0);
    GU.box(g, M.body, W * 0.92, H, L * 0.92, 0, 0.9 + H / 2, 0);
    GU.box(g, M.body2, W * 0.9, H * 0.6, 1.0, 0, 0.9 + H * 0.45, -L * 0.48, -0.5);
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) GU.cyl(g, M.dark, 0.38, 0.38, 0.3, s * W * 0.42, 0.42, -L * 0.38 + i * L * 0.19, 0, Math.PI / 2, 10);
  },
  build(type, desert) {
    const M = GU.mats(desert), g = new THREE.Group(), parts = {};
    switch (type) {
      case 'truck': {
        GU.box(g, M.body, 2.3, 2.0, 2.0, 0, 1.7, -2.4); GU.box(g, M.glass, 2.1, 0.7, 0.05, 0, 2.15, -3.42);
        GU.box(g, M.body2, 2.4, 0.4, 5, 0, 1.0, 0.9); GU.box(g, M.canvas, 2.4, 2.0, 4.6, 0, 2.2, 1.1);
        for (const z of [-2.4, 0.4, 2.4]) for (const s of [-1, 1]) GU.cyl(g, M.dark, 0.5, 0.5, 0.35, s * 1.05, 0.5, z, 0, Math.PI / 2, 12);
        break;
      }
      case 'apc': {
        GU.box(g, M.body, 2.8, 1.7, 7, 0, 1.45, 0); GU.box(g, M.body2, 2.6, 0.8, 1.6, 0, 1.0, -3.6, -0.6);
        GU.cyl(g, M.body2, 0.55, 0.6, 0.5, 0, 2.55, -1); GU.cyl(g, M.dark, 0.07, 0.07, 1.8, 0, 2.6, -2, Math.PI / 2);
        for (const z of [-2.6, -0.9, 0.9, 2.6]) for (const s of [-1, 1]) GU.cyl(g, M.dark, 0.55, 0.55, 0.4, s * 1.4, 0.55, z, 0, Math.PI / 2, 12);
        break;
      }
      case 'tank': {
        GU.hull(g, M, 6.8, 3.4, 1.0);
        const t = new THREE.Group(); t.position.set(0, 2.3, 0.3); g.add(t); parts.turret = t;
        GU.box(t, M.body, 2.5, 0.85, 3.0, 0, 0, 0); GU.cyl(t, M.body2, 0.12, 0.14, 4.6, 0, 0.05, -3.6, Math.PI / 2);
        break;
      }
      case 'aaa': case 'sam_ir': {
        GU.hull(g, M, 6.4, 3.0, 1.0);
        const t = new THREE.Group(); t.position.set(0, 2.35, 0.4); g.add(t); parts.turret = t;
        if (type === 'aaa') {
          GU.box(t, M.body, 2.6, 0.9, 2.8, 0, 0, 0);
          const gun = new THREE.Group(); gun.position.set(0, 0.35, -1.0); t.add(gun); parts.gun = gun;
          for (const x of [-0.45, 0.45]) for (const y of [-0.12, 0.2]) GU.cyl(gun, M.dark, 0.05, 0.05, 2.6, x, y, -1.3, Math.PI / 2, 6);
          const dish = GU.cyl(t, M.dish, 0.7, 0.7, 0.12, 0, 0.9, 1.0, Math.PI / 2.4, 0, 16); parts.dish = dish;
        } else {
          GU.box(t, M.body2, 1.2, 0.6, 1.4, 0, 0, 0);
          const rack = new THREE.Group(); rack.position.set(0, 0.6, 0); t.add(rack); parts.gun = rack;
          for (const x of [-0.8, 0.8]) for (const y of [0, 0.32]) GU.box(rack, M.body, 0.3, 0.3, 2.2, x, y, 0);
        }
        break;
      }
      case 'sam_radar': {
        GU.hull(g, M, 6.8, 3.1, 1.1);
        const t = new THREE.Group(); t.position.set(0, 2.5, 0.6); g.add(t); parts.turret = t;
        GU.cyl(t, M.metal, 0.35, 0.45, 1.2, 0, 0.5, 0);
        const d = GU.cyl(t, M.dish, 1.6, 1.6, 0.2, 0, 1.6, -0.2, Math.PI / 2.3, 0, 20); parts.dish = d;
        GU.cyl(t, M.dish, 0.9, 0.9, 0.15, 0, 2.9, 0.4, Math.PI / 2.1, 0, 16);
        break;
      }
      case 'sam_ln': {
        GU.hull(g, M, 6.8, 3.1, 1.0);
        const t = new THREE.Group(); t.position.set(0, 2.3, 0.4); g.add(t); parts.turret = t;
        GU.cyl(t, M.metal, 0.9, 1.0, 0.4, 0, 0.1, 0);
        const rail = new THREE.Group(); rail.position.set(0, 0.8, 0); rail.rotation.x = 0.45; t.add(rail); parts.gun = rail; parts.msl = [];
        for (const x of [-0.75, 0, 0.75]) { const m = MK.missileMesh('sam'); m.position.set(x, 0.25, -0.6); rail.add(m); parts.msl.push(m); GU.box(rail, M.metal, 0.12, 0.12, 4.6, x, 0, -0.6); }
        break;
      }
      case 'bunker': {
        const b = GU.box(g, M.concrete, 16, 4.2, 12, 0, 1.6, 0);
        for (const s of [-1, 1]) { GU.box(g, M.earth, 4, 3.2, 13, s * 9.2, 1.0, 0, 0).rotation.z = s * 0.6; GU.box(g, M.earth, 17, 3.2, 4, 0, 1.0, s * 7.2).rotation.x = -s * 0.6; }
        GU.box(g, M.dark, 4, 2.4, 0.3, 0, 1.3, -6.05); GU.cyl(g, M.metal, 0.12, 0.12, 5, 5, 5.5, 3); GU.box(g, M.metal, 1.6, 0.1, 0.1, 5, 7.8, 3);
        void b; break;
      }
      case 'depot': {
        for (const [x, z] of [[-6, -5], [6, -5], [-6, 5], [6, 5]]) { GU.cyl(g, M.tank, 3.8, 3.8, 5.5, x, 2.75, z, 0, 0, 18); GU.cyl(g, M.metal, 3.9, 3.9, 0.3, x, 5.6, z, 0, 0, 18); }
        GU.cyl(g, M.metal, 0.25, 0.25, 12, 0, 0.6, 0, 0, Math.PI / 2); GU.cyl(g, M.metal, 0.25, 0.25, 10, 0, 0.6, 0, Math.PI / 2);
        GU.box(g, M.earth, 22, 1.2, 0.8, 0, 0.6, -10); GU.box(g, M.earth, 22, 1.2, 0.8, 0, 0.6, 10); GU.box(g, M.earth, 0.8, 1.2, 20, -11, 0.6, 0); GU.box(g, M.earth, 0.8, 1.2, 20, 11, 0.6, 0);
        break;
      }
      case 'radar_ew': {
        GU.box(g, M.concrete, 6, 3, 6, 0, 1.5, 0); GU.cyl(g, M.metal, 0.4, 0.5, 4, 0, 5, 0);
        const t = new THREE.Group(); t.position.set(0, 7.2, 0); g.add(t); parts.turret = t;
        GU.box(t, M.dish, 9, 2.6, 0.25, 0, 0, -0.4, 0.2); GU.box(t, M.metal, 0.4, 0.4, 1.4, 0, -0.6, 0.3);
        break;
      }
    }
    return { g, parts };
  },
};

class GroundUnit {
  constructor(game, type, team, pos, heading = 0, opts = {}) {
    this.game = game; this.def = GU_DEFS[type]; this.type = type; this.team = team; this.id = ++ENT_ID;
    this.isGround = true; this.callsign = opts.callsign || this.def.name; this.alive = true; this.hp = this.maxHp = this.def.hp * (opts.hpMul || 1);
    this.r = this.def.r; this.stats = { kills: 0, deaths: 0, shots: 0, hits: 0, missiles: 0, mhits: 0, dmg: 0, score: 0, assists: 0 };
    this.vel = new V3(); this.quat = new QT(); this.heading = heading; this.path = opts.path || null; this.pi = 0; this.speed = opts.speed || 0;
    this.ammo = this.def.ammo || 0; this.cool = rand(2, 5); this.t = Math.random() * 10; this.isObjective = !!opts.objective; this.objName = opts.objName;
    const T = game.world.terrain; this.ground = new V3(pos.x, T.height(pos.x, pos.z), pos.z); this.pos = this.ground.clone(); this.pos.y += this.def.h;
    const b = GU.build(type, game.world.def.type === 'desert'); this.mesh = b.g; this.parts = b.parts;
    this.mesh.position.copy(this.ground); this.mesh.rotation.y = -heading; game.scene.add(this.mesh);
    if (this.def.rwr || this.def.sam === 'SAM-SR') this.radar = opts.radar || { lock: null, lockQ: 0, lost: 0, contacts: new Map() };
    this.site = opts.site || null; this.emconT = 0; this.burnT = 0; this.seen = false;
  }
  get emitting() { return this.alive && !!this.def.rwr && this.emconT <= 0; }
  get fwd() { return _v3.set(Math.sin(this.heading), 0, -Math.cos(this.heading)); }
  damage(amount, pos, attacker, kind, wname) {
    if (!this.alive) return;
    if (kind === 'gun') amount *= this.def.gunMul;
    this.hp -= amount; if (attacker && attacker !== this) { this.lastAttacker = attacker; attacker.stats.dmg += amount; }
    if (this.hp <= 0) this.destroy(attacker, wname || kind);
  }
  destroy(attacker, weapon) {
    if (!this.alive) return;
    this.alive = false; this.vel.set(0, 0, 0); this.burnT = this.type === 'depot' ? 240 : 90;
    if (this.radar && this.def.rwr) { this.radar.lock = null; this.radar.lockQ = 0; }
    const M = GU.mats(this.game.world.def.type === 'desert');
    this.mesh.traverse((o) => { if (o.isMesh) o.material = M.burnt; });
    if (this.parts.turret) { this.parts.turret.rotation.z = rand(-0.4, 0.4); this.parts.turret.position.y -= 0.3; }
    if (this.parts.dish) this.parts.dish.rotation.x += 0.8;
    this.mesh.scale.y = 0.85;
    const fx = this.game.fx, cd = this.game.camera.position.distanceTo(this.pos), big = this.r > 8 ? 2.4 : 1.1;
    fx.explosion(this.pos, big); fx.groundImpact(this.pos.clone(), true); AUDIO.explosion(cd);
    if (this.type === 'depot' || this.type === 'sam_ln' || this.type === 'aaa') for (let k = 0; k < (this.type === 'depot' ? 6 : 2); k++) setTimeout(() => { if (this.game.fx && this.game.scene) { const q = this.pos.clone().add(new V3(rand(-8, 8), rand(0, 6), rand(-8, 8))); this.game.fx.explosion(q, this.type === 'depot' ? 2.2 : 0.7); } }, 300 + k * rand(250, 600));
    this.game.onGroundKill(this, attacker, weapon);
  }
  remove() { this.game.scene && this.game.scene.remove(this.mesh); }
  // aim a turret part toward a world point
  aimAt(p, dt) {
    const tr = this.parts.turret; if (!tr) return;
    const yaw = Math.atan2(p.x - this.pos.x, -(p.z - this.pos.z)) - this.heading;
    tr.rotation.y = -wrapPi(yaw); const k = Math.min(1, dt * 4);
    if (this.parts.gun) { const el = Math.atan2(p.y - this.pos.y, Math.hypot(p.x - this.pos.x, p.z - this.pos.z)); this.parts.gun.rotation.x = lerp(this.parts.gun.rotation.x, clamp(el, 0.05, 1.3), k); }
  }
  targetsIn(range) {
    const g = this.game, out = [];
    for (const a of g.aircraft) {
      if (!a.alive || a.team === this.team || a.def.id === 'transport') continue;
      const d = a.pos.distanceTo(this.pos); if (d > range || a.agl < 25) continue;
      if (Sensors.terrainMasked(g.world.terrain, _v1.copy(this.pos).setY(this.pos.y + 6), a.pos)) continue;
      out.push({ a, d });
    }
    return out.sort((x, y) => x.d - y.d);
  }
  update(dt) {
    const g = this.game; this.t += dt;
    if (!this.alive) {
      if (this.burnT > 0) { this.burnT -= dt; this.smT = (this.smT || 0) - dt;
        if (this.smT <= 0 && g.camera.position.distanceToSquared(this.pos) < 6.4e8) { this.smT = this.r > 8 ? 0.18 : 0.35; const f = Math.min(1, this.burnT / 40);
          g.fx.smoke.emit({ p: this.pos.clone().add(_v1.set(rand(-2, 2), 1, rand(-2, 2))), v: new V3(rand(-1, 1) + 3, rand(6, 10), rand(-1, 1)), s0: this.r * 0.8, s1: this.r * 6, life: rand(8, 14), c0: [0.12, 0.11, 0.1], c1: [0.35, 0.34, 0.33], drag: 0.4, g: -0.8, a: 0.55 * f });
          if (this.burnT > 20) g.fx.fire.emit({ p: this.pos.clone().add(_v1.set(rand(-2, 2), 0.5, rand(-2, 2))), v: new V3(0, rand(3, 6), 0), s0: this.r * 0.7, s1: this.r * 0.2, life: rand(0.4, 0.8), c0: [1, 0.6, 0.2], c1: [0.8, 0.2, 0.05], a: 1 }); } }
      return;
    }
    // movement along path
    if (this.path && this.speed > 0 && this.pi < this.path.length) {
      const wp = this.path[this.pi], dx = wp.x - this.ground.x, dz = wp.z - this.ground.z, dd = Math.hypot(dx, dz);
      if (dd < 15) this.pi++;
      else {
        const want = Math.atan2(dx, -dz); this.heading += clamp(wrapPi(want - this.heading), -dt * 0.5, dt * 0.5);
        const T = g.world.terrain, sp = this.stopT > 0 ? 0 : this.speed; if (this.stopT > 0) this.stopT -= dt;
        this.vel.set(Math.sin(this.heading) * sp, 0, -Math.cos(this.heading) * sp);
        this.ground.addScaledVector(this.vel, dt); const y = T.height(this.ground.x, this.ground.z); this.vel.y = (y - this.ground.y) / Math.max(dt, 1e-3); this.ground.y = y;
        this.pos.copy(this.ground); this.pos.y += this.def.h; this.mesh.position.copy(this.ground); this.mesh.rotation.y = -this.heading;
        const ahead = T.height(this.ground.x + Math.sin(this.heading) * 3, this.ground.z - Math.cos(this.heading) * 3); this.mesh.rotation.x = clamp(Math.atan2(ahead - y, 3), -0.3, 0.3);
      }
    } else this.vel.set(0, 0, 0);
    if (this.emconT > 0) this.emconT -= dt;
    if (this.parts.dish && this.emitting) this.parts.dish.rotation.z += dt * (this.radar && this.radar.lock ? 0 : 1.5);
    if (this.type === 'radar_ew' && this.parts.turret) this.parts.turret.rotation.y += dt * 1.2;
    if (!g.weaponsFree) return;
    this.cool -= dt; this.scanT = (this.scanT || rand(0, 0.5)) - dt;
    if (this.def.radarRange) this.radarUpdate(dt);
    if (this.type === 'aaa') this.aaaUpdate(dt);
    if (this.type === 'sam_ir') this.irSamUpdate(dt);
  }
  // ARM threat reaction: radars may go silent when a missile is inbound
  armCheck() {
    for (const m of this.game.weapons.missiles) if (m.w.ag === 'arm' && m.target === this && !m.react && m.pos.distanceTo(this.pos) < 16000) { m.react = true; if (Math.random() < 0.45) { this.emconT = rand(14, 24); if (m.owner.isPlayer) this.game.hud.message(this.def.name.toUpperCase() + ' WENT SILENT', '#ffd070', 2); } }
  }
  radarUpdate(dt) {
    const R = this.radar, g = this.game;
    if (this.scanT <= 0) {
      this.scanT = 0.4; this.armCheck();
      if (this.emconT > 0) { R.lock = null; R.lockQ = 0; return; }
      const list = this.targetsIn(this.def.radarRange).filter(({ a, d }) => {
        const los = _v1.copy(a.pos).sub(this.pos).divideScalar(d), radial = Math.abs(a.vel.dot(los)) / Math.max(a.speed, 1);
        return !(a.agl < 2500 && radial < 0.16 && a.speed > 60); // doppler notch / ground clutter
      });
      for (const { a } of list) a.rwrPing(this, false);
      if (this.def.ew) return;
      const cur = R.lock && list.find((x) => x.a === R.lock);
      if (!cur) { R.lost += 0.4; if (R.lost > 2.5 || !R.lock || !R.lock.alive) { R.lock = list.length && list[0].d < this.def.radarRange * 0.85 ? list[0].a : null; R.lockQ = 0; R.lost = 0; } }
      else R.lost = 0;
    }
    if (this.def.ew) return;
    const L = R.lock;
    if (L && L.alive && R.lost === 0) {
      R.lockQ = Math.min(1, R.lockQ + dt * 0.45); L.rwrPing(this, true); this.aimAt(L.pos, dt);
      const site = this.site; if (!site || R.lockQ < 0.6) return;
      const d = L.pos.distanceTo(this.pos), w = WEAPONS['SAM-SR'];
      const inAir = g.weapons.missiles.filter((m) => m.owner.site === site && !m.done && !m.lost).length;
      if (d < w.range * (0.75 + 0.25 * smooth(0, 6000, L.pos.y)) && d > w.minR && inAir < 2 && g.time - (site.lastShot || -99) > 7) {
        const ln = site.launchers.find((u) => u.alive && u.ammo > 0); if (ln) { site.lastShot = g.time; ln.launchAt(L); }
      }
    } else if (L && !L.alive) { R.lock = null; R.lockQ = 0; }
  }
  launchAt(t) {
    const g = this.game, w = WEAPONS[this.def.sam], dir = _v1.copy(t.pos).sub(this.pos).normalize();
    dir.y = Math.max(dir.y, 0) + (w.type === 'ir' ? 0.15 : 0.45); dir.normalize();
    this.quat.setFromUnitVectors(_v2.set(0, 0, -1), dir);
    this.aimAt(t.pos, 1);
    const p = this.pos.clone().add(new V3(0, 2.2, 0)).addScaledVector(dir, 3);
    const m = g.weapons.missile(this, w, p, t, false); m.vel.copy(dir).multiplyScalar(w.type === 'ir' ? 120 : 80); m.ignite = 0;
    if (w.type === 'sarh') m.supported = true;
    this.ammo--; this.stats.missiles++;
    if (this.parts.msl) { const k = this.parts.msl.find((q) => q.visible); if (k) k.visible = false; }
    g.fx.smoke.emit({ p: p.clone(), v: new V3(0, 4, 0), s0: 6, s1: 26, life: 5, c0: [0.8, 0.79, 0.76], a: 0.6, drag: 1 });
    for (let i = 0; i < 6; i++) g.fx.smoke.emit({ p: this.pos.clone().add(_v1.set(rand(-4, 4), 0, rand(-4, 4))), v: new V3(rand(-6, 6), rand(1, 3), rand(-6, 6)), s0: 4, s1: 18, life: rand(3, 6), c0: [0.7, 0.66, 0.6], a: 0.45, drag: 1.2 });
  }
  irSamUpdate(dt) {
    if (this.scanT > 0) return; this.scanT = 0.5;
    const tg = this.targetsIn(WEAPONS['SAM-IR'].range)[0];
    if (!tg) { this.trk = null; return; }
    this.aimAt(tg.a.pos, 1);
    if (this.trk !== tg.a) { this.trk = tg.a; this.trkT = 0; return; }
    this.trkT += 0.5;
    if (this.trkT > 1.5 && this.cool <= 0 && this.ammo > 0 && tg.d > 400) { this.launchAt(tg.a); this.cool = rand(9, 13); }
  }
  aaaUpdate(dt) {
    const g = this.game, w = WEAPONS[this.def.gun];
    if (this.scanT <= 0) { this.scanT = 0.5; const tg = this.targetsIn(this.def.range + 600)[0]; this.trk = tg ? tg.a : null; if (this.trk) this.trk.rwrPing(this, tg.d < this.def.range); }
    const t = this.trk; if (!t || !t.alive) { this.burst = 0; return; }
    // lead solution
    const aim = this._aim || (this._aim = new V3()); let tof = t.pos.distanceTo(this.pos) / w.vel;
    for (let i = 0; i < 2; i++) { aim.copy(t.pos).addScaledVector(t.vel, tof); aim.y += 0.5 * G0 * tof * tof; tof = aim.distanceTo(this.pos) / w.vel; }
    this.aimAt(aim, dt);
    const d = t.pos.distanceTo(this.pos); if (d > this.def.range) return;
    this.burst = (this.burst || 0) + dt; const on = this.burst % 3.2 < 1.4;
    if (!on) return;
    this.fireAcc = (this.fireAcc || 0) + dt * w.rpm / 60;
    const dir = (this._d || (this._d = new V3())).copy(aim).sub(this.pos).normalize(), p = (this._p || (this._p = new V3())).copy(this.pos).setY(this.pos.y + 1.3).addScaledVector(dir, 2.5);
    let n = 0; while (this.fireAcc >= 1 && n < 8) { this.fireAcc--; n++; this.stats.shots++; g.weapons.shot(this, w, p, dir, (this.stats.shots % 3) === 0); }
    if (n && g.camera.position.distanceToSquared(this.pos) < 9e6 && Math.random() < 0.5) g.fx.fire.emit({ p: p.clone(), v: new V3(), s0: 1.6, s1: 0.3, life: 0.05, c0: [1, 0.8, 0.45], a: 1 });
  }
}

// SAM site helper: radar + launchers sharing one fire-control radar
function makeSamSite(G, team, c, opts = {}) {
  const site = { launchers: [], lastShot: -99 }, T = G.world.terrain;
  const radar = new GroundUnit(G, 'sam_radar', team, c, rand(0, 6.28), { objective: opts.objective, objName: opts.objName });
  radar.site = site; site.radar = radar; G.ground.push(radar);
  const n = opts.launchers || 3;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand(-0.2, 0.2), p = new V3(c.x + Math.cos(a) * 140, 0, c.z + Math.sin(a) * 140);
    const ln = new GroundUnit(G, 'sam_ln', team, p, a + Math.PI / 2, { radar: radar.radar, site }); site.launchers.push(ln); G.ground.push(ln);
  }
  for (let i = 0; i < (opts.aaa || 0); i++) { const a = rand(0, 6.28); G.ground.push(new GroundUnit(G, 'aaa', team, new V3(c.x + Math.cos(a) * 320, 0, c.z + Math.sin(a) * 320), rand(0, 6.28))); }
  void T; return site;
}

// player ground designation
Object.assign(Aircraft.prototype, {
  groundCands(armOnly) {
    const g = this.game, out = [], w = WEAPONS[this.agSel];
    for (const u of g.ground) {
      if (!u.alive || u.team === this.team) continue;
      const R = _v1.copy(u.pos).sub(this.pos), d = R.length(); R.divideScalar(d);
      const off = Math.acos(clamp(R.dot(this.fwd), -1, 1));
      if (armOnly) { if (!u.emitting || d > (w ? w.range * 1.15 : 80000) || off > 65 * DEG) continue; }
      else if (!u.seen || d > 30000 || off > 50 * DEG) continue;
      out.push({ u, off: off + d / 90000 - (u.isObjective ? 0.08 : 0) - (armOnly && u.radar && u.radar.lock === this ? 0.1 : 0) });
    }
    return out.sort((a, b) => a.off - b.off);
  },
  cycleGroundLock(quiet) {
    const w = WEAPONS[this.agSel], list = this.groundCands(w && w.ag === 'arm');
    if (!list.length) { this.gLock = null; if (!quiet && this.isPlayer) this.game.hud.message(w && w.ag === 'arm' ? 'NO EMITTERS' : 'NO GROUND TARGETS', '#ffb43c', 1); return; }
    const i = list.findIndex((x) => x.u === this.gLock); this.gLock = list[(i + 1) % list.length].u;
    if (this.isPlayer && !quiet) AUDIO.tone(1500, 0.06, 0.08, 'sine');
  },
});

// CCIP / ballistic impact prediction (mirrors unguided weapon physics)
function predictImpact(T, p0, v0, w, maxT = 70) {
  const p = new V3().copy(p0), v = new V3().copy(v0); let t = 0;
  while (t < maxT) {
    const dt = w.burn && t < w.burn + 0.2 ? 0.01 : 0.05;
    const V = Math.max(v.length(), 1), rr = airDensity(p.y) / 1.225, thrust = w.burn && t < w.burn ? w.accel : 0;
    v.addScaledVector(v, ((thrust - 0.000062 * rr * V * V) * dt) / V); v.y -= G0 * dt;
    if (w.speed && v.length() > w.speed * 1.25) v.setLength(w.speed * 1.25);
    p.addScaledVector(v, dt); t += dt;
    const h = T.height(p.x, p.z); if (p.y <= h) { p.y = h; return { p, t }; }
  }
  return null;
}
