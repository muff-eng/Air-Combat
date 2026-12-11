// ---------- HUD (2D canvas overlay) ----------
class HUD {
  constructor(game) {
    this.game = game; this.cv = el('hud'); this.g = this.cv.getContext('2d');
    this.msgs = []; this.feed = []; this.dmgFlash = 0; this.hitT = 0; this.hitBig = false; this.blink = 0;
    this.resize(); addEventListener('resize', () => this.resize());
    this.sp = new V3();
  }
  resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2); this.dpr = dpr;
    this.W = innerWidth; this.H = innerHeight; this.cv.width = this.W * dpr; this.cv.height = this.H * dpr;
    this.cv.style.width = this.W + 'px'; this.cv.style.height = this.H + 'px';
    this.S = clamp(Math.min(this.W, this.H) / 900, 0.7, 1.6);
  }
  clear() { this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, this.cv.width, this.cv.height); }
  flashDamage(a) { this.dmgFlash = Math.min(1, this.dmgFlash + a / 40); }
  hitMarker(big) { this.hitT = big ? 0.5 : 0.18; this.hitBig = !!big; }
  message(text, col = '#fff', dur = 2.5, big = false) { this.msgs.push({ text, col, t: dur, dur, big }); if (this.msgs.length > 4) this.msgs.shift(); }
  kill(killer, victim, weapon) { this.feed.unshift({ killer, victim, weapon, t: 7 }); if (this.feed.length > 6) this.feed.pop(); }
  project(p, out = this.sp) {
    const c = this.game.camera; out.copy(p).project(c);
    const behind = _v4.copy(p).sub(c.position).dot(c.getWorldDirection(_v3)) < 0;
    return { x: (out.x * 0.5 + 0.5) * this.W, y: (-out.y * 0.5 + 0.5) * this.H, ok: !behind && out.z < 1 };
  }
  dir2screen(d) { return this.project(_v2.copy(this.game.camera.position).addScaledVector(d, 1000)); }
  units() { const m = this.game.settings.units === 'metric'; return { fuel: m ? (k) => (k / 1000).toFixed(1) + 't' : (k) => (k * 2.20462 / 1000).toFixed(1) + 'k LB', spd: m ? (v) => v * 3.6 : (v) => v * KT, alt: m ? (h) => h : (h) => h * FT, su: m ? 'KMH' : 'KT', au: m ? 'M' : 'FT', dist: (d) => (m ? (d / 1000).toFixed(d < 10000 ? 1 : 0) + 'km' : (d / 1852).toFixed(d < 18520 ? 1 : 0) + 'nm') }; }
  txt(s, x, y, al = 'left', font) { const g = this.g; if (font) g.font = font; g.textAlign = al; g.strokeText(s, x, y); g.fillText(s, x, y); }
  draw(dt) {
    const G = this.game, p = G.player, g = this.g, S = this.S;
    this.clear(); g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.blink = (this.blink + dt) % 1;
    if (!p || !G.running) return;
    const col = G.camMode === 'cockpit' ? p.def.cockpit.hud : (G.settings.hudColor || '#7dffa1');
    this.col = col;
    g.lineWidth = 1.6; g.strokeStyle = col; g.fillStyle = col; g.lineJoin = 'round';
    g.font = `bold ${Math.round(13 * S)}px Consolas, monospace`;
    g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 0;
    // whiteout in clouds
    // screen effects (G, damage)
    this.effects(dt, p);
    if (!G.hudOn) { this.overlay(dt); return; }
    if (p.alive) {
      this.flightHUD(p);
      this.targets(p);
      this.groundHUD(p);
      this.seeker(p);
      this.leftPanel(p); if (G.camMode !== 'cockpit') this.radarScope(p); this.rwr(p); this.damagePanel(p);
      this.warnings(p);
    }
    this.teamPanel(); this.topBar(); this.killFeed(dt);
    this.overlay(dt);
  }
  effects(dt, p) {
    const g = this.g, W = this.W, H = this.H;
    this.dmgFlash = Math.max(0, this.dmgFlash - dt * 1.5);
    if (this.dmgFlash > 0) { const gr = g.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.85); gr.addColorStop(0, 'rgba(255,0,0,0)'); gr.addColorStop(1, `rgba(200,0,0,${this.dmgFlash * 0.55})`); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    const gl = this.game.gLoad || 0;
    if (gl > 0.02) { const gr = g.createRadialGradient(W / 2, H / 2, H * (0.55 - gl * 0.4), W / 2, H / 2, H * 0.9); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${Math.min(gl * 1.1, 0.97)})`); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
    if (this.game.redOut > 0.02) { g.fillStyle = `rgba(150,0,0,${this.game.redOut * 0.6})`; g.fillRect(0, 0, W, H); }
    const cw = this.game.cloudWhite || 0;
    if (cw > 0.01) { g.fillStyle = `rgba(235,238,242,${cw * 0.85})`; g.fillRect(0, 0, W, H); }
    g.fillStyle = this.col; g.strokeStyle = this.col;
  }
  flightHUD(p) {
    const g = this.g, S = this.S, U = this.units(), G = this.game;
    const W = this.W, H = this.H, cx = W / 2, cy = H / 2;
    g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 3;
    const outline = () => { g.strokeStyle = 'rgba(0,0,0,0.5)'; g.lineWidth = 3; };
    const main = () => { g.strokeStyle = this.col; g.fillStyle = this.col; g.lineWidth = 1.5; };
    // boresight (gun cross)
    const bs = this.dir2screen(p.fwd);
    if (bs.ok) { for (const pass of [outline, main]) { pass(); g.beginPath(); g.moveTo(bs.x - 12 * S, bs.y); g.lineTo(bs.x - 4 * S, bs.y); g.moveTo(bs.x + 4 * S, bs.y); g.lineTo(bs.x + 12 * S, bs.y); g.moveTo(bs.x, bs.y - 4 * S); g.lineTo(bs.x, bs.y - 10 * S); g.stroke(); } }
    // mouse-aim marker
    if (G.settings.mouseFlight && G.camMode !== 'target') { const am = this.dir2screen(G.aimDir); if (am.ok) { for (const pass of [outline, main]) { pass(); g.beginPath(); g.arc(am.x, am.y, 10 * S, 0, 7); g.moveTo(am.x - 2, am.y); g.lineTo(am.x + 2, am.y); g.stroke(); } } }
    // flight path marker
    const fpm = this.dir2screen(_v1.copy(p.vel).normalize());
    if (fpm.ok) {
      for (const pass of [outline, main]) { pass(); g.beginPath(); g.arc(fpm.x, fpm.y, 6 * S, 0, 7); g.moveTo(fpm.x - 6 * S, fpm.y); g.lineTo(fpm.x - 15 * S, fpm.y); g.moveTo(fpm.x + 6 * S, fpm.y); g.lineTo(fpm.x + 15 * S, fpm.y); g.moveTo(fpm.x, fpm.y - 6 * S); g.lineTo(fpm.x, fpm.y - 12 * S); g.stroke(); }
    }
    // pitch ladder around FPM
    const f = p.fwd; const hd = Math.atan2(f.x, -f.z); const pitch = Math.asin(clamp(f.y, -1, 1)) / DEG;
    g.save(); g.beginPath(); g.rect(cx - W * 0.24, cy - H * 0.34, W * 0.48, H * 0.62); g.clip();
    g.font = `${Math.round(11 * S)}px Consolas, monospace`;
    const base = Math.round(pitch / 5) * 5;
    for (let a = base - 25; a <= base + 25; a += 5) {
      if (a < -90 || a > 90) continue;
      const ca = Math.cos(a * DEG), sa = Math.sin(a * DEG);
      const dC = new V3(Math.sin(hd) * ca, sa, -Math.cos(hd) * ca);
      const pc = this.dir2screen(dC); if (!pc.ok) continue;
      const rgt = new V3(Math.cos(hd), 0, Math.sin(hd));
      const pr = this.dir2screen(dC.clone().addScaledVector(rgt, 0.12)); if (!pr.ok) continue;
      const dx = pr.x - pc.x, dy = pr.y - pc.y; const L = Math.hypot(dx, dy) || 1; const ux = dx / L, uy = dy / L;
      const w = (a === 0 ? 200 : 70) * S, gap = 28 * S;
      for (const pass of [outline, main]) {
        pass(); g.beginPath();
        if (a < 0) g.setLineDash([6 * S, 5 * S]); else g.setLineDash([]);
        g.moveTo(pc.x - ux * (gap + w), pc.y - uy * (gap + w)); g.lineTo(pc.x - ux * gap, pc.y - uy * gap);
        g.moveTo(pc.x + ux * gap, pc.y + uy * gap); g.lineTo(pc.x + ux * (gap + w), pc.y + uy * (gap + w));
        if (a !== 0) { const t = a > 0 ? 8 * S : -8 * S; g.moveTo(pc.x - ux * (gap + w), pc.y - uy * (gap + w)); g.lineTo(pc.x - ux * (gap + w) - uy * t, pc.y - uy * (gap + w) + ux * t); g.moveTo(pc.x + ux * (gap + w), pc.y + uy * (gap + w)); g.lineTo(pc.x + ux * (gap + w) - uy * t, pc.y + uy * (gap + w) + ux * t); }
        g.stroke();
      }
      g.setLineDash([]);
      if (a !== 0) { g.fillStyle = this.col; g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3; this.txt(String(Math.abs(a)), pc.x + ux * (gap + w + 16 * S), pc.y + uy * (gap + w + 16 * S) + 4, 'center'); }
    }
    g.restore(); main();
    g.font = `bold ${Math.round(13 * S)}px Consolas, monospace`;
    // heading tape
    const hdg = ((hd / DEG) + 360) % 360; const tw = 320 * S, ty = 40 * S;
    g.save(); g.beginPath(); g.rect(cx - tw / 2, ty - 20 * S, tw, 40 * S); g.clip();
    g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3;
    for (let k = Math.floor(hdg / 5) * 5 - 40; k <= hdg + 40; k += 5) {
      const x = cx + (k - hdg) * (tw / 80); const big = k % 10 === 0;
      main(); g.beginPath(); g.moveTo(x, ty + 8 * S); g.lineTo(x, ty + (big ? 0 : 4) * S); g.stroke();
      if (k % 30 === 0) { const v = ((k % 360) + 360) % 360; const lab = v === 0 ? 'N' : v === 90 ? 'E' : v === 180 ? 'S' : v === 270 ? 'W' : pad(v / 10, 2); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3; this.txt(lab, x, ty - 4 * S, 'center'); }
    }
    g.restore(); main();
    g.beginPath(); g.moveTo(cx, ty + 10 * S); g.lineTo(cx - 5 * S, ty + 18 * S); g.lineTo(cx + 5 * S, ty + 18 * S); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3; this.txt(pad(hdg, 3), cx, ty + 34 * S, 'center'); main();
    // speed & altitude boxes
    const lx = cx - W * 0.2, rx = cx + W * 0.2;
    const spd = U.spd(p.ias || p.speed), alt = U.alt(p.pos.y);
    this.tape(lx, cy, spd, 20, 100, 'right', p.mach);
    this.tape(rx, cy, alt, 200, 1000, 'left');
    g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3; g.fillStyle = this.col;
    this.txt(U.su + '  M ' + p.mach.toFixed(2), lx, cy - 118 * S, 'center');
    this.txt('G ' + p.G.toFixed(1), lx, cy + 128 * S, 'center');
    this.txt('α ' + (p.alpha / DEG).toFixed(0), lx, cy + 146 * S, 'center');
    this.txt(U.au, rx, cy - 118 * S, 'center');
    const agl = p.agl;
    if (agl < 1500) this.txt('R ' + Math.round(U.alt(agl)), rx, cy + 128 * S, 'center');
    const vs = p.vel.y * (this.game.settings.units === 'metric' ? 1 : FT * 60);
    this.txt('VS ' + Math.round(vs / (this.game.settings.units === 'metric' ? 1 : 100)) * (this.game.settings.units === 'metric' ? 1 : 100), rx, cy + 146 * S, 'center');
  }
  tape(x, y, val, step, lab, side, mach) {
    const g = this.g, S = this.S, h = 200 * S, w = 64 * S, dir = side === 'right' ? -1 : 1;
    g.save(); g.beginPath(); g.rect(x - w, y - h / 2, w * 2, h); g.clip();
    g.strokeStyle = this.col; g.lineWidth = 1.5;
    const pxPer = h / (step * 10);
    const start = Math.floor((val - step * 6) / step) * step;
    for (let v = start; v < val + step * 6; v += step) {
      const yy = y - (v - val) * pxPer; const big = Math.round(v) % lab === 0;
      g.beginPath(); g.moveTo(x + dir * w * 0.55, yy); g.lineTo(x + dir * w * (big ? 0.35 : 0.45), yy); g.stroke();
      if (big && Math.abs(yy - y) > 12 * S) { g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3; this.txt(String(Math.round(v)), x + dir * w * 0.2, yy + 4, side === 'right' ? 'right' : 'left'); g.strokeStyle = this.col; g.lineWidth = 1.5; }
    }
    g.restore();
    g.strokeStyle = this.col; g.lineWidth = 1.5;
    const bw = 62 * S, bh = 22 * S, bx = x - bw / 2 + dir * 6 * S;
    g.fillStyle = 'rgba(0,10,5,0.45)'; g.fillRect(bx, y - bh / 2, bw, bh); g.strokeRect(bx, y - bh / 2, bw, bh);
    g.fillStyle = this.col; g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3;
    this.txt(String(Math.round(val)), x + dir * 6 * S, y + 5 * S, 'center');
  }
  targets(p) {
    const G = this.game, g = this.g, S = this.S, U = this.units();
    const known = new Map();
    for (const [t, c] of p.radar.contacts) known.set(t, c);
    if (G.picture) for (const [t, c] of G.picture[p.team]) if (!known.has(t)) known.set(t, c);
    const lock = p.radar.lock;
    g.lineWidth = 1.5;
    // friendlies
    for (const a of G.aircraft) {
      if (a === p || !a.alive || a.team !== p.team) continue;
      const d = a.pos.distanceTo(p.pos); if (d > 60000) continue;
      const s = this.project(a.pos); if (!s.ok) continue;
      g.strokeStyle = '#4fb4ff'; g.fillStyle = '#4fb4ff';
      g.beginPath(); g.arc(s.x, s.y, 7 * S, 0, 7); g.stroke();
      g.font = `${Math.round(11 * S)}px Consolas, monospace`; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 3;
      if (d < 30000 || a.isObjective) this.txt((a.isObjective ? '★ ' : '') + a.callsign, s.x, s.y - 12 * S, 'center'); if (d < 25000) this.txt(U.dist(d), s.x, s.y + 20 * S, 'center');
      g.lineWidth = 1.5;
    }
    // enemies
    for (const [t, c] of known) {
      if (!t.alive) continue;
      const d = t.pos.distanceTo(p.pos);
      const pos = c.own || d < 7000 ? t.pos : c.pos || t.pos;
      const s = this.project(pos); if (!s.ok) continue;
      const isL = t === lock; const r = (isL ? 16 : 11) * S; const lbl = isL || d < 30000 || t.isObjective;
      const ecol = '#ff5040';
      g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 3; g.strokeRect(s.x - r, s.y - r, r * 2, r * 2);
      g.strokeStyle = c.src === 'dl' || c.src === 'awacs' ? '#ffb43c' : ecol; g.lineWidth = 1.7;
      if (c.src === 'awacs' || (!c.own && d > 7000)) g.setLineDash([4, 3]);
      g.strokeRect(s.x - r, s.y - r, r * 2, r * 2); g.setLineDash([]);
      if (isL) { g.beginPath(); g.moveTo(s.x, s.y - r - 7 * S); g.lineTo(s.x + 7 * S, s.y - r); g.lineTo(s.x, s.y - r + 7 * S); g.lineTo(s.x - 7 * S, s.y - r); g.closePath(); g.stroke(); }
      g.fillStyle = g.strokeStyle; g.font = `${Math.round(11 * S)}px Consolas, monospace`; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 3;
      if (lbl) { this.txt(t.def.name.split(' ')[0] + (t.isObjective ? ' ★' : ''), s.x, s.y - r - 6 * S - (isL ? 8 * S : 0), 'center');
      this.txt(U.dist(d), s.x, s.y + r + 13 * S, 'center'); }
      if (isL) {
        // lock info
        const los = _v1.copy(t.pos).sub(p.pos).normalize(); const vc = -_v2.copy(t.vel).sub(p.vel).dot(los);
        this.txt('Vc ' + Math.round(U.spd(vc)), s.x + r + 6 * S, s.y - 2 * S, 'left');
        this.txt('ALT ' + Math.round(U.alt(t.pos.y) / 100) * 100, s.x + r + 6 * S, s.y + 12 * S, 'left');
        g.lineWidth = 1.5; g.strokeStyle = ecol; g.strokeRect(s.x - r, s.y + r + 18 * S, r * 2, 4 * S); g.fillStyle = ecol; g.fillRect(s.x - r, s.y + r + 18 * S, r * 2 * p.radar.lockQ, 4 * S);
      }
      g.lineWidth = 1.5;
    }
    // off-screen arrow to lock (or nearest threat)
    if (lock && lock.alive) {
      const s = this.project(lock.pos);
      const on = s.ok && s.x > 0 && s.x < this.W && s.y > 0 && s.y < this.H;
      if (!on) {
        const cam = G.camera; const loc = _v1.copy(lock.pos).sub(cam.position).applyQuaternion(_q1.copy(cam.quaternion).invert());
        const ang = Math.atan2(-loc.y, loc.x); const R = Math.min(this.W, this.H) * 0.3;
        const ax = this.W / 2 + Math.cos(ang) * R, ay = this.H / 2 + Math.sin(ang) * R;
        g.save(); g.translate(ax, ay); g.rotate(ang); g.fillStyle = '#ff5040'; g.beginPath(); g.moveTo(18 * S, 0); g.lineTo(-6 * S, -10 * S); g.lineTo(-6 * S, 10 * S); g.closePath(); g.fill(); g.restore();
      }
      // gun lead pip
      const d = lock.pos.distanceTo(p.pos);
      if (d < 1800 && p.gun) {
        const ld = gunLead(p, lock, new V3()); const ls = this.dir2screen(ld);
        if (ls.ok) { g.strokeStyle = this.col; g.lineWidth = 1.8; g.beginPath(); g.arc(ls.x, ls.y, 9 * S, 0, 7); g.stroke(); g.beginPath(); g.arc(ls.x, ls.y, 1.8 * S, 0, 7); g.fill();
          // range arc
          g.beginPath(); g.arc(ls.x, ls.y, 14 * S, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(1 - d / 1800, 0, 1)); g.stroke(); }
      }
    }
    // own missiles in flight: small markers + time to impact
    for (const m of G.weapons.missiles) {
      if (m.owner !== p) continue; const s = this.project(m.pos); if (!s.ok) continue;
      g.fillStyle = this.col; g.fillRect(s.x - 2, s.y - 2, 4, 4);
    }
    // incoming missiles visible
    for (const m of p.warn.missiles) { const s = this.project(m.pos); if (!s.ok) continue; g.strokeStyle = '#ff3020'; g.lineWidth = 2; g.beginPath(); g.moveTo(s.x - 8 * S, s.y - 8 * S); g.lineTo(s.x + 8 * S, s.y + 8 * S); g.moveTo(s.x + 8 * S, s.y - 8 * S); g.lineTo(s.x - 8 * S, s.y + 8 * S); g.stroke(); }
  }
  groundHUD(p) {
    const G = this.game, g = this.g, S = this.S, U = this.units(), ag = p.selected === 4, W = this.W, H = this.H;
    g.lineWidth = 1.5; g.font = `${Math.round(11 * S)}px Consolas, monospace`;
    // objective markers
    if (G.objectives) for (const o of G.objectives) {
      if (o.done) continue; const s = this.project(o.pos); if (!s.ok) continue; const d = o.pos.distanceTo(p.pos);
      g.strokeStyle = '#ffd040'; g.beginPath(); g.moveTo(s.x, s.y - 9 * S); g.lineTo(s.x + 9 * S, s.y); g.lineTo(s.x, s.y + 9 * S); g.lineTo(s.x - 9 * S, s.y); g.closePath(); g.stroke();
      g.fillStyle = '#ffd040'; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 3; this.txt(o.name, s.x, s.y - 14 * S, 'center'); this.txt(U.dist(d), s.x, s.y + 22 * S, 'center'); g.lineWidth = 1.5;
    }
    // ground units
    for (const u of G.ground) {
      if (!u.alive || u.team === p.team || !u.seen) continue;
      const d = u.pos.distanceTo(p.pos); if (!ag && d > 12000 && u !== p.gLock) continue;
      const s = this.project(u.pos); if (!s.ok) continue;
      const L = u === p.gLock, r = (L ? 12 : u.r > 8 ? 7 : 5) * S, threat = u.def.sam || u.def.gun || u.def.rwr;
      g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(s.x, s.y - r); g.lineTo(s.x + r, s.y); g.lineTo(s.x, s.y + r); g.lineTo(s.x - r, s.y); g.closePath(); g.stroke();
      g.strokeStyle = threat ? '#ff7a3c' : '#e0a080'; g.lineWidth = 1.5; g.stroke();
      if (L) { g.strokeStyle = this.col; g.lineWidth = 2; g.strokeRect(s.x - r - 5 * S, s.y - r - 5 * S, (r + 5 * S) * 2, (r + 5 * S) * 2); }
      if (L || (ag && d < 9000) || d < 3500 || u.isObjective) { g.fillStyle = threat ? '#ffb090' : '#e8c8b0'; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 3; this.txt(u.def.sym && u.def.sym.length <= 2 && threat ? u.def.sym : u.def.name.split(' ')[0], s.x, s.y - r - 5 * S, 'center'); if (L) this.txt(U.dist(d), s.x, s.y + r + 16 * S, 'center'); g.lineWidth = 1.5; }
    }
    if (!ag || !p.agSel) return;
    const w = WEAPONS[p.agSel], L = p.gLock && p.gLock.alive ? p.gLock : null, T = G.world.terrain, cx = W / 2;
    let cue = '', cueCol = this.col;
    const lx = cx + W * 0.2 + 70 * S, ly = H / 2 - 100 * S;
    g.fillStyle = this.col; g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3; g.font = `bold ${Math.round(12 * S)}px Consolas, monospace`;
    this.txt('A/G ' + AG_LABEL[w.ag] + '  ' + w.name, lx, ly, 'left');
    if (L) { this.txt('DESIG ' + L.def.name.toUpperCase(), lx, ly + 16 * S, 'left'); this.txt('RNG ' + U.dist(L.pos.distanceTo(p.pos)), lx, ly + 32 * S, 'left'); }
    else this.txt('NO DESIG  [' + keyName(G.settings.keys.lock) + ']', lx, ly + 16 * S, 'left');
    if (w.ag === 'bomb' || w.ag === 'rkt') {
      // CCIP pipper and fall line
      const rw = w.ag === 'rkt' ? WEAPONS[w.rocket] : w, v0 = _v1.copy(p.vel);
      if (w.ag === 'rkt') v0.addScaledVector(p.fwd, 25); else v0.addScaledVector(_v2.set(0, -1, 0).applyQuaternion(p.quat), 9);
      this.ccipT = (this.ccipT || 0) - 1; if (this.ccipT <= 0 || !this.ccip) { this.ccipT = 2; this.ccip = predictImpact(T, p.pos, v0, rw, w.ag === 'rkt' ? rw.life : 75); }
      const ip = this.ccip;
      if (ip) {
        const s = this.project(ip.p), fpm = this.dir2screen(_v3.copy(p.vel).normalize());
        let hit = null; for (const u of G.ground) if (u.alive && u.team !== p.team && u.pos.distanceTo(ip.p) < u.r + (w.ag === 'rkt' ? 6 : rw.blast * 0.6)) { hit = u; break; }
        const c = hit ? '#ff5040' : this.col;
        if (s.ok) {
          if (fpm.ok) { g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(fpm.x, fpm.y + 14 * S); g.lineTo(s.x, s.y - 12 * S); g.stroke(); g.strokeStyle = c; g.lineWidth = 1.4; g.setLineDash([6 * S, 4 * S]); g.stroke(); g.setLineDash([]); }
          for (const pass of [0, 1]) { g.strokeStyle = pass ? c : 'rgba(0,0,0,.5)'; g.lineWidth = pass ? 2 : 4; g.beginPath(); g.arc(s.x, s.y, 12 * S, 0, 7); g.stroke(); }
          g.fillStyle = c; g.beginPath(); g.arc(s.x, s.y, 2.2 * S, 0, 7); g.fill();
          if (hit) { g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3; this.txt('SHOOT', s.x, s.y + 28 * S, 'center'); }
        } else { cue = 'PIPPER OFF HUD — DIVE'; cueCol = '#ffb43c'; }
        g.fillStyle = this.col; g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3; g.font = `bold ${Math.round(12 * S)}px Consolas, monospace`;
        this.txt('TOF ' + ip.t.toFixed(1) + 's  IMP ' + U.dist(Math.hypot(ip.p.x - p.pos.x, ip.p.z - p.pos.z)), lx, ly + 48 * S, 'left');
      } else { cue = 'NO IMPACT SOLUTION'; cueCol = '#ffb43c'; }
    } else if (L) {
      const d = L.pos.distanceTo(p.pos), hd = Math.hypot(L.pos.x - p.pos.x, L.pos.z - p.pos.z), off = Math.acos(clamp(_v1.copy(L.pos).sub(p.pos).normalize().dot(p.fwd), -1, 1)) / DEG;
      if (w.ag === 'lgb' || w.ag === 'gps') {
        const agl = Math.max(p.agl, 50), V = p.speed, reach = (w.ag === 'gps' ? 2.6 : 1.8) * agl + V * Math.sqrt(2 * agl / G0) * 0.9, min = w.ag === 'gps' ? 0 : agl * 0.35;
        const behind = _v1.copy(L.pos).sub(p.pos).setY(0).normalize().dot(_v2.copy(p.vel).setY(0).normalize()) < 0.3;
        if (hd > Math.min(reach, w.range)) { cue = 'OUT OF RANGE  ' + U.dist(hd - Math.min(reach, w.range)); cueCol = '#ffb43c'; }
        else if (hd < min || behind) { cue = 'TOO CLOSE'; cueCol = '#ffb43c'; }
        else { cue = 'IN RANGE — RELEASE'; cueCol = this.blink < 0.6 ? '#ff5040' : this.col; }
        this.txt('MAX ' + U.dist(Math.min(reach, w.range)), lx, ly + 48 * S, 'left');
      } else {
        if (d > w.range) { cue = 'OUT OF RANGE'; cueCol = '#ffb43c'; } else if (d < w.minR) { cue = 'MIN RANGE'; cueCol = '#ffb43c'; } else if (off > w.gimbal) { cue = 'OUTSIDE SEEKER FOV'; cueCol = '#ffb43c'; }
        else { cue = w.ag === 'arm' ? (L.emitting ? 'EMITTER LOCKED — SHOOT' : 'EMITTER SILENT') : 'IN RANGE — SHOOT'; cueCol = this.blink < 0.6 ? '#ff5040' : this.col; }
      }
      const s = this.project(L.pos), fpm = this.dir2screen(_v3.copy(p.vel).normalize());
      if (s.ok && fpm.ok) { g.strokeStyle = this.col; g.lineWidth = 1; g.setLineDash([2 * S, 5 * S]); g.beginPath(); g.moveTo(fpm.x, fpm.y); g.lineTo(s.x, s.y); g.stroke(); g.setLineDash([]); }
    } else if (w.ag !== 'lgb') { cue = w.ag === 'arm' ? 'NO EMITTER — PRESS ' + keyName(G.settings.keys.lock) : 'DESIGNATE TARGET'; cueCol = '#ffb43c'; }
    if (cue) { g.font = `bold ${Math.round(15 * S)}px Consolas, monospace`; g.fillStyle = cueCol; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 3; this.txt(cue, cx, H / 2 + 200 * S, 'center'); }
  }
  seeker(p) {
    const g = this.g, S = this.S, sk = p.seeker;
    if (p.selected !== 1 || !sk.w) return;
    let pos;
    if (sk.target) { const s = this.project(sk.target.pos); if (s.ok) pos = s; }
    if (!pos) pos = this.dir2screen(p.fwd);
    if (!pos.ok) return;
    const r = (sk.locked ? 22 : 30) * S;
    g.strokeStyle = sk.locked ? (this.blink < 0.5 ? '#ff5040' : this.col) : this.col; g.lineWidth = sk.locked ? 2.2 : 1.4;
    g.beginPath(); g.arc(pos.x, pos.y, r, 0, 7); g.stroke();
    // seeker FOV circle
    const fov = sk.w.lockCone / (p.radar.lock ? 1 : 2.2) * DEG;
    const edge = this.dir2screen(_v1.copy(p.fwd).applyAxisAngle(_v2.set(1, 0, 0).applyQuaternion(p.quat), fov));
    const bs = this.dir2screen(p.fwd);
    if (edge.ok && bs.ok) { g.setLineDash([3, 6]); g.strokeStyle = this.col; g.lineWidth = 1; g.beginPath(); g.arc(bs.x, bs.y, Math.hypot(edge.x - bs.x, edge.y - bs.y), 0, 7); g.stroke(); g.setLineDash([]); }
  }
  leftPanel(p) {
    const g = this.g, S = this.S, x = 22 * S, H = this.H;
    let y = H - 210 * S;
    g.font = `bold ${Math.round(13 * S)}px Consolas, monospace`;
    // throttle
    const thr = p.ctl.thr; const bh = 150 * S;
    g.strokeStyle = this.col; g.lineWidth = 1.5; g.strokeRect(x, y, 14 * S, bh);
    g.fillStyle = thr > 0.9 ? '#ffa040' : this.col; g.fillRect(x + 2, y + bh * (1 - thr) + 2, 14 * S - 4, bh * thr - 4);
    g.beginPath(); g.moveTo(x - 3, y + bh * 0.1); g.lineTo(x + 17 * S, y + bh * 0.1); g.stroke();
    g.fillStyle = this.col; g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3;
    this.txt('THR', x, y - 8 * S); this.txt(Math.round(thr * 100) + '%', x, y + bh + 16 * S);
    if (p.ab > 0.3) { g.fillStyle = '#ffa040'; this.txt('AB', x + 20 * S, y + 12 * S); g.fillStyle = this.col; }
    // weapons block
    const wx = x + 40 * S; let wy = y;
    const line = (s, on, c) => { g.fillStyle = c || (on ? this.col : 'rgba(200,220,210,0.55)'); this.txt(s, wx, wy); wy += 18 * S; };
    line('WEAPONS', true);
    if (p.gun) line(`GUN  ${pad(p.gun.ammo, 3)}  ${p.gun.w.name.split(' ')[0]}`, true, p.gun.ammo === 0 ? '#ff5040' : null);
    for (const sl of [1, 2, 3, 4]) { const n = p.slotCount(sl); if (!p.slots[sl].length) continue; line(`${sl} ${sl === p.selected ? '▶' : ' '} ${p.slotName(sl).padEnd(8)} x${n}${sl === 4 ? ' ' + AG_LABEL[WEAPONS[p.agSel].ag] + (p.agTypes.length > 1 ? ' +' + (p.agTypes.length - 1) : '') : ''}`, sl === p.selected, n === 0 ? '#ff5040' : null); }
    line(`FLR ${pad(p.flares, 2)}  CHF ${pad(p.chaff, 2)}`, true, p.flares < 6 ? '#ffb43c' : null);
    if (p.def.fuel) { const U = this.units(), fr = p.fuel / p.def.fuel, ext = p.fuelExt; line(`FUEL ${U.fuel(p.fuel)}${ext > 0 ? ' +' + U.fuel(ext) + ' EXT' : p.hasTanks ? ' TANKS DRY' : ''}`, true, p.flameout ? '#ff4030' : fr < 0.2 ? '#ffb43c' : null); }
    const st = [];
    if (p.gear > 0) st.push('GEAR'); if (p.flaps) st.push('FLAPS'); if (p.brake > 0.5) st.push('BRAKE');
    if (p.fm.sweepDef) st.push('WING ' + (p.sweepMode === 'auto' ? 'AUTO' : p.sweepMode === 'aft' ? 'AFT' : 'FWD') + ' ' + Math.round(lerp(p.fm.sweepDef.min, p.fm.sweepDef.max, p.sweep)) + '°');
    if (!p.radarOn) st.push('RDR OFF');
    if (st.length) line(st.join(' '), true, '#ffd070');
    // selected weapon DLZ
    const L = p.radar.lock;
    if (L && L.alive && p.selected && p.selected !== 4) {
      const s = p.slots[p.selected].find((q) => !q.fired);
      if (s) {
        const lz = launchZone(s.w, p, L), d = p.pos.distanceTo(L.pos);
        const bx = this.W / 2 + this.W * 0.2 + 70 * this.S, by = this.H / 2 - 80 * S, bh2 = 160 * S, top = Math.max(lz.rmax * 1.3, d * 1.05);
        g.strokeStyle = this.col; g.lineWidth = 1.5;
        const yOf = (r) => by + bh2 - (r / top) * bh2;
        g.beginPath(); g.moveTo(bx, yOf(lz.rmax)); g.lineTo(bx, yOf(lz.rmin)); g.stroke();
        g.lineWidth = 4; g.beginPath(); g.moveTo(bx, yOf(lz.rne)); g.lineTo(bx, yOf(lz.rmin)); g.stroke(); g.lineWidth = 1.5;
        for (const r of [lz.rmax, lz.rmin]) { g.beginPath(); g.moveTo(bx - 6, yOf(r)); g.lineTo(bx + 6, yOf(r)); g.stroke(); }
        const ty = yOf(d); g.beginPath(); g.moveTo(bx - 4, ty); g.lineTo(bx - 14, ty - 6); g.lineTo(bx - 14, ty + 6); g.closePath(); g.fill();
        const inRange = d < lz.rmax && d > lz.rmin;
        g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3;
        if (inRange) { g.fillStyle = d < lz.rne ? '#ff5040' : this.col; this.txt(d < lz.rne ? 'NO ESCAPE' : 'IN RANGE', bx, by + bh2 + 18 * S, 'center'); }
        else if (d < lz.rmin) { g.fillStyle = '#ffb43c'; this.txt('MIN RANGE', bx, by + bh2 + 18 * S, 'center'); }
        g.fillStyle = this.col;
      }
    }
    // active missiles of mine: time to active/impact
    const mine = this.game.weapons.missiles.filter((m) => m.owner === p && m.target && !m.lost && m.w.ag !== 'rkt');
    if (mine.length) {
      let yy = this.H / 2 + 170 * S; g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3;
      for (const m of mine.slice(0, 4)) { const d = m.pos.distanceTo(m.target.pos); const tti = d / Math.max(m.vel.length() + 1, m.w.type === 'ag' ? 60 : 200); g.fillStyle = m.active ? '#ff8060' : this.col; this.txt(`${m.w.name} ${m.w.type === 'ag' ? (m.w.ag === 'lgb' ? (m.laser ? 'LASE' : 'NO SPOT') : m.w.ag === 'gps' ? 'GPS' : m.w.ag === 'arm' ? (m.target.emitting ? 'HOME' : 'MEM') : 'TRK') : m.active ? 'ACTIVE' : m.supported ? 'SPT' : m.w.type === 'ir' ? 'TRK' : 'INS'} ${Math.round(tti)}s`, this.W / 2, yy, 'center'); yy += 16 * S; }
    }
  }
  radarScope(p) {
    const G = this.game, g = this.g, S = this.S;
    const R = 88 * S, cx = this.W / 2, cy = this.H - R - 18 * S;
    const ranges = [10000, 20000, 40000, 80000, 160000]; const rng = ranges[p.radar.rangeIdx];
    g.fillStyle = 'rgba(0,18,10,0.55)'; g.strokeStyle = this.col; g.lineWidth = 1.2;
    g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill(); g.stroke();
    g.globalAlpha = 0.35; for (const k of [0.25, 0.5, 0.75]) { g.beginPath(); g.arc(cx, cy, R * k, 0, 7); g.stroke(); } g.globalAlpha = 1;
    // cone
    if (p.def.radar.range && p.radarOn) {
      const cn = p.def.radar.cone * DEG; g.globalAlpha = 0.5; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(cn) * R, cy - Math.cos(cn) * R); g.moveTo(cx, cy); g.lineTo(cx - Math.sin(cn) * R, cy - Math.cos(cn) * R); g.stroke();
      const sw = Math.sin(G.time * 2.2) * cn; g.globalAlpha = 0.25; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(sw) * R, cy - Math.cos(sw) * R); g.stroke(); g.globalAlpha = 1;
    }
    const f = p.fwd; const hd = Math.atan2(f.x, -f.z);
    const plot = (pos) => {
      const dx = pos.x - p.pos.x, dz = pos.z - p.pos.z; const d = Math.hypot(dx, dz);
      const b = Math.atan2(dx, -dz) - hd; const r = Math.min(d / rng, 1.05) * R;
      return { x: cx + Math.sin(b) * r, y: cy - Math.cos(b) * r, out: d > rng };
    };
    const known = new Map(); for (const [t, c] of p.radar.contacts) if (c.own) known.set(t, c);
    if (G.picture) for (const [t, c] of G.picture[p.team]) if (!known.has(t)) known.set(t, { ...c, dl: true });
    for (const a of G.aircraft) {
      if (!a.alive || a === p) continue;
      const friend = a.team === p.team; const c = known.get(a); if (!friend && !c) continue;
      const s = plot(friend || c.own ? a.pos : c.pos || a.pos); if (s.out) continue;
      const hd2 = Math.atan2(a.fwd.x, -a.fwd.z) - hd;
      g.fillStyle = friend ? '#4fb4ff' : a === p.radar.lock ? '#ff3020' : c.dl ? '#ffb43c' : '#ff6050';
      g.strokeStyle = g.fillStyle;
      g.save(); g.translate(s.x, s.y); g.rotate(hd2);
      if (friend) { g.beginPath(); g.arc(0, 0, 3.5 * S, 0, 7); g.fill(); } else { g.fillRect(-3.5 * S, -3.5 * S, 7 * S, 7 * S); }
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -10 * S); g.stroke();
      g.restore();
      if (a === p.radar.lock) { g.strokeStyle = '#ff3020'; g.beginPath(); g.arc(s.x, s.y, 8 * S, 0, 7); g.stroke(); }
    }
    for (const m of G.weapons.missiles) { if (m.owner.team !== p.team && m.target !== p) continue; const s = plot(m.pos); if (s.out) continue; g.fillStyle = m.target === p ? '#ff3020' : '#fff'; g.fillRect(s.x - 1.5, s.y - 1.5, 3, 3); }
    for (const u of G.ground) { if (!u.alive || !u.seen || u.team === p.team) continue; const s = plot(u.pos); if (s.out) continue; g.fillStyle = u === p.gLock ? '#ff3020' : u.emitting ? '#ffd070' : '#d08060'; g.beginPath(); g.moveTo(s.x, s.y - 3 * S); g.lineTo(s.x + 3 * S, s.y); g.lineTo(s.x, s.y + 3 * S); g.lineTo(s.x - 3 * S, s.y); g.fill(); }
    // objectives
    if (G.objectives) for (const o of G.objectives) { const s = plot(o.pos); if (s.out) continue; g.strokeStyle = '#ffd040'; g.strokeRect(s.x - 5 * S, s.y - 5 * S, 10 * S, 10 * S); }
    g.fillStyle = this.col; g.beginPath(); g.moveTo(cx, cy - 6 * S); g.lineTo(cx - 4 * S, cy + 4 * S); g.lineTo(cx + 4 * S, cy + 4 * S); g.closePath(); g.fill();
    g.font = `${Math.round(11 * S)}px Consolas, monospace`; g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 3;
    this.txt(this.units().dist(rng), cx + R * 0.72, cy - R * 0.78, 'left');
    this.txt(p.def.radar.range ? (p.radarOn ? (p.def.radar.tws ? 'TWS' : 'RWS') : 'RDR OFF') : 'NO RADAR', cx - R * 0.72, cy - R * 0.78, 'right');
  }
  rwr(p) {
    const g = this.g, S = this.S, G = this.game;
    const R = 62 * S, cx = this.W - R - 24 * S, cy = this.H - R - 24 * S;
    g.fillStyle = 'rgba(0,18,10,0.55)'; g.strokeStyle = this.col; g.lineWidth = 1.2;
    g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill(); g.stroke(); g.globalAlpha = 0.35; g.beginPath(); g.arc(cx, cy, R * 0.5, 0, 7); g.stroke(); g.globalAlpha = 1;
    const f = p.fwd, hd = Math.atan2(f.x, -f.z);
    const sym = { f22: '22', f15: '15', f14: '14', f4: 'F4', su57: '57', mig31: '31', mig29: '29', mig21: '21' };
    const at = (pos, rr) => { const b = Math.atan2(pos.x - p.pos.x, -(pos.z - p.pos.z)) - hd; return { x: cx + Math.sin(b) * rr, y: cy - Math.cos(b) * rr }; };
    g.font = `bold ${Math.round(11 * S)}px Consolas, monospace`; g.textAlign = 'center';
    for (const e of [...p.warn.searchers, ...p.warn.lockers]) {
      const lk = p.warn.lockers.includes(e); const s = at(e.pos, R * (lk ? 0.45 : 0.75));
      g.fillStyle = lk ? '#ff4030' : e.isGround ? '#ffd070' : this.col; g.fillText(sym[e.def.id] || e.def.rwr || 'U', s.x, s.y + 4);
      if (lk && this.blink < 0.6) { g.strokeStyle = '#ff4030'; g.beginPath(); g.arc(s.x, s.y, 9 * S, 0, 7); g.stroke(); }
    }
    for (const m of p.warn.missiles) { const s = at(m.pos, R * 0.3); g.fillStyle = '#ff2010'; g.fillText('M', s.x, s.y + 4); if (this.blink < 0.5) { g.strokeStyle = '#ff2010'; g.strokeRect(s.x - 7, s.y - 7, 14, 14); } }
    g.fillStyle = this.col; g.font = `${Math.round(10 * S)}px Consolas, monospace`; g.fillText('RWR', cx, cy + R + 12 * S);
  }
  damagePanel(p) {
    const g = this.g, S = this.S; const x = this.W - 250 * S, y = this.H - 120 * S;
    const c = (v) => (v > 0.7 ? this.col : v > 0.35 ? '#ffb43c' : '#ff4030');
    g.lineWidth = 2;
    // simple plan-form
    g.strokeStyle = c(p.comp.body); g.beginPath(); g.moveTo(x, y - 40 * S); g.lineTo(x, y + 40 * S); g.stroke();
    g.strokeStyle = c(p.comp.wingL); g.beginPath(); g.moveTo(x - 4 * S, y); g.lineTo(x - 38 * S, y + 14 * S); g.stroke();
    g.strokeStyle = c(p.comp.wingR); g.beginPath(); g.moveTo(x + 4 * S, y); g.lineTo(x + 38 * S, y + 14 * S); g.stroke();
    g.strokeStyle = c(p.comp.ctrl); g.beginPath(); g.moveTo(x - 14 * S, y + 36 * S); g.lineTo(x + 14 * S, y + 36 * S); g.stroke();
    g.fillStyle = c(p.comp.eng); g.fillRect(x - 6 * S, y + 22 * S, 5 * S, 10 * S); g.fillStyle = c(p.engineCount === 2 ? p.comp.eng2 : p.comp.eng); g.fillRect(x + 1 * S, y + 22 * S, 5 * S, 10 * S);
    const hp = Math.max(p.hp / p.maxHp, 0);
    g.strokeStyle = this.col; g.lineWidth = 1.2; g.strokeRect(x - 40 * S, y + 50 * S, 80 * S, 6 * S); g.fillStyle = c(hp); g.fillRect(x - 40 * S, y + 50 * S, 80 * S * hp, 6 * S);
    g.font = `${Math.round(10 * S)}px Consolas, monospace`; g.fillStyle = this.col; g.textAlign = 'center'; g.fillText('INTEGRITY ' + Math.round(hp * 100) + '%', x, y + 70 * S);
  }
  warnings(p) {
    const g = this.g, S = this.S, cx = this.W / 2, G = this.game;
    const w = [];
    if (p.warn.missile) w.push(['MISSILE', '#ff2010', true]);
    else if (p.warn.lock) w.push(['LOCKED', '#ff8030', true]);
    const T = G.world.terrain; const tt = p.vel.y < -5 ? (p.agl) / -p.vel.y : 99;
    let pull = tt < 6 && p.agl < 2500;
    for (const s of [2, 4]) { const x = p.pos.x + p.vel.x * s, z = p.pos.z + p.vel.z * s; if (p.pos.y + p.vel.y * s < T.height(x, z) + 50) pull = true; }
    if (pull) w.push(['PULL UP', '#ff2010', true]);
    if (p.stalled) w.push(['STALL', '#ffb43c', true]);
    if (p.G > (p.hasTanks ? Math.min(p.def.fm.gLim, TANK_G) : p.def.fm.gLim) * 0.97) w.push([p.hasTanks ? 'OVER-G (TANKS)' : 'OVER-G', '#ffb43c', false]);
    if (p.comp.eng < 0.3 || (p.engineCount === 2 && p.comp.eng2 < 0.3)) w.push(['ENGINE FAILURE', '#ff4030', false]);
    if (p.hp / p.maxHp < 0.3) w.push(['CRITICAL DAMAGE', '#ff4030', this.blink < 0.5]);
    if (p.comp.wingL < 0.5 || p.comp.wingR < 0.5) w.push(['WING DAMAGE', '#ffb43c', false]);
    if (p.comp.ctrl < 0.5) w.push(['CONTROLS DAMAGED', '#ffb43c', false]);
    if (p.flameout) w.push(['FLAMEOUT — NO FUEL', '#ff4030', true]);
    else if (p.def.fuel && p.fuelTotal < p.def.fuel * 0.08) w.push(['FUEL LOW', '#ff6030', true]);
    else if (p.def.fuel && p.fuelTotal < p.def.fuel * 0.2) w.push(['BINGO FUEL', '#ffb43c', false]);
    if (p.hasTanks && p.fuelExt <= 0) w.push(['TANKS EMPTY — JETTISON [' + keyName(G.settings.keys.jettison) + ']', '#ffd070', false]);
    if (G.outOfBounds) w.push(['RETURN TO BATTLE AREA ' + Math.ceil(G.outOfBounds), '#ffb43c', true]);
    let y = this.H / 2 + 60 * S;
    g.font = `bold ${Math.round(20 * S)}px Consolas, monospace`; g.textAlign = 'center';
    for (const [t, c, bl] of w) { if (bl && this.blink > 0.65) { y += 26 * S; continue; } g.fillStyle = c; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 3; g.strokeText(t, cx, y); g.fillText(t, cx, y); y += 26 * S; }
    // hit marker
    if (this.hitT > 0) { this.hitT -= 1 / 60; const s = this.hitBig ? 20 : 12, b = this.dir2screen(p.fwd); g.strokeStyle = this.hitBig ? '#ff5040' : '#fff'; g.lineWidth = 2;
      g.beginPath(); for (const [a, c] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { g.moveTo(b.x + a * s * 0.5 * S, b.y + c * s * 0.5 * S); g.lineTo(b.x + a * s * S, b.y + c * s * S); } g.stroke(); }
  }
  teamPanel() {
    const G = this.game, g = this.g, S = this.S; let y = 22 * S; const x = 18 * S;
    g.font = `bold ${Math.round(11 * S)}px Consolas, monospace`; g.textAlign = 'left';
    for (const team of ['blue', 'red']) {
      const list = G.aircraft.filter((a) => a.team === team && !a.isObjective && a.def.ai.style !== 'transport');
      g.fillStyle = team === 'blue' ? '#4fb4ff' : '#ff5a4a'; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 3;
      this.txt(team.toUpperCase() + ' ' + list.filter((a) => a.alive).length + '/' + list.length, x, y); y += 15 * S;
      g.font = `${Math.round(11 * S)}px Consolas, monospace`;
      for (const a of list.slice(0, 8)) {
        g.fillStyle = a.alive ? (team === 'blue' ? '#9fd2ff' : '#ffa59a') : 'rgba(160,160,160,.55)';
        this.txt(`${a === G.player ? '▶' : ' '}${a.callsign.padEnd(9)} ${a.def.name.split(' ')[0].padEnd(6)} ${a.stats.kills}`, x, y); y += 14 * S;
      }
      y += 8 * S; g.font = `bold ${Math.round(11 * S)}px Consolas, monospace`;
    }
  }
  topBar() {
    const G = this.game, g = this.g, S = this.S, cx = this.W / 2;
    const st = G.modeHUD ? G.modeHUD() : null; if (!st) return;
    g.font = `bold ${Math.round(14 * S)}px Consolas, monospace`; g.textAlign = 'center';
    const y = 88 * S;
    g.fillStyle = 'rgba(0,10,8,.45)'; const w = 420 * S; g.fillRect(cx - w / 2, y - 16 * S, w, 24 * S);
    g.fillStyle = '#4fb4ff'; g.fillText(st.left, cx - w / 2 + 70 * S, y);
    g.fillStyle = '#fff'; g.fillText(st.mid, cx, y);
    g.fillStyle = '#ff5a4a'; g.fillText(st.right, cx + w / 2 - 70 * S, y);
    if (st.sub) { g.font = `${Math.round(12 * S)}px Consolas, monospace`; g.fillStyle = '#ffd070'; g.fillText(st.sub, cx, y + 20 * S); }
  }
  killFeed(dt) {
    const g = this.g, S = this.S; let y = 24 * S; const x = this.W - 18 * S;
    g.font = `${Math.round(12 * S)}px Consolas, monospace`; g.textAlign = 'right';
    for (const f of this.feed) {
      f.t -= dt; if (f.t <= 0) continue;
      g.globalAlpha = Math.min(1, f.t);
      const kc = f.killer ? (f.killer.team === 'blue' ? '#7cc4ff' : '#ff8a7a') : '#ccc', vc = f.victim.team === 'blue' ? '#7cc4ff' : '#ff8a7a';
      const vs = `${f.victim.callsign} (${f.victim.def.name.split(' ')[0]})`, ws = ` [${f.weapon}] `, ks = f.killer ? `${f.killer.callsign}` : '';
      g.fillStyle = 'rgba(0,0,0,.45)'; const tw = g.measureText(ks + ws + vs).width; g.fillRect(x - tw - 8, y - 13 * S, tw + 14, 18 * S);
      g.fillStyle = vc; g.fillText(vs, x, y); let ox = g.measureText(vs).width;
      g.fillStyle = '#ddd'; g.fillText(ws, x - ox, y); ox += g.measureText(ws).width;
      g.fillStyle = kc; g.fillText(ks, x - ox, y);
      if (f.killer === this.game.player || f.victim === this.game.player) { g.strokeStyle = '#ffd070'; g.lineWidth = 1; g.strokeRect(x - tw - 8, y - 13 * S, tw + 14, 18 * S); }
      y += 22 * S;
    }
    this.feed = this.feed.filter((f) => f.t > 0); g.globalAlpha = 1;
  }
  overlay(dt) {
    const G = this.game, g = this.g, S = this.S, cx = this.W / 2;
    let y = this.H * 0.3;
    for (const m of this.msgs) {
      m.t -= dt; if (m.t <= 0) continue;
      g.globalAlpha = Math.min(1, m.t * 2, (m.dur - m.t) * 6 + 0.2);
      g.font = `bold ${Math.round((m.big ? 30 : 18) * S)}px Consolas, monospace`; g.textAlign = 'center';
      g.fillStyle = m.col; g.strokeStyle = 'rgba(0,0,0,.65)'; g.lineWidth = 4; g.strokeText(m.text, cx, y); g.fillText(m.text, cx, y);
      y += (m.big ? 40 : 26) * S;
    }
    g.globalAlpha = 1; this.msgs = this.msgs.filter((m) => m.t > 0);
    const p = G.player;
    if (p && !p.alive && G.running) {
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, this.H * 0.62, this.W, 70 * S);
      g.textAlign = 'center'; g.fillStyle = '#ff6a5a'; g.font = `bold ${Math.round(22 * S)}px Consolas, monospace`;
      g.fillText(p.killedBy ? `SHOT DOWN BY ${p.killedBy.callsign} (${p.killedBy.def.name})` : 'AIRCRAFT LOST', cx, this.H * 0.62 + 28 * S);
      g.fillStyle = '#fff'; g.font = `${Math.round(14 * S)}px Consolas, monospace`;
      g.fillText(G.respawnText ? G.respawnText() : '', cx, this.H * 0.62 + 52 * S);
    }
  }
}
